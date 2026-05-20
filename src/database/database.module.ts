// =============================================================================
// DatabaseModule: postgres.js + Drizzle ORM 전역 프로바이더
// =============================================================================

import { Global, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import type { AppConfig } from '@/config/app.config';
import type { DatabaseConfig } from '@/config/database.config';
import { DB } from './database.token';
import { DrizzleService } from './drizzle.service';
import * as schema from './schema';

// DB 토큰 (심볼 기반으로 타입 안전하게 주입)
export { DB };

@Global() // 모든 모듈에서 import 없이 사용 가능
@Module({
  providers: [
    {
      provide: DB,
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => {
        const dbConfig = configService.getOrThrow<DatabaseConfig>('database');
        const { nodeEnv } = configService.getOrThrow<AppConfig>('app');

        // postgres.js 클라이언트 (node-postgres 대비 더 빠른 프로토콜 구현)
        const sql = postgres(dbConfig.url, {
          max: dbConfig.maxConnections,
          idle_timeout: 20, // 20초 idle 연결 제거
          connect_timeout: 10, // 10초 연결 타임아웃
          // prepare: false,     // PgBouncer transaction mode 사용 시 주석 해제
        });

        return drizzle(sql, {
          schema,
          logger: nodeEnv === 'development',
        });
      },
    },
    DrizzleService,
  ],
  exports: [DB, DrizzleService],
})
export class DatabaseModule {}
