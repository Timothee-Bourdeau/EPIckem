import { IsUUID } from 'class-validator';

export class CreateStageEntryDto {
  @IsUUID()
  stageGroupId: string;

  @IsUUID()
  teamId: string;
}
