// =============================================================================
// 데이터베이스 설정 팩토리
// =============================================================================
import { registerAs } from '@nestjs/config';

export interface DatabaseConfig {
  url: string;
  maxConnections: number;
}

export const databaseConfig = registerAs('database', (): DatabaseConfig => {
  const url = process.env.DATABASE_URL;
  if (url === undefined) {
    throw new Error('DATABASE_URL is not set');
  }

  return {
    url,
    maxConnections: Number(process.env.DATABASE_MAX_CONNECTIONS) || 10,
  };
});
