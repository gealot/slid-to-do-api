/** declaration emit 시 public API 타입에 이름을 붙일 수 있도록 export 필요 (TS4053). */
export declare const __brand: unique symbol;

/** 컴파일 타임에만 존재하는 브랜드 태그. 런타임 오버헤드 없음. */
export type Brand<T, B extends string> = T & { readonly [__brand]: B };

/**
 * 내부 조인·FK용 ID (`users.internal_id` ↔ `BIGINT`).
 *
 * Repository·Service 레이어에서만 사용. API 응답·URL 파라미터에 노출 금지.
 */
export type InternalId = bigint & Brand<bigint, 'InternalId'>;

/**
 * 외부 노출용 ID (`users.id` ↔ UUIDv7).
 *
 * API request/response·URL 파라미터에서 사용. DB JOIN에는 `InternalId` 사용.
 */
export type PublicId = string & Brand<string, 'PublicId'>;

/**
 * Drizzle/DB에서 조회한 `bigint`를 `InternalId`로 좁힌다.
 *
 * @param value - `internal_id` 컬럼 값
 */
export const toInternalId = (value: bigint): InternalId => value as InternalId;

/**
 * Drizzle/DB에서 조회한 UUID 문자열을 `PublicId`로 좁힌다.
 *
 * @param value - `id` 컬럼 값 (UUIDv7)
 */
export const toPublicId = (value: string): PublicId => value as PublicId;
