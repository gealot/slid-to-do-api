// =============================================================================
// PG enum COMMENT SSOT registry
// drizzle-kit migrate는 COMMENT ON TYPE을 생성하지 않으므로 db:migrate 후 apply.
// =============================================================================

import { userPgEnumCommentSql, userPgEnumComments } from '@/database/schema/users.schema';

/** runtime `db.execute()`용 */
export const pgEnumComments = [...userPgEnumComments] as const;

/** migration/수동 SQL 실행용 */
export const pgEnumCommentSqlStatements = [...userPgEnumCommentSql] as const;
