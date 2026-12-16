import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { MatchsService } from './matchs.service.js';
import { CreateMatchDto } from './dto/create-match.dto.js';
import { UpdateMatchDto } from './dto/update-match.dto.js';

@Controller('matches')
export class MatchsController {
  constructor(private readonly matchsService: MatchsService) {}

  @Post()
  create(@Body() dto: CreateMatchDto) {
    return this.matchsService.create(dto);
  }

  @Get()
  findAll(
    @Query('stageId', new ParseUUIDPipe({ optional: true })) stageId?: string,
    @Query('stageGroupId', new ParseUUIDPipe({ optional: true }))
    stageGroupId?: string,
  ) {
    return this.matchsService.findAll({ stageId, stageGroupId });
  }

  @Get(':id')
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.matchsService.findOne(id);
  }

  @Patch(':id')
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateMatchDto,
  ) {
    return this.matchsService.update(id, dto);
  }

  @Delete(':id')
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.matchsService.remove(id);
  }
}
