import {
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { AuthSignInDto, AuthSignUpDto } from './dto';
import { Tokens } from './types';
import * as argon from 'argon2';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from 'src/prisma/prisma.service';
import { JwtService } from '@nestjs/jwt';
import { PrismaClientKnownRequestError } from '@prisma/client/runtime/library';
// import * as path from 'path';
// import * as fs from 'fs';

@Injectable()
export class AuthService {
  constructor(
    private configService: ConfigService,
    private prismaService: PrismaService,
    private jwtService: JwtService,
  ) {}

  decodeToken(token: string): any {
    return this.jwtService.decode(token);
  }
  async signup(dto: AuthSignUpDto): Promise<Tokens> {
    const password = await this.generateArgonHash(dto.password);

    try {
      const newUser = await this.prismaService.user.create({
        data: {
          username: dto.username,
          email: dto.email,
          password,
        },
      });

      const tokens: Tokens = await this.generateTokens(
        newUser.id,
        newUser.username,
      );

      await this.saveTokensToDb(newUser.id, tokens);

      return tokens;
    } catch (error) {
      if (error instanceof PrismaClientKnownRequestError) {
        if (error.code === 'P2002') {
          throw new ForbiddenException('Duplicate Username');
        }
      }
      throw error;
    }
  }

  async signin(dto: AuthSignInDto): Promise<Tokens> {
    const user = await this.prismaService.user.findUnique({
      where: {
        username: dto.username,
      },
    });

    if (!user) {
      throw new UnauthorizedException('Username or password incorrect');
    }

    const passwordMatches = await argon.verify(user.password, dto.password);
    if (!passwordMatches) {
      throw new UnauthorizedException('Username or password incorrect');
    }

    const tokens: Tokens = await this.generateTokens(user.id, user.username);

    await this.saveTokensToDb(user.id, tokens);

    // const authFilePath = path.join('/app/auth_data', `session_${user.id}.txt`);
    // fs.writeFileSync(
    //   authFilePath,
    //   `User: ${user.username} logged in at ${new Date().toISOString()}`,
    // );

    return tokens;
  }

  async logout(userId: number, refreshToken: string) {
    const storedRefreshToken = await this.prismaService.refreshToken.findFirst({
      where: { userId, token: refreshToken, revoked: false },
    });
    console.log(refreshToken);

    if (!storedRefreshToken) {
      throw new ForbiddenException('Invalid Refresh Token');
    }

    await this.prismaService.accessToken.updateMany({
      where: { userId },
      data: { revoked: true },
    });

    await this.prismaService.refreshToken.updateMany({
      where: { userId, token: storedRefreshToken.token },
      data: { revoked: true },
    });

    // const authFilePath = path.join('/app/auth_data', `session_${userId}.txt`);
    // if (fs.existsSync(authFilePath)) {
    //   fs.unlinkSync(authFilePath);
    // }

    return { message: 'Logged out successfully from this session' };
  }

  async refreshTokens(userId: number, refreshToken: string): Promise<Tokens> {
    const storedRefreshToken = await this.prismaService.refreshToken.findFirst({
      where: { userId, token: refreshToken, revoked: false },
    });

    if (!storedRefreshToken) {
      throw new UnauthorizedException('Invalid or revoked refresh token');
    }

    const decoded = this.jwtService.decode<{ exp: number }>(refreshToken);

    if (!decoded || !decoded.exp) {
      throw new UnauthorizedException('Invalid refresh token format');
    }

    const currentTime = Math.floor(Date.now() / 1000);
    if (decoded.exp < currentTime) {
      throw new UnauthorizedException('Refresh token has expired');
    }

    const user = await this.prismaService.user.findUnique({
      where: { id: userId },
    });

    if (!user) {
      throw new UnauthorizedException('User not found');
    }

    if (storedRefreshToken.revoked) {
      throw new UnauthorizedException('Refresh token already revoked');
    }

    await this.prismaService.refreshToken.update({
      where: { id: storedRefreshToken.id },
      data: { revoked: true },
    });

    const tokens = await this.generateTokens(user.id, user.username);

    await this.saveTokensToDb(userId, tokens);

    return tokens;
  }

  async validateAccessToken(
    userId: number,
    accessToken: string,
  ): Promise<boolean> {
    const storedToken = await this.prismaService.accessToken.findFirst({
      where: { userId, token: accessToken, revoked: false },
    });

    return !!storedToken;
  }

  async generateArgonHash(data: string): Promise<string> {
    return await argon.hash(data);
  }

  async saveTokensToDb(userId: number, tokens: Tokens) {
    await Promise.all([
      this.prismaService.accessToken.create({
        data: {
          token: tokens.access_token,
          userId,
        },
      }),
      this.prismaService.refreshToken.create({
        data: {
          token: tokens.refresh_token,
          userId,
        },
      }),
    ]);
  }

  async generateTokens(userId: number, username: string): Promise<Tokens> {
    const [accessToken, refreshToken] = await Promise.all([
      this.jwtService.signAsync(
        { sub: userId, username },
        {
          secret: this.configService.get('JWT_ACCESS_TOKEN_SECRET_KEY'),
          expiresIn: Number(this.configService.get('ACCESS_TOKEN_LIFE_TIME')),
        },
      ),
      this.jwtService.signAsync(
        { sub: userId, username },
        {
          secret: this.configService.get('JWT_REFRESH_TOKEN_SECRET_KEY'),
          expiresIn: Number(this.configService.get('REFRESH_TOKEN_LIFE_TIME')),
        },
      ),
    ]);

    return { access_token: accessToken, refresh_token: refreshToken };
  }
}
