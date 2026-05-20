// =============================================================================
// 앱 설정 팩토리
// =============================================================================
import { registerAs } from '@nestjs/config';

export const DEFAULT_PROBLEM_DETAILS_TYPE_BASE_URL =
  'https://developer.mozilla.org/ko-KR/docs/Web/HTTP/Reference/Status';

export interface AppConfig {
  nodeEnv: 'development' | 'test' | 'production';
  port: number;
  corsOrigins: string[];
  /** RFC 9457 Problem Details `type` URI prefix (예: https://api.example.com/problems) */
  problemDetailsTypeBaseUrl: string;
}

export const appConfig = registerAs(
  'app',
  (): AppConfig => ({
    nodeEnv: (process.env.NODE_ENV as AppConfig['nodeEnv']) ?? 'development',
    port: Number(process.env.PORT) || 8000,
    corsOrigins: (process.env.CORS_ORIGINS ?? 'http://localhost:3000')
      .split(',')
      .map((s) => s.trim()),
    problemDetailsTypeBaseUrl:
      process.env.PROBLEM_DETAILS_TYPE_BASE_URL ?? DEFAULT_PROBLEM_DETAILS_TYPE_BASE_URL,
  }),
);
