// =============================================================================
// AuthRepository: 인증 데이터 접근 계층 (accounts · sessions 테이블)
// 쿼리 로직만 포함. 비즈니스 로직은 AuthService.
// =============================================================================
import { Inject, Injectable } from '@nestjs/common';
import { and, eq } from 'drizzle-orm';

import { DB } from '@/database/database.token';
import type { DrizzleDB, DrizzleTx } from '@/database/drizzle.service';
import { type Account, accounts, type Session, sessions } from '@/database/schema';
import type { PublicId } from '@/types/branded';

/** 이메일/비밀번호 인증 provider 식별자 (better-auth 규약) */
export const CREDENTIAL_PROVIDER = 'credential';

type Executor = DrizzleDB | DrizzleTx;

export interface CreateCredentialAccountInput {
  userId: PublicId;
  passwordHash: string;
}

export interface CreateSessionInput {
  userId: PublicId;
  token: string;
  expiresAt: Date;
  ipAddress?: string | null;
  userAgent?: string | null;
}

@Injectable()
export class AuthRepository {
  constructor(@Inject(DB) private readonly db: DrizzleDB) {}

  /** 사용자의 credential(이메일/비밀번호) 계정 조회 */
  async findCredentialAccountByUserId(userId: PublicId): Promise<Account | undefined> {
    const [account] = await this.db
      .select()
      .from(accounts)
      .where(and(eq(accounts.userId, userId), eq(accounts.providerId, CREDENTIAL_PROVIDER)))
      .limit(1);
    return account;
  }

  /** credential 계정 생성 (해시된 비밀번호 저장) */
  async createCredentialAccount(
    input: CreateCredentialAccountInput,
    tx?: DrizzleTx,
  ): Promise<Account> {
    const executor: Executor = tx ?? this.db;
    const [account] = await executor
      .insert(accounts)
      .values({
        // credential provider는 accountId를 userId로 사용 (better-auth 규약)
        accountId: input.userId,
        providerId: CREDENTIAL_PROVIDER,
        userId: input.userId,
        password: input.passwordHash,
      })
      .returning();
    return account;
  }

  /** 세션(refresh token) 생성 */
  async createSession(input: CreateSessionInput, tx?: DrizzleTx): Promise<Session> {
    const executor: Executor = tx ?? this.db;
    const [session] = await executor
      .insert(sessions)
      .values({
        userId: input.userId,
        token: input.token,
        expiresAt: input.expiresAt,
        ipAddress: input.ipAddress ?? null,
        userAgent: input.userAgent ?? null,
      })
      .returning();
    return session;
  }

  /** refresh token으로 세션 조회 */
  async findSessionByToken(token: string): Promise<Session | undefined> {
    const [session] = await this.db
      .select()
      .from(sessions)
      .where(eq(sessions.token, token))
      .limit(1);
    return session;
  }

  /** refresh token으로 세션 삭제 (로그아웃·만료 정리). 물리 삭제는 better-auth 도메인. */
  async deleteSessionByToken(token: string, tx?: DrizzleTx): Promise<void> {
    const executor: Executor = tx ?? this.db;
    await executor.delete(sessions).where(eq(sessions.token, token));
  }
}
