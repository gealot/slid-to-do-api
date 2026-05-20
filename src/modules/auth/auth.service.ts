// =============================================================================
// AuthService: 인증 비즈니스 로직
// - access token: jose JWT (stateless)
// - refresh token: 난수 + sessions 테이블 저장 (stateful, rotation)
// =============================================================================
import { ConflictException, Injectable, UnauthorizedException } from '@nestjs/common';
import { hash, verify } from 'argon2';

import { AuthMessages } from '@/common/errors';
import { nowDate } from '@/common/utils';
import { DrizzleService, type DrizzleTx } from '@/database/drizzle.service';
import type { UserRole } from '@/database/schema';
import { mapUserRowToResponse } from '@/modules/users/dto/user-response.schema';
import { UsersRepository } from '@/modules/users/users.repository';
import type { PublicId } from '@/types/branded';

import { AuthRepository } from './auth.repository';
import type { AuthResult, AuthTokens } from './dto/auth-response.schema';
import type { LoginDto } from './dto/login.dto';
import type { SignupDto } from './dto/signup.dto';
import { TokenService } from './token.service';

/** 세션 메타데이터 (감사·보안용) */
export interface ClientContext {
  ipAddress?: string | null;
  userAgent?: string | null;
}

@Injectable()
export class AuthService {
  constructor(
    private readonly drizzle: DrizzleService,
    private readonly usersRepo: UsersRepository,
    private readonly authRepo: AuthRepository,
    private readonly tokenService: TokenService,
  ) {}

  /** 회원가입 — 사용자 + credential 계정을 원자적으로 생성하고 세션을 발급한다. */
  async signup(dto: SignupDto, ctx: ClientContext): Promise<AuthResult> {
    const existing = await this.usersRepo.findByEmail(dto.email);
    if (existing) {
      throw new ConflictException(AuthMessages.EMAIL_ALREADY_EXISTS);
    }

    const passwordHash = await hash(dto.password);

    const user = await this.drizzle.transaction(async (tx) => {
      const created = await this.usersRepo.create({ email: dto.email, name: dto.name }, tx);
      await this.authRepo.createCredentialAccount({ userId: created.id, passwordHash }, tx);
      return created;
    });

    const tokens = await this.issueSession(user.id, user.role, ctx);
    return { ...tokens, user: mapUserRowToResponse(user) };
  }

  /** 로그인 — credential 검증 후 세션을 발급한다. */
  async login(dto: LoginDto, ctx: ClientContext): Promise<AuthResult> {
    const user = await this.usersRepo.findByEmail(dto.email);
    // 사용자 부재·OAuth 전용 계정·비밀번호 불일치를 동일 메시지로 통일 (user enumeration 방지)
    if (!user) {
      throw new UnauthorizedException(AuthMessages.INVALID_CREDENTIALS);
    }

    const account = await this.authRepo.findCredentialAccountByUserId(user.id);
    if (!account?.password) {
      throw new UnauthorizedException(AuthMessages.INVALID_CREDENTIALS);
    }

    const valid = await verify(account.password, dto.password);
    if (!valid) {
      throw new UnauthorizedException(AuthMessages.INVALID_CREDENTIALS);
    }

    const tokens = await this.issueSession(user.id, user.role, ctx);
    return { ...tokens, user: mapUserRowToResponse(user) };
  }

  /** 토큰 재발급 — refresh token을 회전(rotation)하고 새 토큰 쌍을 발급한다. */
  async refresh(refreshToken: string, ctx: ClientContext): Promise<AuthTokens> {
    const session = await this.authRepo.findSessionByToken(refreshToken);
    if (!session) {
      throw new UnauthorizedException(AuthMessages.INVALID_REFRESH_TOKEN);
    }

    if (session.expiresAt.getTime() <= nowDate().getTime()) {
      await this.authRepo.deleteSessionByToken(refreshToken);
      throw new UnauthorizedException(AuthMessages.INVALID_REFRESH_TOKEN);
    }

    const user = await this.usersRepo.findById(session.userId);
    if (!user) {
      await this.authRepo.deleteSessionByToken(refreshToken);
      throw new UnauthorizedException(AuthMessages.INVALID_REFRESH_TOKEN);
    }

    // rotation: 기존 refresh token 폐기 + 새 세션 발급을 원자적으로 처리
    return this.drizzle.transaction(async (tx) => {
      await this.authRepo.deleteSessionByToken(refreshToken, tx);
      return this.issueSession(user.id, user.role, ctx, tx);
    });
  }

  /** 로그아웃 — 해당 refresh token 세션을 폐기한다 (idempotent). */
  async logout(refreshToken: string): Promise<void> {
    await this.authRepo.deleteSessionByToken(refreshToken);
  }

  /** 세션 생성 + access token 서명 → 토큰 쌍 반환 */
  private async issueSession(
    userId: PublicId,
    role: UserRole,
    ctx: ClientContext,
    tx?: DrizzleTx,
  ): Promise<AuthTokens> {
    const refreshToken = this.tokenService.generateRefreshToken();
    const expiresAt = this.tokenService.refreshTokenExpiresAt();

    await this.authRepo.createSession(
      {
        userId,
        token: refreshToken,
        expiresAt,
        ipAddress: ctx.ipAddress,
        userAgent: ctx.userAgent,
      },
      tx,
    );

    const accessToken = await this.tokenService.signAccessToken({ sub: userId, role });
    return { accessToken, refreshToken };
  }
}
