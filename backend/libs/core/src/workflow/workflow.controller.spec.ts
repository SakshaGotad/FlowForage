import { Test, TestingModule } from '@nestjs/testing';
import { WorkflowController } from './workflow.controller';
import { WorkflowService } from './workflow.service';
import { WorkflowStatus } from '../common/interfaces';

describe('WorkflowController', () => {
  let controller: WorkflowController;
  let workflowService: WorkflowService;

  const mockWorkflowService = {
    createWorkflow: jest.fn().mockResolvedValue({
      id: 'wf-1',
      name: 'Sync GitHub to Todoist',
      status: WorkflowStatus.ACTIVE,
    }),
    listUserWorkflows: jest.fn().mockResolvedValue([
      {
        id: 'wf-1',
        name: 'Sync GitHub to Todoist',
        status: WorkflowStatus.ACTIVE,
      },
    ]),
    getWorkflowById: jest.fn().mockResolvedValue({
      id: 'wf-1',
      name: 'Sync GitHub to Todoist',
      status: WorkflowStatus.ACTIVE,
    }),
    updateWorkflow: jest.fn().mockResolvedValue({
      id: 'wf-1',
      name: 'Updated Name',
    }),
    updateStatus: jest.fn().mockResolvedValue({
      id: 'wf-1',
      status: WorkflowStatus.PAUSED,
    }),
    deleteWorkflow: jest.fn().mockResolvedValue(undefined),
    testStep: jest.fn().mockResolvedValue({
      success: true,
      output: { id: 'task-123', content: 'New Task' },
      durationMs: 120,
    }),
    testWorkflow: jest.fn().mockResolvedValue({
      success: true,
      runId: 'run-123',
      status: 'completed',
    }),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [WorkflowController],
      providers: [
        { provide: WorkflowService, useValue: mockWorkflowService },
      ],
    }).compile();

    controller = module.get<WorkflowController>(WorkflowController);
    workflowService = module.get<WorkflowService>(WorkflowService);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('testStep', () => {
    it('should dispatch single test step', async () => {
      const result = await controller.testStep(
        { 'x-user-id': 'user-1' },
        {
          provider: 'todoist',
          operationKey: 'task.create',
          input: { content: 'Test Task' },
        },
      );
      expect(result.success).toBe(true);
      expect(mockWorkflowService.testStep).toHaveBeenCalled();
    });
  });

  describe('testWorkflow', () => {
    it('should test entire workflow on-demand', async () => {
      const result = await controller.testWorkflow(
        { 'x-user-id': 'user-1' },
        'wf-1',
        { payload: { sample: 'test' } },
      );
      expect(result.success).toBe(true);
      expect(mockWorkflowService.testWorkflow).toHaveBeenCalled();
    });
  });

  describe('createWorkflow', () => {
    it('should create a new workflow', async () => {
      const result = await controller.createWorkflow(
        { 'x-user-id': 'user-1' },
        {
          name: 'Sync GitHub to Todoist',
          trigger: { provider: 'github', operationKey: 'issue.created' },
          steps: [{ id: 's1', provider: 'todoist', operationKey: 'task.create', inputMapping: {} }],
        },
      );
      expect(result.id).toBe('wf-1');
      expect(mockWorkflowService.createWorkflow).toHaveBeenCalled();
    });
  });
});
