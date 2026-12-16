import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseEnumPipe,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { TournamentStatus } from '../../generated/prisma/index.js';
import { JwtAuthGuard } from '../auth/jwtauthguard.js';
import { CreateTournamentDto } from './dto/create-tournament.dto.js';
import { UpdateTournamentDto } from './dto/update-tournament.dto.js';
import { TournamentsService } from './tournaments.service.js';

@Controller('tournaments')
export class TournamentsController {
  constructor(private readonly tournaments: TournamentsService) {}

  @Get()
  findAll(
    @Query('status', new ParseEnumPipe(TournamentStatus, { optional: true }))
    status?: TournamentStatus,
  ) {
    return this.tournaments.findAll(status);
  }

  @Get('games')
  findGames() {
    return this.tournaments.findGames();
  }

  @Get(':id')
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.tournaments.findOne(id);
  }

  @Post(':id/start')
  @UseGuards(JwtAuthGuard)
  start(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: Request & { user: { userId: string } },
  ) {
    return this.tournaments.start(id, req.user.userId);
  }

  @Post()
  @UseGuards(JwtAuthGuard)
  create(
    @Body() dto: CreateTournamentDto,
    @Req() req: Request & { user: { userId: string } },
  ) {
    return this.tournaments.create(dto, req.user.userId);
  }

  @Patch(':id')
  @UseGuards(JwtAuthGuard)
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateTournamentDto,
    @Req() req: Request & { user: { userId: string } },
  ) {
    return this.tournaments.update(id, dto, req.user.userId);
  }

  @Delete(':id')
  @UseGuards(JwtAuthGuard)
  remove(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: Request & { user: { userId: string } },
  ) {
    return this.tournaments.remove(id, req.user.userId);
  }
}
