// =============================================================================
// 요청 추적 ID 부여 인터셉터
// =============================================================================

/**
 * W3C Trace Context (https://www.w3.org/TR/trace-context/)
 *  - traceparent: 버전-traceId(128bit)-spanId(64bit)-flags
 *  - tracestate: 벤더별 확장 (Datadog, Jaeger 등)
 *  - request.traceId 주입 → ProblemDetailsFilter에서 참조
 */

import { randomBytes } from 'node:crypto';
import {
  type CallHandler,
  type ExecutionContext,
  Injectable,
  type NestInterceptor,
} from '@nestjs/common';
import type { FastifyReply, FastifyRequest } from 'fastify';
import type { Observable } from 'rxjs';

@Injectable()
export class TraceContextInterceptor implements NestInterceptor {
  private static readonly VERSION = '00'; // W3C Trace Context v1

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const request = context.switchToHttp().getRequest<FastifyRequest>();
    const response = context.switchToHttp().getResponse<FastifyReply>();

    // ── 1. traceparent 파싱 또는 신규 생성 ──────────────────────
    const incomingTraceparent = request.headers.traceparent as string | undefined;
    const { traceId, parentSpanId } = this.parseTraceparent(incomingTraceparent);

    // ── 2. 현재 서비스의 spanId 생성 ────────────────────────────
    const spanId = randomBytes(8).toString('hex'); // 64bit = 8bytes = 16hex

    // ── 3. request 객체에 traceId 주입 (ProblemDetailsFilter 참조용) ──
    (request as unknown as { traceId: string }).traceId = traceId;

    // ── 4. W3C Trace Context 응답 헤더 설정 ─────────────────────
    const newTraceparent = `${TraceContextInterceptor.VERSION}-${traceId}-${spanId}-01`;
    void response.header('traceparent', newTraceparent);
    void response.header('x-trace-id', traceId); // 편의용 단순 헤더 (비표준이지만 광범위 사용)

    // 인입된 traceparent가 있으면 tracestate에 전파
    if (parentSpanId) {
      const tracestate = request.headers.tracestate as string | undefined;
      if (tracestate) {
        void response.header('tracestate', tracestate);
      }
    }

    return next.handle();
  }

  /** traceparent 헤더 파싱. 형식이 잘못된 경우 신규 생성 */
  private parseTraceparent(traceparent?: string): {
    traceId: string;
    parentSpanId: string | null;
  } {
    if (traceparent) {
      const parts = traceparent.split('-');
      // 형식: version(2)-traceId(32)-spanId(16)-flags(2)
      if (parts.length === 4 && parts[1]?.length === 32 && parts[2]?.length === 16) {
        return { traceId: parts[1], parentSpanId: parts[2] };
      }
    }

    return {
      traceId: randomBytes(16).toString('hex'), // 128bit = 16bytes = 32hex
      parentSpanId: null,
    };
  }
}
