import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { CreateTeamMemberDto } from './dto/create-team-member.dto.js';
import { UpdateTeamMemberDto } from './dto/update-team-member.dto.js';
import { PrismaService } from '../prisma/prisma.service.js';

@Injectable()
export class TeamMembersService {
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreateTeamMemberDto) {
    return this.prisma.$transaction(async (tx) => {
      const team = await tx.team.findUnique({
        where: { id: dto.teamId },
        include: {
          tournament: {
            select: { id: true, mode: true, status: true, maxTeamSize: true },
          },
        },
      });
      if (!team) throw new NotFoundException('Team not found');
      if (team.tournament.status !== 'OPEN') {
        throw new BadRequestException('Tournament registrations are closed');
      }
      if (team.tournament.mode === 'SOLO') {
        throw new BadRequestException(
          'Solo tournament entries cannot invite members',
        );
      }

      const registrationLock = await tx.tournament.updateMany({
        where: { id: team.tournamentId, status: 'OPEN' },
        data: { updatedAt: new Date() },
      });
      if (registrationLock.count !== 1) {
        throw new BadRequestException('Tournament registrations are closed');
      }

      const user = dto.userId
        ? await tx.user.findUnique({
            where: { id: dto.userId },
            select: { id: true, username: true },
          })
        : await tx.user.findUnique({
            where: { username: dto.username },
            select: { id: true, username: true },
          });
      if (!user) throw new NotFoundException('User not found');

      const existingMember = await tx.teamMember.findUnique({
        where: {
          teamId_userId: { teamId: dto.teamId, userId: user.id },
        },
        select: { id: true, acceptedAt: true },
      });

      if (existingMember?.acceptedAt) {
        throw new BadRequestException('User is already a member of this team');
      }

      if (existingMember) {
        throw new BadRequestException(
          'An invitation is already pending for this user',
        );
      }

      if (team.tournament.maxTeamSize !== null) {
        const memberCount = await tx.teamMember.count({
          where: { teamId: dto.teamId, acceptedAt: { not: null } },
        });

        if (memberCount >= team.tournament.maxTeamSize) {
          throw new BadRequestException('Team is full');
        }
      }

      return tx.teamMember.create({
        data: {
          displayName: dto.displayName || user.username,
          teamId: dto.teamId,
          userId: user.id,
          isLeader: false,
          acceptedAt: null,
        },
      });
    });
  }

  async accept(id: string, userId: string) {
    return this.prisma.$transaction(async (tx) => {
      const member = await tx.teamMember.findUnique({
        where: { id },
        include: { team: true, user: true },
      });
      if (!member) throw new NotFoundException('Team member not found');

      if (member.userId !== userId) {
        throw new ForbiddenException('This invitation does not belong to you');
      }

      if (member.acceptedAt) {
        throw new BadRequestException(
          'This invitation has already been accepted',
        );
      }

      const registrationLock = await tx.tournament.updateMany({
        where: { id: member.team.tournamentId, status: 'OPEN' },
        data: { updatedAt: new Date() },
      });
      if (registrationLock.count !== 1) {
        throw new BadRequestException('Tournament registrations are closed');
      }

      const team = await tx.team.findUnique({
        where: { id: member.teamId },
        include: {
          tournament: { select: { mode: true, maxTeamSize: true } },
        },
      });
      if (!team) throw new NotFoundException('Team not found');
      if (team.tournament.mode === 'SOLO') {
        throw new BadRequestException(
          'Solo tournament entries cannot have additional members',
        );
      }

      if (team.tournament.maxTeamSize !== null) {
        const memberCount = await tx.teamMember.count({
          where: { teamId: member.teamId, acceptedAt: { not: null } },
        });

        if (memberCount >= team.tournament.maxTeamSize) {
          throw new BadRequestException('Team is full');
        }
      }

      return tx.teamMember.update({
        where: { id },
        data: { acceptedAt: new Date() },
      });
    });
  }

  async decline(id: string, userId: string) {
    const member = await this.findOne(id);

    if (member.userId !== userId) {
      throw new ForbiddenException('This invitation does not belong to you');
    }

    if (member.acceptedAt) {
      throw new BadRequestException(
        'Accepted members cannot decline an invitation',
      );
    }

    await this.prisma.teamMember.delete({ where: { id } });
    return { declined: true };
  }

  findAll() {
    return this.prisma.teamMember.findMany({
      include: { team: true, user: true },
      orderBy: { id: 'asc' },
    });
  }

  async findOne(id: string) {
    const member = await this.prisma.teamMember.findUnique({
      where: { id },
      include: { team: true, user: true },
    });
    if (!member) throw new NotFoundException('Team member not found');
    return member;
  }

  async update(id: string, dto: UpdateTeamMemberDto) {
    await this.findOne(id);

    return this.prisma.teamMember.update({
      where: { id },
      data: {
        displayName: dto.displayName,
        isLeader: dto.isLeader,
      },
    });
  }

  async remove(id: string) {
    await this.findOne(id);
    await this.prisma.teamMember.delete({ where: { id } });
    return { deleted: true };
  }

  async findInvitations(userId: string) {
    return this.prisma.teamMember.findMany({
      where: {
        userId,
        acceptedAt: null,
      },
      include: {
        team: {
          include: {
            tournament: true,
          },
        },
      },
    });
  }

  async refuse(id: string) {
    const member = await this.findOne(id);

    if (member.acceptedAt !== null) {
      throw new BadRequestException(
        'This invitation has already been accepted',
      );
    }

    await this.prisma.teamMember.delete({ where: { id } });
    return { deleted: true };
  }

  findPendingForUser(userId: string) {
    return this.prisma.teamMember.findMany({
      where: { userId, acceptedAt: null },
      include: {
        team: {
          include: {
            tournament: {
              select: { id: true, name: true, status: true },
            },
          },
        },
      },
      orderBy: { id: 'desc' },
    });
  }
}
