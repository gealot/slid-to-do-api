import { sql } from 'drizzle-orm';
import { pgEnum } from 'drizzle-orm/pg-core';

/** PostgreSQL enum SSOT: `[dbValue, humanLabel]` */
export type PgEnumDefinition = readonly [value: string, label: string];

export const PG_ENUM_DEFAULT_SCHEMA = 'public';

export type DefinePgEnumOptions = {
  /** PostgreSQL schema. 기본값 `public`. */
  schema?: string;
};

/** `user: 일반 사용자` 형식의 COMMENT 본문 */
export function formatPgEnumCommentText(definitions: readonly PgEnumDefinition[]): string {
  return definitions.map(([value, label]) => `${value}: ${label}`).join('\n');
}

/** migration SQL 리터럴용 single-quote 이스케이프 */
export function escapePgStringLiteral(value: string): string {
  return value.replace(/'/g, "''");
}

/** `public.user_role` 형식의 schema-qualified type reference */
export function pgEnumTypeRef(schema: string, typeName: string): string {
  return `${schema}.${typeName}`;
}

/**
 * definition tuple 배열에서 pgEnum·label map·PG type comment를 생성한다.
 *
 * - `comment`: runtime `db.execute()`용 (escaped literal — PG는 COMMENT 본문 placeholder 미지원)
 * - `commentSql`: migration/수동 실행용 raw SQL (동일 내용 + 세미콜론)
 *
 * @example
 * ```ts
 * const { labels, enum: userRoleEnum } = definePgEnum('user_role', [
 *   ['user', '일반 사용자'],
 *   ['admin', '최고 관리자'],
 * ] as const);
 * ```
 */
export function definePgEnum<const T extends readonly PgEnumDefinition[]>(
  typeName: string,
  definitions: T,
  options?: DefinePgEnumOptions,
) {
  type Value = T[number][0];
  const values = definitions.map(([value]) => value) as [Value, ...Value[]];
  const schema = options?.schema ?? PG_ENUM_DEFAULT_SCHEMA;
  const typeRef = pgEnumTypeRef(schema, typeName);
  const commentText = formatPgEnumCommentText(definitions);

  return {
    definitions,
    labels: Object.fromEntries(definitions) as Record<Value, string>,
    enum: pgEnum(typeName, values),
    typeRef,
    comment: sql.raw(`COMMENT ON TYPE ${typeRef} IS '${escapePgStringLiteral(commentText)}'`),
    commentSql: `COMMENT ON TYPE ${typeRef} IS '${escapePgStringLiteral(commentText)}';`,
  };
}
