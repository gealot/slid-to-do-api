import { index, pgTable, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core';

import type { PublicId } from '@/types/branded';
import { baseTimestamps, dualIds, TIMESTAMP_OPTIONS } from './helpers';
import { users } from './users.schema';

/**
 * Accounts 테이블 스키마 (Better-Auth `account` 모델)
 *
 * 인증 자격증명 SSOT. `users` 테이블과 분리해 다음을 보장한다:
 * - 한 사용자가 여러 인증 수단(이메일/비밀번호 + GitHub OAuth 등)을 동시 보유
 * - `users` 테이블에 OAuth 전용 사용자의 `password`가 NULL로 남는 설계 위반 방지
 *
 * Better-Auth가 lifecycle SSOT다. Drizzle 스키마는 타입 추론·마이그레이션 생성용이며,
 * 컬럼 이름/타입은 Better-Auth 어댑터 매핑과 일치해야 한다(변경 금지).
 */
export const accounts = pgTable(
  'accounts',
  {
    // ── ID 전략 (Dual ID Pattern) ──────────────────────────────────────────
    // Better-Auth는 `id`(UUID)만 참조한다. `internal_id`는 DB가 자동 생성.
    ...dualIds(),

    // ── Provider 식별 ─────────────────────────────────────────────────────
    /**
     * Provider 내 계정 식별자
     * - credential(이메일/비밀번호): users.id
     * - OAuth: provider가 발급한 사용자 ID
     */
    accountId: text('account_id').notNull(),
    /**
     * 인증 제공자 식별자
     * - 'credential' — 이메일/비밀번호
     * - 'github' | 'google' 등 — OAuth
     */
    providerId: text('provider_id').notNull(),

    /**
     * 소유 사용자 (users.id 참조)
     * - Better-Auth는 사용자를 외부 노출용 UUID(`id`)로 참조한다.
     * - `internal_id`(BIGINT)는 세션·쿠키에 노출되면 안 되므로 FK 대상에서 제외.
     */
    userId: uuid('user_id')
      .$type<PublicId>()
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),

    // ── OAuth 토큰 (credential 인증 시 NULL) ──────────────────────────────
    accessToken: text('access_token'),
    refreshToken: text('refresh_token'),
    idToken: text('id_token'),
    accessTokenExpiresAt: timestamp('access_token_expires_at', TIMESTAMP_OPTIONS),
    refreshTokenExpiresAt: timestamp('refresh_token_expires_at', TIMESTAMP_OPTIONS),
    scope: text('scope'),

    /**
     * 해시된 비밀번호 (credential 인증 시만 non-null)
     * - Better-Auth가 scrypt 등으로 해싱해 저장한다.
     * - OAuth 전용 계정은 NULL.
     * - API 응답에 절대 노출 금지.
     */
    password: text('password'),

    // ── 타임스탬프 ────────────────────────────────────────────────────────
    // Better-Auth가 unlink 시 물리 삭제로 lifecycle을 관리한다(soft delete 미적용).
    ...baseTimestamps(),
  },
  (table) => [
    // 동일 provider 내 동일 계정 중복 연결 방지
    uniqueIndex('accounts_provider_account_idx').on(table.providerId, table.accountId),
    // 사용자별 연결된 계정 조회
    index('accounts_user_id_idx').on(table.userId),
  ],
);

// Drizzle 추론 타입
export type Account = typeof accounts.$inferSelect;
export type NewAccount = typeof accounts.$inferInsert;
