import { Module } from '@nestjs/common';
import { MatchsService } from './matchs.service.js';
import { MatchsController } from './matchs.controller.js';
import { PrismaModule } from '../prisma/prisma.module.js';

@Module({
  imports: [PrismaModule],
  controllers: [MatchsController],
  providers: [MatchsService],
})
export class MatchsModule {}
