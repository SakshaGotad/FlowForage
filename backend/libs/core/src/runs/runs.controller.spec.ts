import { Test, TestingModule } from '@nestjs/testing';
import { RunsController } from './runs.controller';
import { RunsService } from './runs.service';

describe('RunsController', () => {
  let controller: RunsController;
  let runsService: RunsService;

  const mockRunsService = {
    listRuns: jest.fn().mockResolvedValue({
      runs: [
        {
          id: 'run-1',
          workflowName: 'GitHub Issues to Todoist',
          status: 'completed',
          durationMs: 450,
        },
      ],
      total: 1,
      page: 1,
      limit: 20,
      totalPages: 1,
    }),
    getRunById: jest.fn().mockResolvedValue({
      id: 'run-1',
      workflowName: 'GitHub Issues to Todoist',
      status: 'completed',
      stepRuns: [],
    }),
    getRunSteps: jest.fn().mockResolvedValue([
      {
        id: 'step-1',
        stepId: 'create_todoist_task',
        status: 'completed',
        durationMs: 350,
      },
    ]),
    retryRun: jest.fn().mockResolvedValue({
      success: true,
      message: 'Run retried successfully',
    }),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [RunsController],
      providers: [{ provide: RunsService, useValue: mockRunsService }],
    }).compile();

    controller = module.get<RunsController>(RunsController);
    runsService = module.get<RunsService>(RunsService);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('listRuns', () => {
    it('should return paginated list of runs for user', async () => {
      const result = await controller.listRuns(
        { 'x-user-id': 'user-1' },
        'completed',
        'wf-1',
        undefined,
        1,
        20,
      );
      expect(result.total).toBe(1);
      expect(result.runs[0].id).toBe('run-1');
      expect(mockRunsService.listRuns).toHaveBeenCalledWith('user-1', {
        status: 'completed',
        workflowId: 'wf-1',
        search: undefined,
        page: 1,
        limit: 20,
      });
    });

    it('should throw BadRequestException if x-user-id is missing', async () => {
      await expect(controller.listRuns({})).rejects.toThrow(
        "User context required: Provide 'x-user-id' header",
      );
    });
  });

  describe('getRun', () => {
    it('should return single run by id', async () => {
      const result = await controller.getRun({ 'x-user-id': 'user-1' }, 'run-1');
      expect(result.id).toBe('run-1');
      expect(mockRunsService.getRunById).toHaveBeenCalledWith('run-1', 'user-1');
    });
  });

  describe('getSteps', () => {
    it('should return waterfall steps for run', async () => {
      const result = await controller.getSteps({ 'x-user-id': 'user-1' }, 'run-1');
      expect(result.length).toBe(1);
      expect(mockRunsService.getRunSteps).toHaveBeenCalledWith('run-1', 'user-1');
    });
  });

  describe('retryRun', () => {
    it('should retry failed execution run', async () => {
      const result = await controller.retryRun({ 'x-user-id': 'user-1' }, 'run-1');
      expect(result.success).toBe(true);
      expect(mockRunsService.retryRun).toHaveBeenCalledWith('run-1', 'user-1');
    });
  });
});
