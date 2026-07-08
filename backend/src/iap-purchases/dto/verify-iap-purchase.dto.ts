import {IsIn, IsObject, IsOptional, IsString} from 'class-validator';

export class VerifyIapPurchaseDto {
  @IsString()
  planId!: string;

  @IsString()
  productId!: string;

  @IsIn(['ios', 'android'])
  platform!: 'ios' | 'android';

  @IsString()
  transactionId!: string;

  @IsOptional()
  @IsString()
  purchaseToken?: string;

  @IsOptional()
  @IsObject()
  rawPurchase?: Record<string, unknown>;
}
