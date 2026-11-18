import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../storage/prisma.service';

export interface DailyActivityPoint {
  date: string;
  label: string;
  successCount: number;
  failedCount: number;
}

export interface DashboardMetricsResult {
  totalWorkflows: number;
  activeWorkflows: number;
  successfulExecutions: number;
  failedExecutions: number;
  successRate: number;
  dailyActivity: DailyActivityPoint[];
  recentWorkflows: any[];
  recentExecutions: any[];
}

export interface WorkflowMetricsResult {
  workflowId: string;
  workflowName: string;
  totalRuns: number;
  successfulRuns: number;
  failedRuns: number;
  successRate: number;
  averageDurationMs: number;
  stepCount: number;
}

@Injectable()
export class AnalyticsService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Aggregates dashboard metrics for the user.
   * Powers Stitch Screen 3: "FlowForage Dashboard".
   */
  async getDashboardMetrics(userId: string): Promise<DashboardMetricsResult> {
    if (!userId) {
      throw new BadRequestException('userId is required');
    }

    // 1. Query user workflows
    const [totalWorkflows, activeWorkflows, userWorkflows] = await Promise.all([
      this.prisma.workflow.count({ where: { userId } }),
      this.prisma.workflow.count({
        where: { userId, status: 'active' },
      }),
      this.prisma.workflow.findMany({
        where: { userId },
        orderBy: { updatedAt: 'desc' },
        select: {
          id: true,
          name: true,
          status: true,
          triggerJson: true,
          stepsJson: true,
          updatedAt: true,
        },
      }),
    ]);

    const workflowIds = userWorkflows.map((w) => w.id);

    // If user has no workflows yet
    if (workflowIds.length === 0) {
      return {
        totalWorkflows: 0,
        activeWorkflows: 0,
        successfulExecutions: 0,
        failedExecutions: 0,
        successRate: 100,
        dailyActivity: this.generateEmpty14DayActivity(),
        recentWorkflows: [],
        recentExecutions: [],
      };
    }

    // 2. Query total completed and failed runs
    const [successfulExecutions, failedExecutions] = await Promise.all([
      this.prisma.workflowRun.count({
        where: {
          workflowId: { in: workflowIds },
          status: 'completed',
        },
      }),
      this.prisma.workflowRun.count({
        where: {
          workflowId: { in: workflowIds },
          status: 'failed',
        },
      }),
    ]);

    const totalRuns = successfulExecutions + failedExecutions;
    const successRate =
      totalRuns > 0
        ? Number(((successfulExecutions / totalRuns) * 100).toFixed(1))
        : 100;

    // 3. Query 14-day execution activity
    const fourteenDaysAgo = new Date();
    fourteenDaysAgo.setDate(fourteenDaysAgo.getDate() - 13);
    fourteenDaysAgo.setHours(0, 0, 0, 0);

    const runsLast14Days = await this.prisma.workflowRun.findMany({
      where: {
        workflowId: { in: workflowIds },
        createdAt: { gte: fourteenDaysAgo },
      },
      select: {
        status: true,
        createdAt: true,
      },
    });

    const activityMap = new Map<string, DailyActivityPoint>();
    for (let i = 13; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const dateKey = d.toISOString().split('T')[0];
      const label = d.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
      });
      activityMap.set(dateKey, {
        date: dateKey,
        label,
        successCount: 0,
        failedCount: 0,
      });
    }

    for (const run of runsLast14Days) {
      const dateKey = run.createdAt.toISOString().split('T')[0];
      const day = activityMap.get(dateKey);
      if (day) {
        if (run.status === 'completed') {
          day.successCount++;
        } else if (run.status === 'failed') {
          day.failedCount++;
        }
      }
    }

    const dailyActivity = Array.from(activityMap.values());

    // 4. Query recent workflows with last run status
    const recentWorkflows = await Promise.all(
      userWorkflows.slice(0, 5).map(async (wf) => {
        const lastRun = await this.prisma.workflowRun.findFirst({
          where: { workflowId: wf.id },
          orderBy: { createdAt: 'desc' },
          select: {
            id: true,
            status: true,
            startedAt: true,
            completedAt: true,
          },
        });

        const trigger = wf.triggerJson as any;
        const steps = (wf.stepsJson as any[]) || [];

        return {
          id: wf.id,
          name: wf.name,
          status: wf.status,
          triggerProvider: trigger?.provider || 'webhook',
          triggerOperation: trigger?.operationKey || 'event',
          actionProviders: steps.map((s) => s.provider),
          lastRunAt: lastRun?.startedAt || null,
          lastRunStatus: lastRun?.status || null,
          updatedAt: wf.updatedAt,
        };
      }),
    );

    // 5. Query recent executions
    const recentExecutions = await this.prisma.workflowRun.findMany({
      where: { workflowId: { in: workflowIds } },
      orderBy: { createdAt: 'desc' },
      take: 5,
      select: {
        id: runIdAlias(),
        workflowId: true,
        workflowName: true,
        status: true,
        startedAt: true,
        completedAt: true,
      },
    });

    const formattedRecentExecutions = recentExecutions.map((r) => {
      const durationMs =
        r.completedAt && r.startedAt
          ? r.completedAt.getTime() - r.startedAt.getTime()
          : null;
      return {
        id: r.id,
        workflowId: r.workflowId,
        workflowName: r.workflowName,
        status: r.status,
        startedAt: r.startedAt,
        durationMs,
      };
    });

    return {
      totalWorkflows,
      activeWorkflows,
      successfulExecutions,
      failedExecutions,
      successRate,
      dailyActivity,
      recentWorkflows,
      recentExecutions: formattedRecentExecutions,
    };
  }

  /**
   * Aggregates execution statistics for a specific workflow.
   * Powers Stitch Screen 16: "FlowForage Workflow Details & Metrics".
   */
  async getWorkflowMetrics(
    workflowId: string,
    userId: string,
  ): Promise<WorkflowMetricsResult> {
    const workflow = await this.prisma.workflow.findUnique({
      where: { id: workflowId },
    });

    if (!workflow) {
      throw new NotFoundException(`Workflow ${workflowId} not found`);
    }

    if (workflow.userId !== userId) {
      throw new ForbiddenException('Access denied to this workflow');
    }

    const [totalRuns, successfulRuns, failedRuns, stepRuns] = await Promise.all([
      this.prisma.workflowRun.count({ where: { workflowId } }),
      this.prisma.workflowRun.count({
        where: { workflowId, status: 'completed' },
      }),
      this.prisma.workflowRun.count({
        where: { workflowId, status: 'failed' },
      }),
      this.prisma.stepRun.findMany({
        where: {
          workflowRun: { workflowId },
          durationMs: { not: null },
        },
        select: { durationMs: true },
      }),
    ]);

    const successRate =
      totalRuns > 0
        ? Number(((successfulRuns / totalRuns) * 100).toFixed(1))
        : 100;

    const totalDuration = stepRuns.reduce(
      (sum, s) => sum + (s.durationMs || 0),
      0,
    );
    const averageDurationMs =
      stepRuns.length > 0 ? Math.round(totalDuration / stepRuns.length) : 0;

    const steps = (workflow.stepsJson as any[]) || [];

    return {
      workflowId: workflow.id,
      workflowName: workflow.name,
      totalRuns,
      successfulRuns,
      failedRuns,
      successRate,
      averageDurationMs,
      stepCount: steps.length,
    };
  }

  private generateEmpty14DayActivity(): DailyActivityPoint[] {
    const points: DailyActivityPoint[] = [];
    for (let i = 13; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const dateKey = d.toISOString().split('T')[0];
      const label = d.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
      });
      points.push({
        date: dateKey,
        label,
        successCount: 0,
        failedCount: 0,
      });
    }
    return points;
  }
}

function runIdAlias() {
  return true;
}
