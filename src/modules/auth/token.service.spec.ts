import type { ConfigService } from '@nestjs/config';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { AuthConfig } from '@/config/auth.config';

import { TokenService } from './token.service';

// SignJWT는 new 로 호출되므로 class 로 mock 해야 한다.
// vi.fn().mockImplementation(() => ({...})) 의 arrow function 은
// Biome 포매터가 되돌리고, Vitest v4 는 constructor 로 사용 불가 에러를 낸다.
vi.mock('jose', () => {
  class SignJWT {
    setProtectedHeader() {
      return this;
    }
    setSubject() {
      return this;
    }
    setIssuedAt() {
      return this;
    }
    setExpirationTime() {
      return this;
    }
    sign() {
      return Promise.resolve('mock.jwt.access.token');
    }
  }

  return {
    SignJWT,
    importPKCS8: vi.fn().mockResolvedValue({ type: 'mock-ed25519-key' }),
  };
});

const MOCK_AUTH_CONFIG: AuthConfig = {
  accessTokenPrivateKeyPem: '-----BEGIN PRIVATE KEY-----\nMOCK\n-----END PRIVATE KEY-----',
  accessTokenPublicKeyPem: '-----BEGIN PUBLIC KEY-----\nMOCK\n-----END PUBLIC KEY-----',
  accessTokenTtl: '15m',
  refreshTokenTtlSec: 1_209_600,
};

const mockConfigService = {
  getOrThrow: vi.fn().mockReturnValue(MOCK_AUTH_CONFIG),
} satisfies Partial<ConfigService>;

describe('TokenService', () => {
  let service: TokenService;

  beforeEach(() => {
    vi.clearAllMocks();
    mockConfigService.getOrThrow.mockReturnValue(MOCK_AUTH_CONFIG);
    service = new TokenService(mockConfigService as unknown as ConfigService);
  });

  // ---------------------------------------------------------------------------
  // generateRefreshToken
  // ---------------------------------------------------------------------------
  describe('generateRefreshToken', () => {
    it('URL-safe base64 문자열을 반환한다', () => {
      const token = service.generateRefreshToken();
      expect(token).toMatch(/^[A-Za-z0-9_-]+$/);
    });

    it('32바이트 → 43자 base64url 길이를 반환한다', () => {
      const token = service.generateRefreshToken();
      expect(token).toHaveLength(43);
    });

    it('호출마다 서로 다른 토큰을 생성한다 (충분한 엔트로피)', () => {
      const tokens = Array.from({ length: 10 }, () => service.generateRefreshToken());
      const unique = new Set(tokens);
      expect(unique.size).toBe(10);
    });
  });

  // ---------------------------------------------------------------------------
  // refreshTokenExpiresAt
  // ---------------------------------------------------------------------------
  describe('refreshTokenExpiresAt', () => {
    it('현재 시각보다 미래인 Date를 반환한다', () => {
      const before = Date.now();
      const expiresAt = service.refreshTokenExpiresAt();
      expect(expiresAt.getTime()).toBeGreaterThan(before);
    });

    it('refreshTokenTtlSec 설정값 기준으로 만료 시각을 계산한다', () => {
      const before = Date.now();
      const expiresAt = service.refreshTokenExpiresAt();
      const diff = expiresAt.getTime() - before;
      const expectedMs = MOCK_AUTH_CONFIG.refreshTokenTtlSec * 1000;
      // 테스트 실행 지연 1초 허용
      expect(diff).toBeGreaterThanOrEqual(expectedMs - 1_000);
      expect(diff).toBeLessThanOrEqual(expectedMs + 1_000);
    });

    it('Date 인스턴스를 반환한다', () => {
      expect(service.refreshTokenExpiresAt()).toBeInstanceOf(Date);
    });
  });

  // ---------------------------------------------------------------------------
  // signAccessToken
  // ---------------------------------------------------------------------------
  describe('signAccessToken', () => {
    it('JWT 문자열을 반환한다', async () => {
      const token = await service.signAccessToken({ sub: 'user-uuid-123', role: 'user' });
      expect(token).toBe('mock.jwt.access.token');
    });

    it('user role로 토큰을 생성한다', async () => {
      const token = await service.signAccessToken({ sub: 'user-uuid-123', role: 'user' });
      expect(token).toBeTruthy();
    });

    it('admin role로도 토큰을 생성한다', async () => {
      const token = await service.signAccessToken({ sub: 'user-uuid-456', role: 'admin' });
      expect(token).toBeTruthy();
    });

    it('서로 다른 sub로 각각 토큰을 반환한다', async () => {
      const t1 = await service.signAccessToken({ sub: 'user-1', role: 'user' });
      const t2 = await service.signAccessToken({ sub: 'user-2', role: 'admin' });
      expect(t1).toBe('mock.jwt.access.token');
      expect(t2).toBe('mock.jwt.access.token');
    });
  });
});
