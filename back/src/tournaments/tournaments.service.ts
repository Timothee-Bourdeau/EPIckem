import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  CompetitionFormat,
  MatchStatus,
  TournamentStatus,
} from '../../generated/prisma/index.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreateTournamentDto } from './dto/create-tournament.dto.js';
import { UpdateTournamentDto } from './dto/update-tournament.dto.js';

@Injectable()
export class TournamentsService {
  constructor(private readonly prisma: PrismaService) {}

  findGames() {
    return this.prisma.game.findMany({
      select: { id: true, name: true, description: true },
      orderBy: { name: 'asc' },
    });
  }

  findAll(status?: TournamentStatus) {
    return this.prisma.tournament.findMany({
      where: status ? { status } : undefined,
      include: {
        game: true,
        createdBy: { select: { id: true, username: true } },
        _count: { select: { teams: true, stages: true } },
      },
      orderBy: { startsAt: { sort: 'asc', nulls: 'last' } },
    });
  }

  async findOne(id: string) {
    const tournament = await this.prisma.tournament.findUnique({
      where: { id },
      include: {
        game: true,
        createdBy: { select: { id: true, username: true } },
        _count: { select: { teams: true, stages: true } },
      },
    });
    if (!tournament) throw new NotFoundException('Tournament not found');
    return tournament;
  }

  async create(dto: CreateTournamentDto, createdById: string) {
    this.validateDatesAndSizes({
      startsAt: dto.startsAt,
      endsAt: dto.endsAt,
      minTeamSize: dto.mode === 'SOLO' ? 1 : dto.minTeamSize,
      maxTeamSize: dto.mode === 'SOLO' ? 1 : dto.maxTeamSize,
    });
    if (!dto.gameId && !dto.gameName?.trim()) {
      throw new BadRequestException('gameId or gameName is required');
    }
    if (dto.status === 'IN_PROGRESS' || dto.status === 'COMPLETED') {
      throw new BadRequestException(
        'A tournament must be opened before it can be started',
      );
    }

    let gameId = dto.gameId;
    if (gameId) {
      await this.assertGameExists(gameId);
    } else {
      const gameName = dto.gameName!.trim();
      const existingGame = await this.prisma.game.findFirst({
        where: { name: { equals: gameName, mode: 'insensitive' } },
        select: { id: true },
      });
      const game =
        existingGame ??
        (await this.prisma.game.create({
          data: { name: gameName },
          select: { id: true },
        }));
      gameId = game.id;
    }

    return this.prisma.tournament.create({
      data: {
        name: dto.name,
        gameId,
        description: dto.description,
        mode: dto.mode,
        competitionFormat:
          dto.competitionFormat ?? CompetitionFormat.SINGLE_ELIMINATION,
        status: dto.status,
        location: dto.location,
        startsAt: dto.startsAt ? new Date(dto.startsAt) : undefined,
        endsAt: dto.endsAt ? new Date(dto.endsAt) : undefined,
        minTeamSize: dto.mode === 'SOLO' ? 1 : dto.minTeamSize,
        maxTeamSize: dto.mode === 'SOLO' ? 1 : dto.maxTeamSize,
        createdById,
      },
      include: {
        game: true,
        createdBy: { select: { id: true, username: true } },
        _count: { select: { teams: true, stages: true } },
      },
    });
  }

  async update(id: string, dto: UpdateTournamentDto, userId: string) {
    const current = await this.assertOwner(id, userId);
    if (dto.status === 'IN_PROGRESS' || dto.status === 'COMPLETED') {
      throw new BadRequestException(
        'Use the start action to start a tournament; completion is managed separately',
      );
    }
    if (current.status !== 'DRAFT' && dto.status === 'OPEN') {
      throw new BadRequestException('Only a draft tournament can be opened');
    }
    this.validateDatesAndSizes({
      startsAt: dto.startsAt ?? current.startsAt?.toISOString(),
      endsAt: dto.endsAt ?? current.endsAt?.toISOString(),
      minTeamSize:
        dto.mode === 'SOLO'
          ? 1
          : (dto.minTeamSize ?? current.minTeamSize ?? undefined),
      maxTeamSize:
        dto.mode === 'SOLO'
          ? 1
          : (dto.maxTeamSize ?? current.maxTeamSize ?? undefined),
    });
    if (dto.gameId) await this.assertGameExists(dto.gameId);

    return this.prisma.tournament.update({
      where: { id },
      data: {
        name: dto.name,
        gameId: dto.gameId,
        description: dto.description,
        mode: dto.mode,
        competitionFormat: dto.competitionFormat,
        status: dto.status,
        location: dto.location,
        startsAt: dto.startsAt ? new Date(dto.startsAt) : undefined,
        endsAt: dto.endsAt ? new Date(dto.endsAt) : undefined,
        minTeamSize: dto.mode === 'SOLO' ? 1 : dto.minTeamSize,
        maxTeamSize: dto.mode === 'SOLO' ? 1 : dto.maxTeamSize,
      },
      include: { game: true },
    });
  }

