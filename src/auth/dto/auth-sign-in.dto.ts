// import { Transform } from 'class-transformer';
import { IsEmail, IsNotEmpty, IsString, Length } from 'class-validator';

export class AuthSignInDto {
  @IsNotEmpty()
  @IsString()
  @Length(4, 20)
  // @Transform(({ value }) => xss(value.trim()))
  username: string;

  @IsEmail({}, { message: 'Invalid email format' })
  @IsNotEmpty()
  @IsString()
  // @Transform(({ value }) => value.trim())
  email: string;

  @IsString()
  @IsNotEmpty()
  @Length(8, 24)
  // @Transform(({ value }) => value.trim())
  password: string;
}
