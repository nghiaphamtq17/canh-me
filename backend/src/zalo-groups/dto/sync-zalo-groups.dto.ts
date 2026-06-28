import {
  IsArray,
  IsBoolean,
  IsNumber,
  IsOptional,
  IsString,
  ValidateNested,
} from 'class-validator';
import {Type} from 'class-transformer';

export class SyncZaloGroupItemDto {
  @IsString()
  id!: string;

  @IsString()
  title!: string;

  @IsOptional()
  @IsString()
  avatarUrl?: string;

  @IsOptional()
  @IsNumber()
  memberCount?: number;

  @IsOptional()
  @IsBoolean()
  isWatching?: boolean;
}

export class SyncZaloGroupsDto {
  @IsArray()
  @ValidateNested({each: true})
  @Type(() => SyncZaloGroupItemDto)
  groups!: SyncZaloGroupItemDto[];
}
