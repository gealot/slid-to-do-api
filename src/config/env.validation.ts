// =============================================================================
// 환경변수 Zod 검증 스키마
// ConfigModule.forRoot({ validate }) 에 주입
// 앱 시작 시 누락된 환경변수를 즉시 감지 (Fail Fast)
// =============================================================================
import { z } from 'zod';

import { DEFAULT_PROBLEM_DETAILS_TYPE_BASE_URL } from './app.config';

/** Floci/LocalStack 로컬 에뮬용 placeholder — production에서 금지 */
export const LOCAL_AWS_CREDENTIAL = 'test';

const envSchema = z
  .object({
    // ── Node ──────────────────────────────────────────────────────────────────
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().positive().default(8000),
    CORS_ORIGINS: z.string().default('http://localhost:3000'),
    PROBLEM_DETAILS_TYPE_BASE_URL: z.string().url().default(DEFAULT_PROBLEM_DETAILS_TYPE_BASE_URL),
    LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace']).default('info'),
    /** 쉼표 구분 probe pathname (미설정 시 health 기본값). LOG_SKIP_ACCESS_LOG_PATHS는 하위 호환 alias */
    LOG_PROBE_PATHS: z.string().optional(),
    LOG_SKIP_ACCESS_LOG_PATHS: z.string().optional(),

    // ── Database ──────────────────────────────────────────────────────────────
    DATABASE_URL: z.string().url().startsWith('postgresql://'),
    DATABASE_MAX_CONNECTIONS: z.coerce.number().int().positive().default(10),

    // ── Auth / JWT (EdDSA) ────────────────────────────────────────────────────
    // base64(PEM) 형식. 미설정 시 앱 시작 실패 (DATABASE_URL과 동일 정책).
    JWT_ACCESS_PRIVATE_KEY: z.string().min(1),
    JWT_ACCESS_PUBLIC_KEY: z.string().min(1),
    JWT_ACCESS_TTL: z.string().default('15m'),
    JWT_REFRESH_TTL_SEC: z.coerce.number().int().positive().default(1_209_600),

    // ── AWS / Floci ───────────────────────────────────────────────────────────
    AWS_REGION: z.string().default('ap-northeast-2'),
    AWS_ACCESS_KEY_ID: z.string().default(LOCAL_AWS_CREDENTIAL),
    AWS_SECRET_ACCESS_KEY: z.string().default(LOCAL_AWS_CREDENTIAL),
    AWS_ENDPOINT_URL: z.string().url().optional(), // Floci 로컬: http://floci:4566

    // ── S3 버킷 ───────────────────────────────────────────────────────────────
    AWS_S3_UPLOADS_BUCKET: z.string().default('silksteel-uploads'),
    AWS_S3_STATIC_BUCKET: z.string().default('silksteel-static'),

    // ── SQS 큐 ───────────────────────────────────────────────────────────────
    AWS_SQS_EMAIL_QUEUE_URL: z.string().url().optional(),
    AWS_SQS_NOTIFICATIONS_QUEUE_URL: z.string().url().optional(),
  })
  .superRefine((data, ctx) => {
    if (data.NODE_ENV !== 'production') {
      return;
    }

    for (const key of ['AWS_ACCESS_KEY_ID', 'AWS_SECRET_ACCESS_KEY'] as const) {
      if (data[key] === LOCAL_AWS_CREDENTIAL) {
        ctx.addIssue({
          code: 'custom',
          path: [key],
          message: `production에서는 '${LOCAL_AWS_CREDENTIAL}' placeholder를 사용할 수 없습니다`,
        });
      }
    }
  });

export type EnvConfig = z.infer<typeof envSchema>;

// ConfigModule의 validate 함수 시그니처에 맞게 반환
export function validate(config: Record<string, unknown>): EnvConfig {
  const result = envSchema.safeParse(config);
  if (!result.success) {
    const errors = result.error.flatten().fieldErrors;
    const messages = Object.entries(errors)
      .map(([key, msgs]) => `  ${key}: ${msgs?.join(', ')}`)
      .join('\n');
    throw new Error(`❌ 환경변수 검증 실패:\n${messages}`);
  }
  return result.data;
}
