import { Test, TestingModule } from '@nestjs/testing';
import { PrismaService } from '../prisma/prisma.service.js';
import { MatchsService } from './matchs.service.js';

describe('MatchsService', () => {
  let service: MatchsService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        MatchsService,
        {
          provide: PrismaService,
          useValue: {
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
          },
        },
      ],
    }).compile();

    service = module.get<MatchsService>(MatchsService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
