import { Module } from '@nestjs/common';
import { RunsService } from './runs.service';
import { RunsController } from './runs.controller';
import { DatabaseModule } from '../storage/database.module';
import { EngineModule } from '../engine/engine.module';

@Module({
  imports: [DatabaseModule, EngineModule],
  controllers: [RunsController],
  providers: [RunsService],
  exports: [RunsService],
})
export class RunsModule {}
