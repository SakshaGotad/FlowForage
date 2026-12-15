import {
  Controller,
  Get,
  Param,
  Headers,
  BadRequestException,
} from '@nestjs/common';
import { AnalyticsService } from './analytics.service';

@Controller('analytics')
export class AnalyticsController {
  constructor(private readonly analyticsService: AnalyticsService) {}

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
   * GET /analytics/dashboard
   * Returns aggregated KPI metrics and 14-day activity chart for Stitch Dashboard.
   */
  @Get('dashboard')
  async getDashboardMetrics(@Headers() headers: Record<string, any>) {
    const userId = this.getUserId(headers);
    return this.analyticsService.getDashboardMetrics(userId);
  }

  /**
   * GET /analytics/workflows/:id
   * Returns detailed run counts, success rate, and average latency for a single workflow.
   */
  @Get('workflows/:id')
  async getWorkflowMetrics(
    @Headers() headers: Record<string, any>,
    @Param('id') id: string,
  ) {
    const userId = this.getUserId(headers);
    return this.analyticsService.getWorkflowMetrics(id, userId);
  }
}
