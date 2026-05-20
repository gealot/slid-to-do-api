// =============================================================================
// AuthController: 인증 REST API 엔드포인트
// POST /api/v1/auth/signup   — 회원가입
// POST /api/v1/auth/login    — 로그인
// POST /api/v1/auth/refresh  — 토큰 재발급 (refresh rotation)
// POST /api/v1/auth/logout   — 로그아웃 (세션 폐기)
// =============================================================================
import { Body, Controller, Headers, HttpCode, HttpStatus, Ip, Post } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { ZodResponse } from 'nestjs-zod';

import { ApiProblemResponses } from '@/common/swagger/decorators/api-problem-responses.decorator';

import { AuthService, type ClientContext } from './auth.service';
import { AuthResultDto, AuthTokensDto } from './dto/auth-response.schema';
import { LoginDto } from './dto/login.dto';
import { RefreshTokenDto } from './dto/refresh.dto';
import { SignupDto } from './dto/signup.dto';

const AUTH_V1 = '/api/v1/auth';

@ApiTags('Auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('signup')
  @ZodResponse({
    status: HttpStatus.CREATED,
    description: '회원가입 + 토큰 발급',
    type: AuthResultDto,
  })
  @ApiProblemResponses({ method: 'POST', path: `${AUTH_V1}/signup` }, 400, 409)
  @ApiOperation({ summary: '회원가입' })
  signup(
    @Body() dto: SignupDto,
    @Ip() ipAddress: string,
    @Headers('user-agent') userAgent?: string,
  ) {
    return this.authService.signup(dto, this.clientContext(ipAddress, userAgent));
  }

  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ZodResponse({ status: HttpStatus.OK, description: '로그인 + 토큰 발급', type: AuthResultDto })
  @ApiProblemResponses({ method: 'POST', path: `${AUTH_V1}/login` }, 400, 401)
  @ApiOperation({ summary: '로그인' })
  login(@Body() dto: LoginDto, @Ip() ipAddress: string, @Headers('user-agent') userAgent?: string) {
    return this.authService.login(dto, this.clientContext(ipAddress, userAgent));
  }

  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @ZodResponse({ status: HttpStatus.OK, description: '토큰 재발급', type: AuthTokensDto })
  @ApiProblemResponses({ method: 'POST', path: `${AUTH_V1}/refresh` }, 400, 401)
  @ApiOperation({ summary: '토큰 재발급 (refresh rotation)' })
  refresh(
    @Body() dto: RefreshTokenDto,
    @Ip() ipAddress: string,
    @Headers('user-agent') userAgent?: string,
  ) {
    return this.authService.refresh(dto.refreshToken, this.clientContext(ipAddress, userAgent));
  }

  @Post('logout')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiResponse({ status: 204, description: '로그아웃 완료 (본문 없음)' })
  @ApiProblemResponses({ method: 'POST', path: `${AUTH_V1}/logout` }, 400)
  @ApiOperation({ summary: '로그아웃' })
  logout(@Body() dto: RefreshTokenDto) {
    return this.authService.logout(dto.refreshToken);
  }

  private clientContext(ipAddress: string, userAgent?: string): ClientContext {
    return { ipAddress: ipAddress || null, userAgent: userAgent ?? null };
  }
}
