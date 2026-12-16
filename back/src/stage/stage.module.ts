import { Module } from '@nestjs/common';
import { StageService } from './stage.service.js';
import { StageController } from './stage.controller.js';
import { PrismaModule } from '../prisma/prisma.module.js';

@Module({
  imports: [PrismaModule],
  controllers: [StageController],
  providers: [StageService],
})
export class StageModule {}
