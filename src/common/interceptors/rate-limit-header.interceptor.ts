// =============================================================================
// RateLimit 응답 헤더 인터셉터 (draft-ietf-httpapi-ratelimit-headers)
// =============================================================================
// import { type CallHandler, type ExecutionContext, Injectable, type NestInterceptor } from '@nestjs/common';
// import type { FastifyReply } from 'fastify';
// import { type Observable, tap } from 'rxjs';

// @Injectable()
// export class RateLimitHeaderInterceptor implements NestInterceptor {
//   intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
//     const reply = context.switchToHttp().getResponse<FastifyReply>();

//     return next.handle().pipe(
//       tap(() => {
//         const headers = reply.getHeaders();

//         const limit = headers['x-ratelimit-limit'];
//         const remaining = headers['x-ratelimit-remaining'];
//         const reset = headers['x-ratelimit-reset'];

//         if (limit !== undefined) {
//           reply.header('ratelimit-limit', limit);
//           reply.header('ratelimit-remaining', remaining);
//           reply.header('ratelimit-reset', reset);
//         }
//       }),
//     );
//   }
// }

/**
 *
 * RFC 6585 §4 - 429 Too Many Requests
 *
 * IETF Draft: draft-ietf-httpapi-ratelimit-headers
 *   표준 헤더: RateLimit-Limit, RateLimit-Remaining, RateLimit-Reset
 *   X-* 헤더: 하위 호환성 유지
 *
 * @nestjs/throttler와 연동. ThrottlerGuard가 설정한 메타데이터를
 * 표준 헤더 형식으로 노출.
 */

import {
  type CallHandler,
  type ExecutionContext,
  Injectable,
  type NestInterceptor,
} from '@nestjs/common';
import type { FastifyReply } from 'fastify';
import type { Observable } from 'rxjs';
import { tap } from 'rxjs/operators';

@Injectable()
export class RateLimitHeaderInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const response = context.switchToHttp().getResponse<FastifyReply>();

    return next.handle().pipe(
      tap(() => {
        // @nestjs/throttler가 설정한 X-RateLimit-* 헤더를 읽어
        // IETF 초안 표준 헤더로 변환 (두 가지 모두 제공)
        const limit = response.getHeader('X-RateLimit-Limit') ?? 100;
        const remaining = response.getHeader('X-RateLimit-Remaining') ?? 99;
        // reset: 현재 윈도우 종료 Unix timestamp (seconds)
        const reset = response.getHeader('X-RateLimit-Reset') ?? Math.floor(Date.now() / 1000) + 60;

        // ── IETF Draft 표준 헤더 ─────────────────────────────────
        void response.header('RateLimit-Limit', String(limit));
        void response.header('RateLimit-Remaining', String(remaining));
        void response.header('RateLimit-Reset', String(reset));

        // ── RFC 9110 §10.2.3 Retry-After (429 응답 시 자동 설정) ─
        // ThrottlerExceptionFilter에서 별도 처리 권장
      }),
    );
  }
}
