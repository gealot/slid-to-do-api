import { sql } from 'drizzle-orm';
import { bigint, uuid } from 'drizzle-orm/pg-core';
import { uuidv7 } from 'uuidv7';
import { type InternalId, type PublicId, toPublicId } from '@/types/branded';

/**
 * @title Dual ID Pattern Helper
 *
 * @property internalId - `BIGINT` identity PK. JOIN·FK용 (API/URL에 노출 금지).
 * @property id - UUID NOT NULL UNIQUE. 외부 노출용 publicId (UUIDv7).
 *
 * `id` 기본값 이중 설정:
 * - `$default(uuidv7)` — Drizzle insert 시 앱에서 생성
 * - `default(uuidv7())` — PG18 네이티브 함수 (raw SQL·seed 등 DB 단독 insert)
 *
 * @example
 * ```ts
 * pgTable('users', { ...dualIds(), ...otherFields });
 * ```
 */
export const dualIds = () => ({
  internalId: bigint('internal_id', { mode: 'bigint' })
    .$type<InternalId>()
    .generatedAlwaysAsIdentity()
    .primaryKey(),
  id: uuid('id')
    .$type<PublicId>()
    .$default(() => toPublicId(uuidv7()))
    .default(sql`uuidv7()`)
    .notNull()
    .unique(),
});
