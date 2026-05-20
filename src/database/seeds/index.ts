// =============================================================================
// 시드 데이터 진입점
// 실행: pnpm db:seed (tsx src/database/seeds/index.ts)
// =============================================================================

import { Logger } from '@nestjs/common';
import { validate } from '@/config/env.validation';
import { loadEnvFiles } from '@/config/load-env';
import * as schema from '@/database/schema';

loadEnvFiles();

import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';

async function seed() {
  const { DATABASE_URL } = validate(process.env);
  const sql = postgres(DATABASE_URL, { max: 1 });
  const db = drizzle(sql, { schema });

  Logger.log(`🌱 시드 데이터 삽입 시작...`);

  // 관리자 계정 생성
  await db
    .insert(schema.users)
    .values([
      {
        email: 'admin@silksteel.local',
        displayName: '관리자',
        role: 'admin',
        status: 'active',
        emailVerified: true,
      },
      {
        email: 'user@silksteel.local',
        displayName: '테스트 유저',
        role: 'user',
        status: 'active',
        emailVerified: true,
      },
    ])
    .onConflictDoNothing();

  Logger.log(`✅ 시드 데이터 삽입 완료`);
  await sql.end();
}

seed().catch((err) => {
  Logger.error(`❌ 시드 실패:`, err);
  process.exit(1);
});
