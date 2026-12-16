import {
  IsDateString,
  IsEnum,
  IsInt,
  IsOptional,
  IsUUID,
  Min,
} from 'class-validator';
import { BestOfMode } from '../../../generated/prisma/index.js';

export class CreateMatchDto {
  @IsUUID()
  stageId: string;

  @IsOptional()
  @IsUUID()
  stageGroupId?: string;

  @IsOptional()
  @IsUUID()
  team1Id?: string;

  @IsOptional()
  @IsUUID()
  team2Id?: string;

  @IsEnum(BestOfMode)
  @IsOptional()
  bestOf?: BestOfMode;

  @IsDateString()
  @IsOptional()
  startsAt?: string;

  @IsInt()
  @Min(1)
  roundNumber: number;

  @IsInt()
  @Min(0)
  position: number;
}
