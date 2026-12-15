import { Module, forwardRef } from '@nestjs/common';
import { WorkflowService } from './workflow.service';
import { WorkflowController } from './workflow.controller';
import { DatabaseModule } from '../storage/database.module';
import { RegistryModule } from '../registry/registry.module';
import { ConnectionsModule } from '../connections/connections.module';
import { ExecutorModule } from '../executor/executor.module';

@Module({
  imports: [
    DatabaseModule,
    RegistryModule,
    ConnectionsModule,
    forwardRef(() => ExecutorModule),
  ],
  controllers: [WorkflowController],
  providers: [WorkflowService],
  exports: [WorkflowService],
})
export class WorkflowModule {}
