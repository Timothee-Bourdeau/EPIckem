import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { AuthModule } from './auth/auth.module.js';
import { PrismaModule } from './prisma/prisma.module.js';
import { UsersModule } from './users/users.module.js';
import { TournamentsModule } from './tournaments/tournaments.module.js';
import { TeamsModule } from './teams/teams.module.js';
import { TeamMembersModule } from './team-members/team-members.module.js';
import { StageModule } from './stage/stage.module.js';
import { MatchsModule } from './matchs/matchs.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      load: [() => ({ JWT_SECRET: process.env['JWT_SECRET'] })],
    }),
    AuthModule,
    PrismaModule,
    UsersModule,
    TournamentsModule,
    TeamsModule,
    TeamMembersModule,
    StageModule,
    MatchsModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
