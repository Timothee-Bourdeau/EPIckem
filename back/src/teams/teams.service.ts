import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { CreateTeamDto } from './dto/create-team.dto.js';
import { UpdateTeamDto } from './dto/update-team.dto.js';
import { PrismaService } from '../prisma/prisma.service.js';

@Injectable()
export class TeamsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreateTeamDto, creatorId: string) {
    return this.prisma.$transaction(async (tx) => {
      const tournament = await tx.tournament.findUnique({
        where: { id: dto.tournamentId },
        select: { id: true, name: true, mode: true, maxTeamSize: true, status: true },
      });

      if (!tournament) {
        throw new NotFoundException('Tournament not found');
      }

      if (tournament.status !== 'OPEN') {
        throw new BadRequestException(
          'Registrations are not open for this tournament',
        );
      }

      const registrationLock = await tx.tournament.updateMany({
        where: { id: dto.tournamentId, status: 'OPEN' },
        data: { updatedAt: new Date() },
      });
      if (registrationLock.count !== 1) {
        throw new BadRequestException(
          'Registrations are not open for this tournament',
        );
      }

      const creator = await tx.user.findUnique({
        where: { id: creatorId },
        select: { id: true, username: true },
      });

      if (!creator) {
        throw new NotFoundException('User not found');
      }

      const existingTeam = await tx.team.findFirst({
        where: {
          tournamentId: dto.tournamentId,
          teamMembers: {
            some: { userId: creatorId, acceptedAt: { not: null } },
          },
        },
        select: { id: true },
      });

      if (existingTeam) {
        throw new BadRequestException(
          'You are already registered for this tournament',
        );
      }

      const nameExists = await tx.team.findFirst({
        where: { tournamentId: dto.tournamentId, name: dto.name },
        select: { id: true },
      });

      if (nameExists) {
        throw new BadRequestException(
          'A team with this name already exists in the tournament',
        );
      }

      return tx.team.create({
        data: {
          name: dto.name,
          tournamentId: dto.tournamentId,
          accessToken: randomUUID(),
          expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
          teamMembers: {
            create: {
              displayName: creator.username,
              userId: creator.id,
              isLeader: true,
              acceptedAt: new Date(),
            },
          },
        },
        include: {
          teamMembers: true,
          tournament: {
            select: {
              id: true,
              name: true,
              mode: true,
              maxTeamSize: true,
              status: true,
            }, 
          },
        },
      });
    });
  }

  findAll() {
    return this.prisma.team.findMany({
      include: {
        tournament: { select: { id: true, name: true } },
        teamMembers: true,
        _count: { select: { teamMembers: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findOne(id: string) {
    const team = await this.prisma.team.findUnique({
      where: { id },
      include: {
        tournament: true,
        teamMembers: true,
      },
    });

    if (!team) {
      throw new NotFoundException('Team not found');
    }

    return team;
  }

  async update(id: string, dto: UpdateTeamDto) {
    await this.findOne(id);

    if (dto.name) {
      const team = await this.prisma.team.findUnique({
        where: { id },
        select: { tournamentId: true },
      });

      const nameExists = await this.prisma.team.findFirst({
        where: {
          tournamentId: team!.tournamentId,
          name: dto.name,
          NOT: { id },
        },
        select: { id: true },
      });

      if (nameExists) {
        throw new BadRequestException(
          'A team with this name already exists in the tournament',
        );
      }
    }

    return this.prisma.team.update({
      where: { id },
      data: { name: dto.name },
    });
  }

  async remove(id: string) {
    await this.findOne(id);
    await this.prisma.team.delete({ where: { id } });
    return { deleted: true };
  }

  async findForUserInTournament(tournamentId: string, userId: string) {
    const team = await this.prisma.team.findFirst({
      where: {
        tournamentId,
        teamMembers: {
          some: { userId, acceptedAt: { not: null } },
        },
      },
      include: {
        teamMembers: {
          include: { user: { select: { id: true, username: true } } },
          orderBy: { id: 'asc' },
        },
        tournament: {
          select: { id: true, name: true, mode: true, maxTeamSize: true, status: true},
        },
      },
    });

    return team;
  }
}