  async start(id: string, userId: string) {
    const tournament = await this.assertOwner(id, userId);
    if (tournament.status !== 'OPEN') {
      throw new BadRequestException('Only an open tournament can be started');
    }
    if (tournament.competitionFormat !== CompetitionFormat.SINGLE_ELIMINATION) {
      throw new BadRequestException('Unsupported competition format');
    }

    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.tournament.updateMany({
        where: { id, status: 'OPEN', createdById: userId },
        data: { status: 'IN_PROGRESS' },
      });
      if (updated.count !== 1) {
        throw new BadRequestException(
          'This tournament can no longer be started',
        );
      }

      const entrants = await tx.team.findMany({
        where: { tournamentId: id },
        orderBy: { createdAt: 'asc' },
        select: {
          id: true,
          name: true,
          teamMembers: {
            where: { acceptedAt: { not: null } },
            select: { id: true },
          },
        },
      });

      if (entrants.length < 2) {
        throw new BadRequestException(
          'At least two registered teams are required to start',
        );
      }

      const minTeamSize =
        tournament.mode === 'SOLO' ? 1 : tournament.minTeamSize;
      const maxTeamSize =
        tournament.mode === 'SOLO' ? 1 : tournament.maxTeamSize;
      const incompleteTeams = minTeamSize
        ? entrants.filter((team) => team.teamMembers.length < minTeamSize)
        : [];
      if (incompleteTeams.length > 0) {
        throw new BadRequestException(
          `Teams must have at least ${minTeamSize} accepted member(s): ${incompleteTeams.map((team) => team.name).join(', ')}`,
        );
      }
      const oversizedTeams = maxTeamSize
        ? entrants.filter((team) => team.teamMembers.length > maxTeamSize)
        : [];
      if (oversizedTeams.length > 0) {
        throw new BadRequestException(
          `Teams cannot have more than ${maxTeamSize} accepted member(s): ${oversizedTeams.map((team) => team.name).join(', ')}`,
        );
      }

      const existingStage = await tx.stage.findFirst({
        where: { tournamentId: id },
        orderBy: { position: 'asc' },
        include: { _count: { select: { matches: true, groups: true } } },
      });
      if (
        existingStage &&
        (existingStage._count.matches > 0 || existingStage._count.groups > 0)
      ) {
        throw new BadRequestException(
          'This tournament already has stages or matches and cannot be started automatically',
        );
      }

      const stage = existingStage
        ? await tx.stage.update({
            where: { id: existingStage.id },
            data: { name: 'Élimination directe', mode: 'KNOCKOUT' },
          })
        : await tx.stage.create({
            data: {
              tournamentId: id,
              name: 'Élimination directe',
              position: 0,
              mode: 'KNOCKOUT',
            },
          });

      const bracketSize = 2 ** Math.ceil(Math.log2(entrants.length));
      const seededEntrants = this.seedEntrants(
        bracketSize,
        entrants.map((team) => team.id),
      );
      let previousRound: Array<{ winnerTeamId: string | null }> = [];
      const totalRounds = Math.log2(bracketSize);

      for (let roundNumber = 1; roundNumber <= totalRounds; roundNumber += 1) {
        const matchCount = bracketSize / 2 ** roundNumber;
        const roundMatches: Array<{ winnerTeamId: string | null }> = [];

        for (let position = 0; position < matchCount; position += 1) {
          const firstRound = roundNumber === 1;
          const team1Id = firstRound
            ? (seededEntrants[position * 2] ?? null)
            : (previousRound[position * 2]?.winnerTeamId ?? null);
          const team2Id = firstRound
            ? (seededEntrants[position * 2 + 1] ?? null)
            : (previousRound[position * 2 + 1]?.winnerTeamId ?? null);
          const winnerTeamId =
            roundNumber === 1 && (team1Id === null) !== (team2Id === null)
              ? (team1Id ?? team2Id)
              : null;

          await tx.match.create({
            data: {
              stageId: stage.id,
              roundNumber,
              position,
              team1Id,
              team2Id,
              winnerTeamId,
              status: winnerTeamId
                ? MatchStatus.COMPLETED
                : MatchStatus.SCHEDULED,
            },
          });
          roundMatches.push({ winnerTeamId });
        }

        previousRound = roundMatches;
      }

      return tx.tournament.findUniqueOrThrow({
        where: { id },
        include: {
          game: true,
          createdBy: { select: { id: true, username: true } },
          _count: { select: { teams: true, stages: true } },
        },
      });
    });
  }

  async remove(id: string, userId: string) {
    await this.assertOwner(id, userId);
    await this.prisma.tournament.delete({ where: { id } });
    return { deleted: true };
  }

  private async assertOwner(id: string, userId: string) {
    const tournament = await this.prisma.tournament.findUnique({
      where: { id },
      select: {
        createdById: true,
        status: true,
        mode: true,
        competitionFormat: true,
        startsAt: true,
        endsAt: true,
        minTeamSize: true,
        maxTeamSize: true,
      },
    });
    if (!tournament) throw new NotFoundException('Tournament not found');
    if (tournament.createdById !== userId) {
      throw new ForbiddenException('Only the tournament owner can manage it');
    }
    return tournament;
  }

  private async assertGameExists(gameId: string) {
    const game = await this.prisma.game.findUnique({
      where: { id: gameId },
      select: { id: true },
    });
    if (!game) throw new NotFoundException('Game not found');
  }

  private seedEntrants(
    bracketSize: number,
    entrantIds: string[],
  ): Array<string | null> {
    let seeds = [1, 2];
    for (let size = 4; size <= bracketSize; size *= 2) {
      seeds = seeds.flatMap((seed) => [seed, size + 1 - seed]);
    }

    return seeds.map((seed) => entrantIds[seed - 1] ?? null);
  }

  private validateDatesAndSizes(input: {
    startsAt?: string;
    endsAt?: string;
    minTeamSize?: number;
    maxTeamSize?: number;
  }) {
    if (
      input.startsAt &&
      input.endsAt &&
      new Date(input.startsAt) >= new Date(input.endsAt)
    ) {
      throw new BadRequestException('startsAt must be before endsAt');
    }
    if (
      input.minTeamSize !== undefined &&
      input.maxTeamSize !== undefined &&
      input.minTeamSize > input.maxTeamSize
    ) {
      throw new BadRequestException('minTeamSize must not exceed maxTeamSize');
    }
  }
}
