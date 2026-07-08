import {IsMongoId, IsOptional, IsPhoneNumber, IsString} from 'class-validator';

export class CreateMiniAppPaymentReceiptDto {
  @IsPhoneNumber('VN')
  phone!: string;

  @IsMongoId()
  planId!: string;

  @IsString()
  receiptImageDataUrl!: string;

  @IsOptional()
  @IsString()
  note?: string;
}
