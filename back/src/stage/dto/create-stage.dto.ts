import {
  IsEnum,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
} from 'class-validator';
import { StageMode } from '../../../generated/prisma/index.js';

export class CreateStageDto {
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  name: string;

  @IsUUID()
  tournamentId: string;

  @IsOptional()
  @IsEnum(StageMode)
  mode?: StageMode;
}
