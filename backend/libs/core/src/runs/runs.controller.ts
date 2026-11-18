import {
  Controller,
  Get,
  Post,
  Param,
  Query,
  Headers,
  BadRequestException,
} from '@nestjs/common';
import { RunsService, ListRunsQueryDto } from './runs.service';

@Controller('runs')
export class RunsController {
  constructor(private readonly runsService: RunsService) {}

  private getUserId(headers: Record<string, any>): string {
    const userId = headers['x-user-id'];
    if (!userId) {
      throw new BadRequestException(
        "User context required: Provide 'x-user-id' header",
      );
    }
    return userId;
  }

  /**
   * GET /runs
   * Lists execution history scoped to requesting user.
   */
  @Get()
  async listRuns(
    @Headers() headers: Record<string, any>,
    @Query('status') status?: string,
    @Query('workflowId') workflowId?: string,
    @Query('search') search?: string,
    @Query('page') page?: number,
    @Query('limit') limit?: number,
  ) {
    const userId = this.getUserId(headers);
    return this.runsService.listRuns(userId, {
      status,
      workflowId,
      search,
      page,
      limit,
    });
  }

  /**
   * GET /runs/:id
   * Detailed run summary with payload & step timeline.
   */
  @Get(':id')
  async getRun(
    @Headers() headers: Record<string, any>,
    @Param('id') id: string,
  ) {
    const userId = this.getUserId(headers);
    return this.runsService.getRunById(id, userId);
  }

  /**
   * GET /runs/:id/steps
   * Step-by-step waterfall execution input/output payloads.
   */
  @Get(':id/steps')
  async getSteps(
    @Headers() headers: Record<string, any>,
    @Param('id') id: string,
  ) {
    const userId = this.getUserId(headers);
    return this.runsService.getRunSteps(id, userId);
  }

  /**
   * POST /runs/:id/retry
   * Resumes and retries execution from failed step.
   */
  @Post(':id/retry')
  async retryRun(
    @Headers() headers: Record<string, any>,
    @Param('id') id: string,
  ) {
    const userId = this.getUserId(headers);
    return this.runsService.retryRun(id, userId);
  }
}
