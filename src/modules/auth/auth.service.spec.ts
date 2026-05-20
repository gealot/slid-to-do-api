import { ConflictException, UnauthorizedException } from '@nestjs/common';
import * as argon2 from 'argon2';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { AuthMessages } from '@/common/errors';
import type { DrizzleService, DrizzleTx } from '@/database/drizzle.service';
import type { Account, Session, User } from '@/database/schema';
import { mapUserRowToResponse } from '@/modules/users/dto/user-response.schema';
import { toPublicId } from '@/types/branded';
import type { UsersRepository } from '../users/users.repository';
import type { AuthRepository } from './auth.repository';
import { AuthService } from './auth.service';
import type { TokenService } from './token.service';

vi.mock('argon2', () => ({
  hash: vi.fn(),
  verify: vi.fn(),
}));

const SAMPLE_USER_UUID = '01900000-0000-7000-a000-000000000001';
const SAMPLE_ACCESS_TOKEN = 'sample.access.jwt.token';
const SAMPLE_REFRESH_TOKEN = 'sample_refresh_token_43chars_base64url_value';

function userFixture(override: Partial<User> = {}): User {
  return {
    internalId: BigInt(1),
    id: toPublicId(SAMPLE_USER_UUID),
    email: 'test@example.com',
    name: null,
    displayName: null,
    username: null,
    role: 'user',
    status: 'active',
    emailVerified: false,
    createdAt: new Date('2026-05-01T00:00:00.000Z'),
    updatedAt: new Date('2026-05-01T00:00:00.000Z'),
    deletedAt: null,
    ...override,
  } as User;
}

function sessionFixture(override: Partial<Session> = {}): Session {
  return {
    internalId: BigInt(1),
    id: toPublicId('01900000-0000-7000-a000-000000000002'),
    userId: toPublicId(SAMPLE_USER_UUID),
    token: SAMPLE_REFRESH_TOKEN,
    expiresAt: new Date(Date.now() + 86_400_000),
    ipAddress: null,
    userAgent: null,
    createdAt: new Date('2026-05-01T00:00:00.000Z'),
    updatedAt: new Date('2026-05-01T00:00:00.000Z'),
    ...override,
  } as Session;
}

function accountFixture(override: Partial<Account> = {}): Account {
  return {
    internalId: BigInt(1),
    id: toPublicId('01900000-0000-7000-a000-000000000003'),
    accountId: SAMPLE_USER_UUID,
    providerId: 'credential',
    userId: toPublicId(SAMPLE_USER_UUID),
    password: '$argon2id$hashed_password',
    accessToken: null,
    refreshToken: null,
    idToken: null,
    accessTokenExpiresAt: null,
    refreshTokenExpiresAt: null,
    scope: null,
    createdAt: new Date('2026-05-01T00:00:00.000Z'),
    updatedAt: new Date('2026-05-01T00:00:00.000Z'),
    ...override,
  } as Account;
}

const mockUsersRepo = {
  findAll: vi.fn(),
  findById: vi.fn(),
  findByEmail: vi.fn(),
  findByUsername: vi.fn(),
  create: vi.fn(),
  softDelete: vi.fn(),
} satisfies Partial<UsersRepository>;

const mockAuthRepo = {
  findCredentialAccountByUserId: vi.fn(),
  createCredentialAccount: vi.fn(),
  createSession: vi.fn(),
  findSessionByToken: vi.fn(),
  deleteSessionByToken: vi.fn(),
} satisfies Partial<AuthRepository>;

const mockTokenService = {
  signAccessToken: vi.fn(),
  generateRefreshToken: vi.fn(),
  refreshTokenExpiresAt: vi.fn(),
} satisfies Partial<TokenService>;

const mockDrizzle = {
  transaction: vi.fn(),
};

