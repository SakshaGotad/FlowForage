import { Test, TestingModule } from '@nestjs/testing';
import { AnalyticsController } from './analytics.controller';
import { AnalyticsService } from './analytics.service';

describe('AnalyticsController', () => {
  let controller: AnalyticsController;
  let analyticsService: AnalyticsService;

  const mockAnalyticsService = {
    getDashboardMetrics: jest.fn().mockResolvedValue({
      totalWorkflows: 12,
      activeWorkflows: 8,
      successfulExecutions: 1284,
      failedExecutions: 6,
      successRate: 99.5,
      dailyActivity: [
        { date: '2026-10-07', label: 'Oct 7', successCount: 36, failedCount: 1 },
      ],
      recentWorkflows: [
        {
          id: 'wf-1',
          name: 'GitHub to Todoist',
          status: 'active',
          triggerProvider: 'github',
          actionProviders: ['todoist'],
        },
      ],
      recentExecutions: [
        {
          id: 'run-1',
          workflowName: 'GitHub to Todoist',
          status: 'completed',
          durationMs: 320,
        },
      ],
    }),
    getWorkflowMetrics: jest.fn().mockResolvedValue({
      workflowId: 'wf-1',
      workflowName: 'GitHub to Todoist',
      totalRuns: 50,
      successfulRuns: 48,
      failedRuns: 2,
      successRate: 96.0,
      averageDurationMs: 245,
      stepCount: 2,
    }),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AnalyticsController],
      providers: [
        { provide: AnalyticsService, useValue: mockAnalyticsService },
      ],
    }).compile();

    controller = module.get<AnalyticsController>(AnalyticsController);
    analyticsService = module.get<AnalyticsService>(AnalyticsService);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('getDashboardMetrics', () => {
    it('should return aggregated KPI metrics and activity', async () => {
      const result = await controller.getDashboardMetrics({
        'x-user-id': 'user-123',
      });
      expect(result.totalWorkflows).toBe(12);
      expect(result.activeWorkflows).toBe(8);
      expect(result.successRate).toBe(99.5);
      expect(mockAnalyticsService.getDashboardMetrics).toHaveBeenCalledWith(
        'user-123',
      );
    });

    it('should throw BadRequestException if x-user-id header is missing', async () => {
      await expect(controller.getDashboardMetrics({})).rejects.toThrow(
        "User context required: Provide 'x-user-id' header",
      );
    });
  });

  describe('getWorkflowMetrics', () => {
    it('should return specific workflow metrics', async () => {
      const result = await controller.getWorkflowMetrics(
        { 'x-user-id': 'user-123' },
        'wf-1',
      );
      expect(result.workflowId).toBe('wf-1');
      expect(result.totalRuns).toBe(50);
      expect(mockAnalyticsService.getWorkflowMetrics).toHaveBeenCalledWith(
        'wf-1',
        'user-123',
      );
    });
  });
});
