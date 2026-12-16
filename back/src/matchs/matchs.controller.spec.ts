import { Test, TestingModule } from '@nestjs/testing';
import { MatchsController } from './matchs.controller.js';
import { MatchsService } from './matchs.service.js';

describe('MatchsController', () => {
  let controller: MatchsController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [MatchsController],
      providers: [
        {
          provide: MatchsService,
          useValue: {
            create: vi.fn(),
            findAll: vi.fn(),
            findOne: vi.fn(),
            update: vi.fn(),
            remove: vi.fn(),
          },
        },
      ],
    }).compile();

    controller = module.get<MatchsController>(MatchsController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
