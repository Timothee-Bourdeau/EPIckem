import {
  IsBoolean,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
  ValidateIf,
} from 'class-validator';

export class CreateTeamMemberDto {
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  displayName: string;

  @IsUUID()
  teamId: string;

  @ValidateIf((dto) => !dto.username)
  @IsUUID()
  @IsOptional()
  userId?: string;

  @ValidateIf((dto) => !dto.userId)
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  @IsOptional()
  username?: string;

  @IsOptional()
  @IsBoolean()
  isLeader?: boolean;
}
