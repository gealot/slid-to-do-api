// =============================================================================
// TokenService: JWT(access) 발급 + refresh 토큰 생성
// access token  — jose EdDSA(Ed25519) 서명 JWT (stateless 검증용)
// refresh token — 고엔트로피 난수 (sessions 테이블에 저장, stateful)
// =============================================================================
import { randomBytes } from 'node:crypto';

import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SignJWT, importPKCS8 } from 'jose';

import { nowDate } from '@/common/utils';
import type { AuthConfig } from '@/config/auth.config';
import type { UserRole } from '@/database/schema';

/** access token 페이로드 (sub = 사용자 PublicId) */
export interface AccessTokenClaims {
  sub: string;
  role: UserRole;
}

@Injectable()
export class TokenService {
  private readonly config: AuthConfig;
  // importPKCS8는 async → constructor에서 Promise로 캐싱해 최초 1회만 파싱한다.
  // 잘못된 PEM이면 signAccessToken 첫 호출 시 reject → 앱 기동 직후 빠르게 감지됨.
  private readonly privateKeyReady: ReturnType<typeof importPKCS8>;

  constructor(configService: ConfigService) {
    this.config = configService.getOrThrow<AuthConfig>('auth');
    this.privateKeyReady = importPKCS8(this.config.accessTokenPrivateKeyPem, 'EdDSA');
  }

  /** access token(EdDSA JWT) 서명 */
  async signAccessToken(claims: AccessTokenClaims): Promise<string> {
    const privateKey = await this.privateKeyReady;
    return new SignJWT({ role: claims.role })
      .setProtectedHeader({ alg: 'EdDSA' })
      .setSubject(claims.sub)
      .setIssuedAt()
      .setExpirationTime(this.config.accessTokenTtl)
      .sign(privateKey);
  }

  /** refresh token 난수 생성 (URL-safe base64) */
  generateRefreshToken(): string {
    return randomBytes(32).toString('base64url');
  }

  /** refresh token 만료 시각 (sessions.expires_at) */
  refreshTokenExpiresAt(): Date {
    return new Date(nowDate().getTime() + this.config.refreshTokenTtlSec * 1000);
  }
}
