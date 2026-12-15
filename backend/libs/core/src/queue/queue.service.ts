import { Injectable } from '@nestjs/common';
import { Queue } from 'bullmq';
import { WorkflowJobData } from '../common/workflow-job.interface';

@Injectable()
export class QueueService {
  private queue: Queue;

  constructor() {
    const redisUrl = process.env.REDIS_URL || 'redis://localhost:6379';

    this.queue = new Queue('eventbridge-workflow', {
      connection: {
        url: redisUrl,
      },
    });
  }

  async addWorkflowJob(
    data: WorkflowJobData,
    options?: { delay?: number },
  ) {
    return this.queue.add('run-workflow', data, options);
  }
}
