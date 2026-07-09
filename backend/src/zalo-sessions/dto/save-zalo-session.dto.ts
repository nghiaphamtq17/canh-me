import {
  IsArray,
  IsObject,
  IsOptional,
  IsString,
  ValidateNested,
} from 'class-validator';
import {Type} from 'class-transformer';

class ZaloCredentialsDto {
  @IsArray()
  cookie!: unknown[];

  @IsString()
  imei!: string;

  @IsOptional()
  @IsString()
  language?: string;

  @IsString()
  userAgent!: string;
}

export class SaveZaloSessionDto {
  @IsOptional()
  @IsString()
  zaloAccountId?: string;

  @IsOptional()
  @IsString()
  zaloAccountName?: string;

  @IsOptional()
  @IsString()
  zaloAccountAvatar?: string;

  @IsObject()
  @ValidateNested()
  @Type(() => ZaloCredentialsDto)
  credentials!: ZaloCredentialsDto;
}
