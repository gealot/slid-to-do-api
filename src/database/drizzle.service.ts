// =============================================================================
// DrizzleService: DB 인스턴스 래퍼
// 트랜잭션, 헬스체크 등 공통 DB 로직 제공
// =============================================================================
import { Inject, Injectable, type OnModuleDestroy } from '@nestjs/common';
import type { ExtractTablesWithRelations } from 'drizzle-orm';
import { sql } from 'drizzle-orm';
import type { PgTransaction } from 'drizzle-orm/pg-core';
import type { PostgresJsDatabase, PostgresJsQueryResultHKT } from 'drizzle-orm/postgres-js';
import { InjectPinoLogger, PinoLogger } from 'nestjs-pino';
import { DB } from './database.token';
import type * as schema from './schema';

export type DrizzleDB = PostgresJsDatabase<typeof schema>;

/** `db.transaction()` 콜백에 넘어오는 tx — 서비스/리포지토리에서 재사용 */
export type DrizzleTx = PgTransaction<
  PostgresJsQueryResultHKT,
  typeof schema,
  ExtractTablesWithRelations<typeof schema>
>;

@Injectable()
export class DrizzleService implements OnModuleDestroy {
  constructor(
    @InjectPinoLogger(DrizzleService.name)
    private readonly logger: PinoLogger,
    @Inject(DB) readonly db: DrizzleDB,
  ) {}

  // 헬스체크용 ping
  async ping(): Promise<boolean> {
    try {
      await this.db.execute(sql`SELECT 1`);
      return true;
    } catch {
      return false;
    }
  }

  async transaction<T>(fn: (tx: DrizzleTx) => Promise<T>): Promise<T> {
    return this.db.transaction(fn);
  }

  async onModuleDestroy() {
    this.logger.info('DB connection closing');
  }
}
