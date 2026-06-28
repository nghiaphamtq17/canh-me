import {IsBoolean, IsOptional} from 'class-validator';

export class UpdateZaloGroupDto {
  @IsOptional()
  @IsBoolean()
  isWatching?: boolean;
}
