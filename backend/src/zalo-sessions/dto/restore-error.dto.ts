import {IsOptional, IsString} from 'class-validator';

export class RestoreErrorDto {
  @IsOptional()
  @IsString()
  error?: string;
}
