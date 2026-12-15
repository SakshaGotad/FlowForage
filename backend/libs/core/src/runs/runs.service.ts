import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../storage/prisma.service';
import { EngineService } from '../engine/engine.service';

export interface ListRunsQueryDto {
  status?: string;
  workflowId?: string;
  search?: string;
  page?: number;
  limit?: number;
}

export interface PaginatedRunsResult {
  runs: any[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

@Injectable()
export class RunsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly engineService: EngineService,
  ) {}

  /**
   * Lists workflow execution runs scoped to the requesting user.
   * Supports filtering by status, workflowId, search, and pagination.
   */
  async listRuns(
    userId: string,
    query: ListRunsQueryDto = {},
  ): Promise<PaginatedRunsResult> {
    if (!userId) {
      throw new BadRequestException('userId is required');
    }

    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.max(1, Math.min(100, Number(query.limit) || 20));
    const skip = (page - 1) * limit;

    // 1. Get all workflow IDs owned by the user
    const userWorkflows = await this.prisma.workflow.findMany({
      where: { userId },
      select: { id: true },
    });

    const userWorkflowIds = userWorkflows.map((w) => w.id);

    // If user has no workflows, return empty result
    if (userWorkflowIds.length === 0) {
      return {
        runs: [],
        total: 0,
        page,
        limit,
        totalPages: 0,
      };
    }

    // 2. Build where filter
    const where: any = {
      workflowId: { in: userWorkflowIds },
    };

    if (query.workflowId) {
      if (!userWorkflowIds.includes(query.workflowId)) {
        throw new ForbiddenException(
          'You do not have access to this workflow execution history',
        );
      }
      where.workflowId = query.workflowId;
    }

    if (query.status && query.status.toLowerCase() !== 'all') {
      where.status = query.status.toLowerCase();
    }

    if (query.search) {
      where.workflowName = {
        contains: query.search,
        mode: 'insensitive',
      };
    }

    // 3. Query total and paginated records
    const [total, runs] = await Promise.all([
      this.prisma.workflowRun.count({ where }),
      this.prisma.workflowRun.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
        include: {
          stepRuns: {
            select: {
              id: true,
              stepId: true,
              status: true,
              durationMs: true,
            },
          },
        },
      }),
    ]);

    const formattedRuns = runs.map((run) => {
      const durationMs =
        run.completedAt && run.startedAt
          ? run.completedAt.getTime() - run.startedAt.getTime()
          : null;

      return {
        id: run.id,
        workflowId: run.workflowId,
        workflowName: run.workflowName,
        workflowVersion: run.workflowVersion,
        status: run.status,
        currentStepIndex: run.currentStepIndex,
        startedAt: run.startedAt,
        completedAt: run.completedAt,
        durationMs,
        error: run.error,
        triggerPayload: run.triggerPayload,
        totalSteps: run.stepRuns.length,
        completedSteps: run.stepRuns.filter((s) => s.status === 'completed').length,
      };
    });

    return {
      runs: formattedRuns,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  /**
   * Gets details of a single workflow execution run.
   */
  async getRunById(runId: string, userId: string): Promise<any> {
    const run = await this.prisma.workflowRun.findUnique({
      where: { id: runId },
      include: {
        workflow: {
          select: {
            id: true,
            userId: true,
            name: true,
            triggerJson: true,
            stepsJson: true,
          },
        },
        stepRuns: {
          orderBy: { createdAt: 'asc' },
        },
      },
    });

    if (!run) {
      throw new NotFoundException(`Execution run ${runId} not found`);
    }

    if (run.workflow && run.workflow.userId !== userId) {
      throw new ForbiddenException('Access denied to this execution run');
    }

    const durationMs =
      run.completedAt && run.startedAt
        ? run.completedAt.getTime() - run.startedAt.getTime()
        : null;

    return {
      id: run.id,
      workflowId: run.workflowId,
      workflowName: run.workflowName,
      workflowVersion: run.workflowVersion,
      status: run.status,
      startedAt: run.startedAt,
      completedAt: run.completedAt,
      durationMs,
      error: run.error,
      triggerPayload: run.triggerPayload,
      context: run.contextJson,
      stepRuns: run.stepRuns,
      workflow: run.workflow,
    };
  }

  /**
   * Retrieves step-by-step waterfall execution history for a run.
   */
  async getRunSteps(runId: string, userId: string): Promise<any[]> {
    await this.getRunById(runId, userId); // Ownership check

    return this.prisma.stepRun.findMany({
      where: { workflowRunId: runId },
      orderBy: { createdAt: 'asc' },
    });
  }

  /**
   * Retries an execution run from its failed step.
   */
  async retryRun(runId: string, userId: string): Promise<any> {
    await this.getRunById(runId, userId); // Ownership check
    return this.engineService.retryWorkflow(runId);
  }
}
