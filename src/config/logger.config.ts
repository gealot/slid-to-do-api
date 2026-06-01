// =============================================================================
// Pino 로거 설정 팩토리
// =============================================================================

import { randomBytes } from 'node:crypto';
import type { IncomingMessage } from 'node:http';
import { RequestMethod } from '@nestjs/common';
import { registerAs } from '@nestjs/config';
import type { Params } from 'nestjs-pino';

const DEFAULT_PROBE_PATHS = ['/api/v1/health', '/api/v1/health/ready'] as const;

/** probe 요청용 고정 trace-id (W3C 128bit hex). 새 ID를 소비하지 않음 */
export const PROBE_TRACE_ID = '00000000000000000000000000000000';

export interface LoggerConfig {
  level: string;
  /**
   * probe pathname (쿼리 제외, exact match).
   * - 200 success access log 생략
   * - genReqId 고정 trace-id
   * - trace 응답 헤더 미주입
   */
  probePaths: readonly string[];
}

export const loggerConfig = registerAs(
  'logger',
  (): LoggerConfig => ({
    level: process.env.LOG_LEVEL ?? (process.env.NODE_ENV === 'production' ? 'info' : 'debug'),
    probePaths: parseProbePaths(
      process.env.LOG_PROBE_PATHS ?? process.env.LOG_SKIP_ACCESS_LOG_PATHS,
    ),
  }),
);

export function pathnameFromUrl(url: string): string {
  return url.split('?')[0] ?? url;
}

export function isProbePath(pathname: string, probePaths: readonly string[]): boolean {
  return probePaths.includes(pathname);
}

function parseProbePaths(raw: string | undefined): readonly string[] {
  if (raw === undefined || raw.trim() === '') {
    return DEFAULT_PROBE_PATHS;
  }

  return raw
    .split(',')
    .map((segment) => segment.trim())
    .filter((segment) => segment.length > 0);
}

/** probe 등 고빈도 200 OK 요청 access log 생략 (에러·非200은 항상 로깅) */
export function shouldSkipAccessLog(
  url: string,
  statusCode: number | null,
  error: unknown,
  probePaths: readonly string[],
): boolean {
  if (error !== undefined || statusCode !== 200) {
    return false;
  }

  return isProbePath(pathnameFromUrl(url), probePaths);
}

/**
 * W3C Trace Context traceparent 헤더에서 traceId 추출.
 * 형식이 잘못된 경우 128bit 랜덤 생성.
 */
function resolveTraceId(req: IncomingMessage): string {
  const traceparent = req.headers?.traceparent as string | undefined;
  if (traceparent) {
    const parts = traceparent.split('-');
    // version(2)-traceId(32)-spanId(16)-flags(2)
    if (parts.length === 4 && parts[1]?.length === 32) {
      return parts[1];
    }
  }
  return randomBytes(16).toString('hex');
}

function createGenReqId(probePaths: readonly string[]) {
  return (req: IncomingMessage): string => {
    const pathname = pathnameFromUrl(req.url ?? '');
    if (isProbePath(pathname, probePaths)) {
      return PROBE_TRACE_ID;
    }
    return resolveTraceId(req);
  };
}

/** AppModule.LoggerModule.forRootAsync useFactory에서 호출 */
export function buildPinoParams(
  level: string,
  nodeEnv: string,
  probePaths: readonly string[],
): Params {
  const isDev = nodeEnv !== 'production';

  return {
    // NestJS 11 + path-to-regexp v8: legacy `*` wildcard → named `*splat`
    // https://github.com/iamolegga/nestjs-pino/issues/2213
    forRoutes: [{ method: RequestMethod.ALL, path: '*splat' }],

    pinoHttp: {
      level,

      // LoggingInterceptor가 완료 시점 로깅을 담당하므로 중복 방지
      autoLogging: false,

      // traceparent 파싱 → req.id = traceId (probe는 고정 ID)
      genReqId: createGenReqId(probePaths),

      customProps: (req) => {
        const pathname = pathnameFromUrl(req.url ?? '');
        if (isProbePath(pathname, probePaths)) {
          return {};
        }
        return { traceId: req.id };
      },

      // 민감 정보 마스킹
      redact: {
        paths: ['req.headers.authorization', 'req.headers.cookie', 'req.headers["x-api-key"]'],
        censor: '[REDACTED]',
      },

      serializers: {
        req: (req) => ({
          method: req.method,
          url: req.url,
          remoteAddress: req.remoteAddress,
        }),
        // wrapResponseSerializer → std resSerializer가 headersSent 없으면 statusCode를 null로 만듦.
        // 수동 로그({ statusCode: N })는 res.raw에 보존되므로 fallback 필요.
        res: (res) => ({
          statusCode: res.raw?.statusCode ?? res.statusCode ?? null,
          body: res.raw?.body ?? res.body ?? null,
        }),
      },

      // 개발 환경: pino-pretty 컬러 출력
      ...(isDev && {
        transport: {
          target: 'pino-pretty',
          options: {
            colorize: true,
            singleLine: false,
            translateTime: "yyyy-mm-dd'T'HH:MM:ss.l",
            ignore: 'pid,hostname',
            messageFormat: '{traceId} {msg}',
          },
        },
      }),
    },
  };
}
