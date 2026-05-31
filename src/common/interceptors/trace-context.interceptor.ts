// =============================================================================
// W3C Trace Context 응답 헤더 주입 인터셉터
// =============================================================================

/**
 * W3C Trace Context (https://www.w3.org/TR/trace-context/)
 *  - traceparent: 버전-traceId(128bit)-spanId(64bit)-flags
 *  - tracestate: 벤더별 확장 (Datadog, Jaeger 등)
 *
 * traceId 생성/파싱은 logger.config.ts의 genReqId가 담당(SSOT).
 * 이 인터셉터는 req.id를 읽어 응답 헤더와 request.traceId에 전파.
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
  private static readonly VERSION = '00';

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const request = context.switchToHttp().getRequest<FastifyRequest>();
    const response = context.switchToHttp().getResponse<FastifyReply>();

    // req.id는 pino-http genReqId가 traceparent 파싱 후 할당한 traceId
    const traceId =
      (typeof request.id === 'string' ? request.id : null) ?? randomBytes(16).toString('hex');
    const spanId = randomBytes(8).toString('hex');

    // request.traceId → ProblemDetailsFilter에서 참조
    (request as unknown as { traceId: string }).traceId = traceId;

    const traceparent = `${TraceContextInterceptor.VERSION}-${traceId}-${spanId}-01`;
    void response.header('traceparent', traceparent);
    void response.header('x-trace-id', traceId);

    const tracestate = request.headers.tracestate as string | undefined;
    if (tracestate) {
      void response.header('tracestate', tracestate);
    }

    return next.handle();
  }
}
