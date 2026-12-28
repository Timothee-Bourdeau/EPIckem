import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreateMatchDto } from './dto/create-match.dto.js';
import { UpdateMatchDto } from './dto/update-match.dto.js';

const matchInclude = {
  stage: { include: { tournament: { select: { id: true, name: true } } } },
  stageGroup: true,
  team1: true,
  team2: true,
  winnerTeam: true,
} as const;

@Injectable()
export class MatchsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreateMatchDto) {
    const stage = await this.prisma.stage.findUnique({
      where: { id: dto.stageId },
      select: { id: true, tournamentId: true, mode: true },
    });
    if (!stage) throw new NotFoundException('Stage not found');

    await this.validateStageGroup(dto.stageGroupId, stage.id, stage.mode);
    await this.validateTeams(
      [dto.team1Id, dto.team2Id],
      stage.tournamentId,
    );
    this.validateDifferentTeams(dto.team1Id, dto.team2Id);

    return this.prisma.match.create({
      data: {
        stageId: dto.stageId,
        stageGroupId: dto.stageGroupId,
        team1Id: dto.team1Id,
        team2Id: dto.team2Id,
        bestOf: dto.bestOf,
        startsAt: dto.startsAt ? new Date(dto.startsAt) : undefined,
        roundNumber: dto.roundNumber,
        position: dto.position,
      },
      include: matchInclude,
    });
  }

  findAll(filters: { stageId?: string; stageGroupId?: string } = {}) {
    return this.prisma.match.findMany({
      where: {
        stageId: filters.stageId,
        stageGroupId: filters.stageGroupId,
      },
      include: matchInclude,
      orderBy: [{ roundNumber: 'asc' }, { position: 'asc' }],
    });
  }

  async findOne(id: string) {
    const match = await this.prisma.match.findUnique({
      where: { id },
      include: matchInclude,
    });
    if (!match) throw new NotFoundException('Match not found');
    return match;
  }

  async update(id: string, dto: UpdateMatchDto) {
    const current = await this.prisma.match.findUnique({
      where: { id },
      include: { stage: { select: { id: true, tournamentId: true, mode: true } } },
    });
    if (!current) throw new NotFoundException('Match not found');

    const stageGroupId = dto.stageGroupId === undefined
      ? current.stageGroupId
      : dto.stageGroupId;
    await this.validateStageGroup(
      stageGroupId,
      current.stage.id,
      current.stage.mode,
    );

    const team1Id = dto.team1Id === undefined ? current.team1Id : dto.team1Id;
    const team2Id = dto.team2Id === undefined ? current.team2Id : dto.team2Id;
    let winnerTeamId = dto.winnerTeamId === undefined
      ? current.winnerTeamId
      : dto.winnerTeamId;

    if (
      (dto.scoreTeam1 !== undefined || dto.scoreTeam2 !== undefined) &&
      (!team1Id || !team2Id)
    ) {
      throw new BadRequestException('Both teams must be assigned before entering a score');
    }

    if (dto.scoreTeam1 !== undefined && dto.scoreTeam2 !== undefined && winnerTeamId !== undefined) {
      if (dto.scoreTeam1 > dto.scoreTeam2) {
        winnerTeamId = team1Id;
      } else {
        winnerTeamId = team2Id;
      }
    }

    await this.validateTeams([team1Id, team2Id], current.stage.tournamentId);
    this.validateDifferentTeams(team1Id, team2Id);
    this.validateWinner(winnerTeamId, team1Id, team2Id);

    return this.prisma.match.update({
      where: { id },
      data: {
        stageGroupId: dto.stageGroupId,
        team1Id: dto.team1Id,
        team2Id: dto.team2Id,
        winnerTeamId: winnerTeamId,
        scoreTeam1: dto.scoreTeam1,
        scoreTeam2: dto.scoreTeam2,
        bestOf: dto.bestOf,
        status: dto.status,
        startsAt:
          dto.startsAt === undefined
            ? undefined
            : dto.startsAt === null
              ? null
              : new Date(dto.startsAt),
      },
      include: matchInclude,
    });
  }

  async remove(id: string) {
    await this.findOne(id);
    await this.prisma.match.delete({ where: { id } });
    return { deleted: true };
  }

  private async validateStageGroup(
    stageGroupId: string | null | undefined,
    stageId: string,
    stageMode: string,
  ) {
    if (!stageGroupId) return;
    if (stageMode !== 'GROUP') {
      throw new BadRequestException('Only group stages can contain group matches');
    }

    const group = await this.prisma.stageGroup.findUnique({
      where: { id: stageGroupId },
      select: { id: true, stageId: true },
    });
    if (!group) throw new NotFoundException('Stage group not found');
    if (group.stageId !== stageId) {
      throw new BadRequestException('Stage group does not belong to this stage');
    }
  }

  private async validateTeams(
    teamIds: Array<string | null | undefined>,
    tournamentId: string,
  ) {
    const distinctIds = [...new Set(teamIds.filter((id): id is string => !!id))];
    if (distinctIds.length === 0) return;

    const teams = await this.prisma.team.findMany({
      where: { id: { in: distinctIds }, tournamentId },
      select: { id: true },
    });
    if (teams.length !== distinctIds.length) {
      throw new BadRequestException('Match teams must belong to the stage tournament');
    }
  }

  private validateDifferentTeams(
    team1Id: string | null | undefined,
    team2Id: string | null | undefined,
  ) {
    if (team1Id && team2Id && team1Id === team2Id) {
      throw new BadRequestException('A team cannot play against itself');
    }
  }

  private validateWinner(
    winnerTeamId: string | null,
    team1Id: string | null,
    team2Id: string | null,
  ) {
    if (winnerTeamId && winnerTeamId !== team1Id && winnerTeamId !== team2Id) {
      throw new BadRequestException('Winner must be one of the match teams');
    }
  }
}
