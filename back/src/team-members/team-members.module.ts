import { Module } from '@nestjs/common';
import { TeamMembersService } from './team-members.service.js';
import { TeamMembersController } from './team-members.controller.js';
import { PrismaModule } from '../prisma/prisma.module.js';

@Module({
  imports: [PrismaModule],
  controllers: [TeamMembersController],
  providers: [TeamMembersService],
})
export class TeamMembersModule {}
