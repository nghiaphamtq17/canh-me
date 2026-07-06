import {IsOptional, IsString} from 'class-validator';

export class ClearZaloGroupsDto {
  @IsOptional()
  @IsString()
  zaloAccountId?: string;
}
