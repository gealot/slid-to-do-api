// =============================================================================
// Drizzle Kit 설정
// 마이그레이션 생성 및 실행
// =============================================================================

import * as path from 'node:path';
import * as dotenv from 'dotenv';
import { defineConfig } from 'drizzle-kit';
import { DatabaseMessages } from './src/common/errors/messages/database.messages';

// @/ 별칭 대신 dotenv를 직접 로드 (tsx의 tsconfig paths 해석에 의존하지 않음)
dotenv.config({ path: path.resolve(process.cwd(), '.env.local') });
dotenv.config({ path: path.resolve(process.cwd(), '.env') });

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) {
  throw new Error(DatabaseMessages.DATABASE_URL_NOT_SET);
}

export default defineConfig({
  dialect: 'postgresql',
  schema: './src/database/schema/index.ts',
  out: './migrations',
  dbCredentials: {
    url: databaseUrl,
  },
  // 스키마 변경 시 기존 데이터 보호
  strict: true,
  verbose: process.env.CI !== 'true',
});
