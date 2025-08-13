// import { Transform } from 'class-transformer';
import {
  IsEmail,
  IsNotEmpty,
  IsString,
  IsStrongPassword,
  Length,
  Matches,
} from 'class-validator';

export class AuthSignUpDto {
  @IsString()
  @IsNotEmpty()
  @Length(4, 20)
  @Matches(/^[a-z0-9_]*$/, {
    message:
      'username can only contain lowercase characters, digits, and underscores.',
  })
  // @Transform(({ value }) => value.trim())
  username: string;

  @IsEmail({}, { message: 'Invalid email format' })
  @IsNotEmpty()
  @IsString()
  // @Transform(({ value }) => value.trim())
  email: string;

  @IsNotEmpty()
  @IsString()
  @Length(8, 24)
  @IsStrongPassword()
  // @Transform(({ value }) => value.trim())
  password: string;
}
