import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { TournamentStatus } from '../../generated/prisma/index.js';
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
    this.validateDatesAndSizes(dto);
    if (!dto.gameId && !dto.gameName?.trim()) {
      throw new BadRequestException('gameId or gameName is required');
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
        status: dto.status,
        location: dto.location,
        startsAt: dto.startsAt ? new Date(dto.startsAt) : undefined,
        endsAt: dto.endsAt ? new Date(dto.endsAt) : undefined,
        minTeamSize: dto.minTeamSize,
        maxTeamSize: dto.maxTeamSize,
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
    this.validateDatesAndSizes({
      startsAt: dto.startsAt ?? current.startsAt?.toISOString(),
      endsAt: dto.endsAt ?? current.endsAt?.toISOString(),
      minTeamSize: dto.minTeamSize ?? current.minTeamSize ?? undefined,
      maxTeamSize: dto.maxTeamSize ?? current.maxTeamSize ?? undefined,
    });
    if (dto.gameId) await this.assertGameExists(dto.gameId);

    return this.prisma.tournament.update({
      where: { id },
      data: {
        name: dto.name,
        gameId: dto.gameId,
        description: dto.description,
        mode: dto.mode,
        status: dto.status,
        location: dto.location,
        startsAt: dto.startsAt ? new Date(dto.startsAt) : undefined,
        endsAt: dto.endsAt ? new Date(dto.endsAt) : undefined,
        minTeamSize: dto.minTeamSize,
        maxTeamSize: dto.maxTeamSize,
      },
      include: { game: true },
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
