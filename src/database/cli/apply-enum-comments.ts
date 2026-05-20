// =============================================================================
// PG enum type comment 적용
// drizzle-kit migrate는 COMMENT ON TYPE을 생성하지 않으므로 migrate 직후 실행한다.
// 실행: pnpm db:run enum-comments
// =============================================================================

import { Logger } from '@nestjs/common';
import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';

import { validate } from '@/config/env.validation';
import { pgEnumComments } from '@/database/schema';

export async function applyEnumComments() {
  const { DATABASE_URL } = validate(process.env);
  const client = postgres(DATABASE_URL, { max: 1 });
  const db = drizzle(client);

  Logger.log('📝 PG enum comment 적용 시작...');

  for (const comment of pgEnumComments) {
    await db.execute(comment);
  }

  Logger.log(`✅ PG enum comment ${pgEnumComments.length}건 적용 완료`);
  await client.end();
}
