// =============================================================================
// Drizzle Kit 설정
// 마이그레이션 생성 및 실행
// =============================================================================

import { defineConfig } from 'drizzle-kit';
import { loadEnvFiles } from '@/config/load-env';

loadEnvFiles();

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) {
  throw new Error(
    'DATABASE_URL is not set. Copy .env.example to .env.local and ensure PostgreSQL is running.',
  );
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
  verbose: true,
});
