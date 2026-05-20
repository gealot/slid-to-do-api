import { index, pgTable, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core';

import type { PublicId } from '@/types/branded';
import { baseTimestamps, dualIds, TIMESTAMP_OPTIONS } from './helpers';
import { users } from './users.schema';

/**
 * Sessions 테이블 스키마 (Better-Auth `session` 모델)
 *
 * 로그인 세션 SSOT. Better-Auth가 발급·검증·폐기를 관리한다.
 * 만료/로그아웃 시 물리 삭제되므로 soft delete를 적용하지 않는다.
 *
 * 컬럼 이름/타입은 Better-Auth 어댑터 매핑과 일치해야 한다(변경 금지).
 */
export const sessions = pgTable(
  'sessions',
  {
    // ── ID 전략 (Dual ID Pattern) ──────────────────────────────────────────
    ...dualIds(),

    /**
     * 소유 사용자 (users.id 참조)
     * - Better-Auth는 사용자를 외부 노출용 UUID(`id`)로 참조한다.
     */
    userId: uuid('user_id')
      .$type<PublicId>()
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),

    /**
     * 세션 토큰 (쿠키에 저장되는 불투명 값)
     */
    token: text('token').notNull(),

    /**
     * 세션 만료 시각
     */
    expiresAt: timestamp('expires_at', { ...TIMESTAMP_OPTIONS, mode: 'date' }).notNull(),

    // ── 클라이언트 메타데이터 (감사·보안용) ──────────────────────────────
    ipAddress: text('ip_address'),
    userAgent: text('user_agent'),

    // ── 타임스탬프 ────────────────────────────────────────────────────────
    ...baseTimestamps(),
  },
  (table) => [
    // 토큰으로 세션 조회 (every request)
    uniqueIndex('sessions_token_idx').on(table.token),
    // 사용자별 활성 세션 조회·일괄 폐기
    index('sessions_user_id_idx').on(table.userId),
    // 만료 세션 정리 배치
    index('sessions_expires_at_idx').on(table.expiresAt),
  ],
);

// Drizzle 추론 타입
export type Session = typeof sessions.$inferSelect;
export type NewSession = typeof sessions.$inferInsert;
