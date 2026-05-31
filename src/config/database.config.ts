// =============================================================================
// 데이터베이스 설정 팩토리
// =============================================================================

import { registerAs } from '@nestjs/config';
import { DatabaseMessages } from '@/common/errors';

export interface DatabaseConfig {
  url: string;
  maxConnections: number;
}

export const databaseConfig = registerAs('database', (): DatabaseConfig => {
  const url = process.env.DATABASE_URL;
  if (url === undefined) {
    throw new Error(DatabaseMessages.DATABASE_URL_NOT_SET);
  }

  return {
    url,
    maxConnections: Number(process.env.DATABASE_MAX_CONNECTIONS) || 10,
  };
});
