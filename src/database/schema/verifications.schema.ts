import { index, pgTable, text, timestamp } from 'drizzle-orm/pg-core';

import { baseTimestamps, dualIds, TIMESTAMP_OPTIONS } from './helpers';

/**
 * Verifications 테이블 스키마 (Better-Auth `verification` 모델)
 *
 * 이메일 인증·비밀번호 재설정·OTP 등 일회성 토큰 SSOT.
 * Better-Auth가 발급하고, 사용/만료 시 물리 삭제한다(soft delete 미적용).
 *
 * `users`와 FK가 없다: 인증 대상이 아직 사용자 레코드가 아닐 수 있고
 * (가입 전 이메일 인증), `identifier`로 이메일 등 임의 값을 받는다.
 *
 * 컬럼 이름/타입은 Better-Auth 어댑터 매핑과 일치해야 한다(변경 금지).
 */
export const verifications = pgTable(
  'verifications',
  {
    // ── ID 전략 (Dual ID Pattern) ──────────────────────────────────────────
    ...dualIds(),

    /**
     * 인증 대상 식별자 (이메일 주소, `reset-password:<email>` 등)
     */
    identifier: text('identifier').notNull(),

    /**
     * 인증 토큰 값 (해시 또는 OTP)
     */
    value: text('value').notNull(),

    /**
     * 토큰 만료 시각
     */
    expiresAt: timestamp('expires_at', TIMESTAMP_OPTIONS).notNull(),

    // ── 타임스탬프 ────────────────────────────────────────────────────────
    ...baseTimestamps(),
  },
  (table) => [
    // identifier로 활성 토큰 조회
    index('verifications_identifier_idx').on(table.identifier),
    // 만료 토큰 정리 배치
    index('verifications_expires_at_idx').on(table.expiresAt),
  ],
);

// Drizzle 추론 타입
export type Verification = typeof verifications.$inferSelect;
export type NewVerification = typeof verifications.$inferInsert;
