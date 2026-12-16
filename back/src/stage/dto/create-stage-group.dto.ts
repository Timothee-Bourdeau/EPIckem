import { IsString, IsUUID, MaxLength, MinLength } from 'class-validator';

export class CreateStageGroupDto {
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  name: string;

  @IsUUID()
  stageId: string;
}
