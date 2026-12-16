import {
  IsDateString,
  IsEnum,
  IsInt,
  IsOptional,
  IsUUID,
  Min,
} from 'class-validator';
import {
  BestOfMode,
  MatchStatus,
} from '../../../generated/prisma/index.js';
import { PartialType } from '@nestjs/mapped-types';
import { CreateMatchDto } from './create-match.dto.js';

export class UpdateMatchDto extends PartialType(CreateMatchDto) {
  @IsOptional()
  @IsUUID()
  stageGroupId?: string;

  @IsOptional()
  @IsUUID()
  team1Id?: string;

  @IsOptional()
  @IsUUID()
  team2Id?: string;

  @IsOptional()
  @IsUUID()
  winnerTeamId?: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  scoreTeam1?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  scoreTeam2?: number;

  @IsOptional()
  @IsEnum(BestOfMode)
  bestOf?: BestOfMode;

  @IsOptional()
  @IsEnum(MatchStatus)
  status?: MatchStatus;

  @IsOptional()
  @IsDateString()
  startsAt?: string;
}
