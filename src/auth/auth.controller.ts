import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Post,
  UseGuards,
} from '@nestjs/common';
import { AuthService } from './auth.service';
import { AuthSignInDto, AuthSignUpDto } from './dto';
import { Tokens } from './types';
import * as jwt from 'jsonwebtoken';
import { Public } from './decorators/public.decorator';
import { RtGuard } from './guards';
import { getCurrentUserId } from './decorators/get-current-user-id.decorator';
import { getCurrentUser } from './decorators/get-current-user.decorator';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Public()
  @Post('sign-in')
  @HttpCode(HttpStatus.OK)
  signIn(@Body() dto: AuthSignInDto): Promise<Tokens> {
    return this.authService.signin(dto);
  }

  @Public()
  @Post('sign-up')
  @HttpCode(HttpStatus.CREATED)
  signUp(@Body() dto: AuthSignUpDto): Promise<Tokens> {
    return this.authService.signup(dto);
  }

  @Public()
  @Post('logout')
  @HttpCode(HttpStatus.OK)
  logout(@Body('refreshToken') refreshToken: string) {
    if (!refreshToken) {
      throw new Error('Refresh token is required');
    }

    let decodedToken: any;
    try {
      decodedToken = jwt.decode(refreshToken);
    } catch (error) {
      console.log(error);
      throw new Error('Invalid Refresh Token');
    }

    if (!decodedToken || !decodedToken.sub) {
      throw new Error('Invalid Refresh Token');
    }

    const userId = decodedToken.sub;
    return this.authService.logout(userId, refreshToken);
  }

  @Public()
  @UseGuards(RtGuard)
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  refreshTokens(
    @getCurrentUserId() userId: number,
    @getCurrentUser('refreshToken') refreshToken: string,
  ) {
    return this.authService.refreshTokens(userId, refreshToken);
  }
}
