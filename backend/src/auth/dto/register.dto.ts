import {IsNotEmpty, IsPhoneNumber, IsString, MinLength} from 'class-validator';

export class RegisterDto {
  @IsPhoneNumber('VN')
  phone!: string;

  @IsString()
  @IsNotEmpty()
  fullName!: string;

  @IsString()
  @MinLength(6)
  password!: string;
}
