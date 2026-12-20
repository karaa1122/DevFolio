import { IsString, MaxLength } from 'class-validator';

export class StartBuildDto {
  @IsString()
  @MaxLength(200)
  username: string;
}