describe('AuthService', () => {
  let service: AuthService;
  const ctx = { ipAddress: '127.0.0.1', userAgent: 'vitest-agent' };

  beforeEach(() => {
    vi.clearAllMocks();

    vi.mocked(argon2.hash).mockResolvedValue('$argon2id$hashed' as never);
    vi.mocked(argon2.verify).mockResolvedValue(true as never);

    mockTokenService.generateRefreshToken.mockReturnValue(SAMPLE_REFRESH_TOKEN);
    mockTokenService.signAccessToken.mockResolvedValue(SAMPLE_ACCESS_TOKEN);
    mockTokenService.refreshTokenExpiresAt.mockReturnValue(new Date(Date.now() + 86_400_000));

    mockAuthRepo.createSession.mockResolvedValue(sessionFixture());
    mockAuthRepo.createCredentialAccount.mockResolvedValue(accountFixture());
    mockAuthRepo.deleteSessionByToken.mockResolvedValue(undefined);

    mockDrizzle.transaction.mockImplementation((fn: (tx: DrizzleTx) => Promise<unknown>) =>
      fn({} as DrizzleTx),
    );

    service = new AuthService(
      mockDrizzle as unknown as DrizzleService,
      mockUsersRepo as unknown as UsersRepository,
      mockAuthRepo as unknown as AuthRepository,
      mockTokenService as unknown as TokenService,
    );
  });

  // ---------------------------------------------------------------------------
  // signup
  // ---------------------------------------------------------------------------
  describe('signup', () => {
    it('이메일 중복 시 ConflictException을 던진다', async () => {
      mockUsersRepo.findByEmail.mockResolvedValue(userFixture({ email: 'dup@example.com' }));

      await expect(
        service.signup({ email: 'dup@example.com', password: 'Password1!' }, ctx),
      ).rejects.toThrow(ConflictException);
    });

    it('이메일 중복 시 올바른 에러 메시지를 포함한다', async () => {
      mockUsersRepo.findByEmail.mockResolvedValue(userFixture());

      await expect(
        service.signup({ email: 'test@example.com', password: 'Password1!' }, ctx),
      ).rejects.toThrow(AuthMessages.EMAIL_ALREADY_EXISTS);
    });

    it('정상 회원가입 시 AuthResult를 반환한다', async () => {
      const user = userFixture({ email: 'new@example.com' });
      mockUsersRepo.findByEmail.mockResolvedValue(undefined);
      mockUsersRepo.create.mockResolvedValue(user);

      const result = await service.signup(
        { email: 'new@example.com', password: 'Password1!', name: '홍길동' },
        ctx,
      );

      expect(result.accessToken).toBe(SAMPLE_ACCESS_TOKEN);
      expect(result.refreshToken).toBe(SAMPLE_REFRESH_TOKEN);
      expect(result.user).toEqual(mapUserRowToResponse(user));
    });

    it('비밀번호를 argon2로 해시해 credential 계정에 저장한다', async () => {
      mockUsersRepo.findByEmail.mockResolvedValue(undefined);
      mockUsersRepo.create.mockResolvedValue(userFixture());

      await service.signup({ email: 'new@example.com', password: 'Password1!' }, ctx);

      expect(argon2.hash).toHaveBeenCalledWith('Password1!');
      expect(mockAuthRepo.createCredentialAccount).toHaveBeenCalledWith(
        expect.objectContaining({ passwordHash: '$argon2id$hashed' }),
        expect.anything(),
      );
    });

    it('사용자 생성과 credential 계정 생성을 트랜잭션으로 처리한다', async () => {
      mockUsersRepo.findByEmail.mockResolvedValue(undefined);
      mockUsersRepo.create.mockResolvedValue(userFixture());

      await service.signup({ email: 'new@example.com', password: 'Password1!' }, ctx);

      expect(mockDrizzle.transaction).toHaveBeenCalledOnce();
      expect(mockUsersRepo.create).toHaveBeenCalledOnce();
      expect(mockAuthRepo.createCredentialAccount).toHaveBeenCalledOnce();
    });
  });

  // ---------------------------------------------------------------------------
  // login
  // ---------------------------------------------------------------------------
  describe('login', () => {
    it('사용자가 없으면 UnauthorizedException을 던진다', async () => {
      mockUsersRepo.findByEmail.mockResolvedValue(undefined);

      await expect(
        service.login({ email: 'noone@example.com', password: 'Password1!' }, ctx),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('credential 계정이 없으면 UnauthorizedException을 던진다', async () => {
      mockUsersRepo.findByEmail.mockResolvedValue(userFixture());
      mockAuthRepo.findCredentialAccountByUserId.mockResolvedValue(undefined);

      await expect(
        service.login({ email: 'test@example.com', password: 'Password1!' }, ctx),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('password 컬럼이 null이면 UnauthorizedException을 던진다', async () => {
      mockUsersRepo.findByEmail.mockResolvedValue(userFixture());
      mockAuthRepo.findCredentialAccountByUserId.mockResolvedValue(
        accountFixture({ password: null }),
      );

      await expect(
        service.login({ email: 'test@example.com', password: 'Password1!' }, ctx),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('비밀번호가 틀리면 UnauthorizedException을 던진다', async () => {
      mockUsersRepo.findByEmail.mockResolvedValue(userFixture());
      mockAuthRepo.findCredentialAccountByUserId.mockResolvedValue(accountFixture());
      vi.mocked(argon2.verify).mockResolvedValue(false as never);

      await expect(
        service.login({ email: 'test@example.com', password: 'WrongPassword!' }, ctx),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('정상 로그인 시 AuthResult를 반환한다', async () => {
      const user = userFixture();
      mockUsersRepo.findByEmail.mockResolvedValue(user);
      mockAuthRepo.findCredentialAccountByUserId.mockResolvedValue(accountFixture());
      vi.mocked(argon2.verify).mockResolvedValue(true as never);

      const result = await service.login(
        { email: 'test@example.com', password: 'Password1!' },
        ctx,
      );

      expect(result.accessToken).toBe(SAMPLE_ACCESS_TOKEN);
      expect(result.refreshToken).toBe(SAMPLE_REFRESH_TOKEN);
      expect(result.user).toEqual(mapUserRowToResponse(user));
    });

    it('user enumeration 방지: 사용자 없음·비밀번호 불일치 에러 메시지가 동일하다', async () => {
      mockUsersRepo.findByEmail.mockResolvedValue(undefined);
      const err1 = await service
        .login({ email: 'noone@example.com', password: 'Pass1!' }, ctx)
        .catch((e: unknown) => e);

      mockUsersRepo.findByEmail.mockResolvedValue(userFixture());
      mockAuthRepo.findCredentialAccountByUserId.mockResolvedValue(accountFixture());
      vi.mocked(argon2.verify).mockResolvedValue(false as never);
      const err2 = await service
        .login({ email: 'test@example.com', password: 'Wrong!' }, ctx)
        .catch((e: unknown) => e);

      expect((err1 as Error).message).toBe(AuthMessages.INVALID_CREDENTIALS);
      expect((err2 as Error).message).toBe(AuthMessages.INVALID_CREDENTIALS);
    });
  });

  // ---------------------------------------------------------------------------
  // refresh
  // ---------------------------------------------------------------------------
  describe('refresh', () => {
    it('세션이 없으면 UnauthorizedException을 던진다', async () => {
      mockAuthRepo.findSessionByToken.mockResolvedValue(undefined);

      await expect(service.refresh('invalid-token', ctx)).rejects.toThrow(UnauthorizedException);
    });

    it('세션이 만료되면 UnauthorizedException을 던지고 세션을 삭제한다', async () => {
      mockAuthRepo.findSessionByToken.mockResolvedValue(
        sessionFixture({ expiresAt: new Date(Date.now() - 1_000) }),
      );

      await expect(service.refresh(SAMPLE_REFRESH_TOKEN, ctx)).rejects.toThrow(
        UnauthorizedException,
      );
      expect(mockAuthRepo.deleteSessionByToken).toHaveBeenCalledWith(SAMPLE_REFRESH_TOKEN);
    });

    it('세션은 유효하지만 사용자가 없으면 UnauthorizedException을 던지고 세션을 삭제한다', async () => {
      mockAuthRepo.findSessionByToken.mockResolvedValue(sessionFixture());
      mockUsersRepo.findById.mockResolvedValue(undefined);

      await expect(service.refresh(SAMPLE_REFRESH_TOKEN, ctx)).rejects.toThrow(
        UnauthorizedException,
      );
      expect(mockAuthRepo.deleteSessionByToken).toHaveBeenCalledWith(SAMPLE_REFRESH_TOKEN);
    });

    it('정상 refresh 시 새 토큰 쌍을 반환한다', async () => {
      mockAuthRepo.findSessionByToken.mockResolvedValue(sessionFixture());
      mockUsersRepo.findById.mockResolvedValue(userFixture());

      const result = await service.refresh(SAMPLE_REFRESH_TOKEN, ctx);

      expect(result.accessToken).toBe(SAMPLE_ACCESS_TOKEN);
      expect(result.refreshToken).toBe(SAMPLE_REFRESH_TOKEN);
    });

    it('기존 세션 삭제와 신규 세션 발급을 트랜잭션으로 처리한다 (rotation)', async () => {
      mockAuthRepo.findSessionByToken.mockResolvedValue(sessionFixture());
      mockUsersRepo.findById.mockResolvedValue(userFixture());

      await service.refresh(SAMPLE_REFRESH_TOKEN, ctx);

      expect(mockDrizzle.transaction).toHaveBeenCalledOnce();
      expect(mockAuthRepo.deleteSessionByToken).toHaveBeenCalledWith(
        SAMPLE_REFRESH_TOKEN,
        expect.anything(),
      );
      expect(mockAuthRepo.createSession).toHaveBeenCalledOnce();
    });
  });

  // ---------------------------------------------------------------------------
  // logout
  // ---------------------------------------------------------------------------
  describe('logout', () => {
    it('refresh token으로 세션을 삭제한다', async () => {
      await service.logout(SAMPLE_REFRESH_TOKEN);

      expect(mockAuthRepo.deleteSessionByToken).toHaveBeenCalledWith(SAMPLE_REFRESH_TOKEN);
      expect(mockAuthRepo.deleteSessionByToken).toHaveBeenCalledOnce();
    });

    it('존재하지 않는 토큰도 예외 없이 처리한다 (idempotent)', async () => {
      await expect(service.logout('nonexistent-token')).resolves.toBeUndefined();
    });
  });
});
