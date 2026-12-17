import { BadRequestException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { PrismaService } from '../prisma/prisma.service.js';
import { UpdateMatchDto } from './dto/update-match.dto.js';
import { MatchsService } from './matchs.service.js';

describe('MatchsService', () => {
  let service: MatchsService;
  let prisma: {
    stage: { findUnique: ReturnType<typeof vi.fn> };
    stageGroup: { findUnique: ReturnType<typeof vi.fn> };
    team: { findMany: ReturnType<typeof vi.fn> };
    match: {
      create: ReturnType<typeof vi.fn>;
      findMany: ReturnType<typeof vi.fn>;
      findUnique: ReturnType<typeof vi.fn>;
      update: ReturnType<typeof vi.fn>;
      delete: ReturnType<typeof vi.fn>;
    };
  };

  beforeEach(async () => {
    prisma = {
      stage: { findUnique: vi.fn() },
      stageGroup: { findUnique: vi.fn() },
      team: { findMany: vi.fn() },
      match: {
        create: vi.fn(),
        findMany: vi.fn(),
        findUnique: vi.fn(),
        update: vi.fn(),
        delete: vi.fn(),
      },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [MatchsService, { provide: PrismaService, useValue: prisma }],
    }).compile();

    service = module.get<MatchsService>(MatchsService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('updates scores through UpdateMatchDto', async () => {
    const currentMatch = {
      id: 'match-id',
      team1Id: 'team-one',
      team2Id: 'team-two',
      winnerTeamId: null,
      stageGroupId: null,
      stage: { id: 'stage-id', tournamentId: 'tournament-id', mode: 'KNOCKOUT' },
    };
    prisma.match.findUnique.mockResolvedValue(currentMatch);
    prisma.team.findMany.mockResolvedValue([
      { id: 'team-one' },
      { id: 'team-two' },
    ]);
    prisma.match.update.mockResolvedValue({
      ...currentMatch,
      scoreTeam1: 2,
      scoreTeam2: 1,
    });

    const dto: UpdateMatchDto = { scoreTeam1: 2, scoreTeam2: 1 };
    await service.update('match-id', dto);

    expect(prisma.match.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'match-id' },
        data: expect.objectContaining({ scoreTeam1: 2, scoreTeam2: 1 }),
      }),
    );
  });

  it('rejects score updates when both teams are not assigned', async () => {
    prisma.match.findUnique.mockResolvedValue({
      id: 'match-id',
      team1Id: 'team-one',
      team2Id: null,
      winnerTeamId: null,
      stageGroupId: null,
      stage: { id: 'stage-id', tournamentId: 'tournament-id', mode: 'KNOCKOUT' },
    });

    await expect(
      service.update('match-id', { scoreTeam1: 2 } satisfies UpdateMatchDto),
    ).rejects.toThrow(BadRequestException);
    expect(prisma.match.update).not.toHaveBeenCalled();
  });
});
