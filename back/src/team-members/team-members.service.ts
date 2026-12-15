import {
  BadRequestException,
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
    const team = await this.prisma.team.findUnique({
      where: { id: dto.teamId },
      include: {
        tournament: { select: { maxTeamSize: true } },
      },
    });
    if (!team) throw new NotFoundException('Team not found');

    const user = await this.prisma.user.findUnique({
      where: { id: dto.userId },
      select: { id: true },
    });
    if (!user) throw new NotFoundException('User not found');

    const existingMember = await this.prisma.teamMember.findUnique({
      where: {
        teamId_userId: { teamId: dto.teamId, userId: dto.userId },
      },
      select: { id: true, acceptedAt: true },
    });

    if (existingMember?.acceptedAt) {
      throw new BadRequestException('User is already a member of this team');
    }

    if (existingMember) {
      throw new BadRequestException('An invitation is already pending for this user');
    }

    if (team.tournament.maxTeamSize !== null) {
      const memberCount = await this.prisma.teamMember.count({
        where: { teamId: dto.teamId, acceptedAt: { not: null } },
      });

      if (memberCount >= team.tournament.maxTeamSize) {
        throw new BadRequestException('Team is full');
      }
    }

    return this.prisma.teamMember.create({
      data: {
        displayName: dto.displayName,
        teamId: dto.teamId,
        userId: dto.userId,
        isLeader: dto.isLeader ?? false,
        acceptedAt: null,
      },
    });
  }

  async accept(id: string) {
    const member = await this.findOne(id);

    if (member.acceptedAt) {
      throw new BadRequestException('This invitation has already been accepted');
    }

    const team = await this.prisma.team.findUnique({
      where: { id: member.teamId },
      include: {
        tournament: { select: { maxTeamSize: true } },
      },
    });

    if (!team) throw new NotFoundException('Team not found');

    if (team.tournament.maxTeamSize !== null) {
      const memberCount = await this.prisma.teamMember.count({
        where: { teamId: member.teamId, acceptedAt: { not: null } },
      });

      if (memberCount >= team.tournament.maxTeamSize) {
        throw new BadRequestException('Team is full');
      }
    }

    return this.prisma.teamMember.update({
      where: { id },
      data: { acceptedAt: new Date() },
    });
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
}
