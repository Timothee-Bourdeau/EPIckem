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
import { StageService } from './stage.service.js';
import { CreateStageDto } from './dto/create-stage.dto.js';
import { UpdateStageDto } from './dto/update-stage.dto.js';

@Controller('stages')
export class StageController {
  constructor(private readonly stageService: StageService) {}

  @Post()
  create(@Body() dto: CreateStageDto) {
    return this.stageService.create(dto);
  }

  @Get()
  findAll(@Query('tournamentId') tournamentId?: string) {
    return this.stageService.findAll(tournamentId);
  }

  @Get(':id')
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.stageService.findOne(id);
  }

  @Patch(':id')
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateStageDto,
  ) {
    return this.stageService.update(id, dto);
  }

  @Delete(':id')
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.stageService.remove(id);
  }
}
