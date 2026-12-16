import { BadRequestException } from '@nestjs/common';
import { CompetitionFormat } from '../../generated/prisma/index.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { TournamentsService } from './tournaments.service.js';

describe('TournamentsService', () => {
  it('creates a single-elimination bracket and advances byes on start', async () => {
    const createdMatches: Array<{
      roundNumber: number;
      position: number;
      team1Id: string | null;
      team2Id: string | null;
      winnerTeamId: string | null;
      status: string;
    }> = [];
    const transaction = {
      team: {
        findMany: vi.fn().mockResolvedValue(
          ['team-1', 'team-2', 'team-3', 'team-4', 'team-5'].map((id) => ({
            id,
            name: id,
            teamMembers: [{ id: `${id}-member` }],
          })),
        ),
      },
      tournament: {
        updateMany: vi.fn().mockResolvedValue({ count: 1 }),
        findUniqueOrThrow: vi.fn().mockResolvedValue({ id: 'tournament-1' }),
      },
      stage: {
        findFirst: vi.fn().mockResolvedValue(null),
        create: vi.fn().mockResolvedValue({ id: 'stage-1' }),
      },
      match: {
        create: vi.fn().mockImplementation(({ data }) => {
          createdMatches.push(data);
          return Promise.resolve(data);
        }),
      },
    };
    const prisma = {
      tournament: {
        findUnique: vi.fn().mockResolvedValue({
          createdById: 'owner-1',
          status: 'OPEN',
          mode: 'TEAM',
          competitionFormat: CompetitionFormat.SINGLE_ELIMINATION,
          startsAt: null,
          endsAt: null,
          minTeamSize: 1,
          maxTeamSize: 5,
        }),
      },
      $transaction: vi.fn((callback) => callback(transaction)),
    };
    const service = new TournamentsService(prisma as unknown as PrismaService);

    await service.start('tournament-1', 'owner-1');

    expect(createdMatches).toHaveLength(7);
    expect(
      createdMatches.slice(0, 4).filter((match) => match.winnerTeamId),
    ).toHaveLength(3);
    expect(createdMatches[0]).toMatchObject({
      roundNumber: 1,
      team1Id: 'team-1',
      team2Id: null,
      winnerTeamId: 'team-1',
      status: 'COMPLETED',
    });
    expect(createdMatches[1]).toMatchObject({
      roundNumber: 1,
      team1Id: 'team-4',
      team2Id: 'team-5',
      winnerTeamId: null,
      status: 'SCHEDULED',
    });
    expect(createdMatches[4]).toMatchObject({
      roundNumber: 2,
      team1Id: 'team-1',
      team2Id: null,
    });
    expect(transaction.tournament.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({ data: { status: 'IN_PROGRESS' } }),
    );
  });

  it('refuses to start before enough teams have registered', async () => {
    const transaction = {
      team: { findMany: vi.fn().mockResolvedValue([]) },
      tournament: {
        updateMany: vi.fn().mockResolvedValue({ count: 1 }),
        findUniqueOrThrow: vi.fn(),
      },
      stage: { findFirst: vi.fn(), create: vi.fn() },
      match: { create: vi.fn() },
    };
    const prisma = {
      tournament: {
        findUnique: vi.fn().mockResolvedValue({
          createdById: 'owner-1',
          status: 'OPEN',
          mode: 'TEAM',
          competitionFormat: CompetitionFormat.SINGLE_ELIMINATION,
          startsAt: null,
          endsAt: null,
          minTeamSize: 1,
          maxTeamSize: 5,
        }),
      },
      $transaction: vi.fn((callback) => callback(transaction)),
    };
    const service = new TournamentsService(prisma as unknown as PrismaService);

    await expect(service.start('tournament-1', 'owner-1')).rejects.toThrow(
      new BadRequestException(
        'At least two registered teams are required to start',
      ),
    );
    expect(transaction.stage.create).not.toHaveBeenCalled();
    expect(transaction.match.create).not.toHaveBeenCalled();
  });

  it('refuses to start while a team is below the minimum size', async () => {
    const transaction = {
      team: {
        findMany: vi.fn().mockResolvedValue([
          { id: 'team-1', name: 'Team One', teamMembers: [{ id: 'member-1' }] },
          { id: 'team-2', name: 'Team Two', teamMembers: [{ id: 'member-2' }] },
        ]),
      },
      tournament: {
        updateMany: vi.fn().mockResolvedValue({ count: 1 }),
        findUniqueOrThrow: vi.fn(),
      },
      stage: { findFirst: vi.fn(), create: vi.fn() },
      match: { create: vi.fn() },
    };
    const prisma = {
      tournament: {
        findUnique: vi.fn().mockResolvedValue({
          createdById: 'owner-1',
          status: 'OPEN',
          mode: 'TEAM',
          competitionFormat: CompetitionFormat.SINGLE_ELIMINATION,
          startsAt: null,
          endsAt: null,
          minTeamSize: 2,
          maxTeamSize: 5,
        }),
      },
      $transaction: vi.fn((callback) => callback(transaction)),
    };
    const service = new TournamentsService(prisma as unknown as PrismaService);

    await expect(service.start('tournament-1', 'owner-1')).rejects.toThrow(
      'Teams must have at least 2 accepted member(s): Team One, Team Two',
    );
    expect(transaction.stage.create).not.toHaveBeenCalled();
    expect(transaction.match.create).not.toHaveBeenCalled();
  });
});
