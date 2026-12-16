import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreateStageDto } from './dto/create-stage.dto.js';
import { UpdateStageDto } from './dto/update-stage.dto.js';

@Injectable()
export class StageService {
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreateStageDto) {
    const tournament = await this.prisma.tournament.findUnique({
      where: { id: dto.tournamentId },
      select: { id: true },
    });
    if (!tournament) throw new NotFoundException('Tournament not found');

    const lastStage = await this.prisma.stage.findFirst({
      where: { tournamentId: dto.tournamentId },
      orderBy: { position: 'desc' },
      select: { position: true },
    });

    return this.prisma.stage.create({
      data: {
        name: dto.name,
        tournamentId: dto.tournamentId,
        mode: dto.mode,
        position: (lastStage?.position ?? -1) + 1,
      },
      include: {
        tournament: { select: { id: true, name: true } },
        matches: {
          include: {
            team1: { select: { id: true, name: true } },
            team2: { select: { id: true, name: true } },
            winnerTeam: { select: { id: true, name: true } },
          },
          orderBy: [{ roundNumber: 'asc' }, { position: 'asc' }],
        },
        groups: true,
      },
    });
  }

  findAll(tournamentId?: string) {
    return this.prisma.stage.findMany({
      where: tournamentId ? { tournamentId } : undefined,
      include: {
        tournament: { select: { id: true, name: true } },
        matches: {
          include: {
            team1: { select: { id: true, name: true } },
            team2: { select: { id: true, name: true } },
            winnerTeam: { select: { id: true, name: true } },
          },
          orderBy: [{ roundNumber: 'asc' }, { position: 'asc' }],
        },
        groups: true,
        _count: { select: { matches: true, groups: true } },
      },
      orderBy: { position: 'asc' },
    });
  }

  async findOne(id: string) {
    const stage = await this.prisma.stage.findUnique({
      where: { id },
      include: {
        tournament: true,
        matches: true,
        groups: { include: { entries: true } },
      },
    });
    if (!stage) throw new NotFoundException('Stage not found');
    return stage;
  }

  async update(id: string, dto: UpdateStageDto) {
    await this.findOne(id);
    return this.prisma.stage.update({
      where: { id },
      data: {
        name: dto.name,
        mode: dto.mode,
      },
    });
  }

  async remove(id: string) {
    await this.findOne(id);

    const dependencies = await this.prisma.stage.findUnique({
      where: { id },
      select: { _count: { select: { matches: true, groups: true } } },
    });

    if (
      dependencies &&
      (dependencies._count.matches > 0 || dependencies._count.groups > 0)
    ) {
      throw new BadRequestException(
        'Cannot delete a stage with matches or groups',
      );
    }

    await this.prisma.stage.delete({ where: { id } });
    return { deleted: true };
  }
}
