import { IsEnum, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import { StageMode } from '../../../generated/prisma/index.js';

export class UpdateStageDto {
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  name?: string;

  @IsOptional()
  @IsEnum(StageMode)
  mode?: StageMode;
}
