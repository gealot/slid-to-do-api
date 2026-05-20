/**
 *
 * RFC 9111 - HTTP Caching / RFC 9110 §13 - Conditional Requests
 *  - ETag: 응답 본문의 SHA-256 해시 (약식: 32자)
 *  - If-None-Match → 304 Not Modified (바디 없음, 네트워크 절약)
 *  - GET 요청에만 적용
 */

import { createHash } from 'node:crypto';
import {
  type CallHandler,
  type ExecutionContext,
  Injectable,
  type NestInterceptor,
} from '@nestjs/common';
import type { FastifyReply, FastifyRequest } from 'fastify';
import type { Observable } from 'rxjs';
import { map } from 'rxjs/operators';

@Injectable()
export class ETagInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const request = context.switchToHttp().getRequest<FastifyRequest>();
    const response = context.switchToHttp().getResponse<FastifyReply>();

    // GET 요청에만 ETag 적용
    if (request.method !== 'GET') return next.handle();

    return next.handle().pipe(
      map((data: unknown) => {
        if (data === null || data === undefined) return data;

        // ── ETag 생성 (Strong ETag: 쌍따옴표 포함) ──────────────
        const body = JSON.stringify(data);
        const hash = createHash('sha256').update(body).digest('hex').slice(0, 32);
        const etag = `"${hash}"`;

        void response.header('ETag', etag);
        // private: 사용자별 데이터 → CDN 캐시 금지
        // must-revalidate: 만료 후 반드시 서버 재검증
        void response.header('Cache-Control', 'private, max-age=0, must-revalidate');

        // ── 조건부 요청 처리 (RFC 9110 §13.1.2) ─────────────────
        const ifNoneMatch = request.headers['if-none-match'] as string | undefined;
        if (ifNoneMatch === etag) {
          // 클라이언트 캐시와 동일 → 304 (바디 없음)
          void response.status(304).send();
          return null;
        }

        return data;
      }),
    );
  }
}
