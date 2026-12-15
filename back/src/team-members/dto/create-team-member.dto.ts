import {
  IsBoolean,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
} from 'class-validator';

export class CreateTeamMemberDto {
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  displayName: string;

  @IsUUID()
  teamId: string;

  @IsUUID()
  userId: string;

  @IsOptional()
  @IsBoolean()
  isLeader?: boolean;
}
