import { sql } from 'drizzle-orm';
import { timestamp } from 'drizzle-orm/pg-core';
import { nowDate } from '@/common/utils';

/**
 * 공통 `timestamptz` 컬럼 옵션
 *
 * - `withTimezone: true` — 타임존 포함 저장
 * - `precision: 6` — 마이크로초 정밀도 (TC39 Temporal API 호환)
 */
export const TIMESTAMP_OPTIONS = { withTimezone: true, precision: 6 } as const;

/**
 * @title Base(Create/Update) Timestamps Helper
 *
 * @property createdAt - `default(NOW())`, NOT NULL.
 * @property updatedAt - `default(NOW())`, `$onUpdate(nowDate())`, NOT NULL.
 *
 * `updatedAt`은 `nowDate()`를 사용해 Temporal API 지원 시 자동 fallback.
 *
 * @example
 * ```ts
 * pgTable('users', { ...baseTimestamps(), ...otherFields });
 * ```
 */
export const baseTimestamps = () => ({
  createdAt: timestamp('created_at', TIMESTAMP_OPTIONS).default(sql`NOW()`).notNull(),
  updatedAt: timestamp('updated_at', TIMESTAMP_OPTIONS)
    .default(sql`NOW()`)
    .$onUpdate(() => nowDate())
    .notNull(),
});

/**
 * @title Soft Delete Timestamps Helper
 *
 * `baseTimestamps`에 nullable `deletedAt` 추가.
 * 물리 삭제 대신 `deleted_at` 설정으로 논리 삭제 처리.
 *
 * @property deletedAt - NULL이면 활성, 값이 있으면 삭제됨.
 *
 * @example
 * ```ts
 * pgTable('users', { ...softDeleteTimestamps(), ...otherFields });
 * ```
 */
export const softDeleteTimestamps = () => ({
  ...baseTimestamps(),
  deletedAt: timestamp('deleted_at', TIMESTAMP_OPTIONS),
});
