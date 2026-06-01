// =============================================================================
// W3C Trace Context 응답 헤더 주입 인터셉터
// =============================================================================

/**
 * W3C Trace Context (https://www.w3.org/TR/trace-context/)
 *  - traceparent: 버전-traceId(128bit)-spanId(64bit)-flags
 *  - tracestate: 벤더별 확장 (Datadog, Jaeger 등)
 *
 * traceId 생성/파싱은 logger.config.ts의 genReqId가 담당(SSOT).
 * probe 경로는 trace 헤더·request.traceId를 주입하지 않음.
 */

import { randomBytes } from 'node:crypto';
import {
  type CallHandler,
  type ExecutionContext,
  Inject,
  Injectable,
  type NestInterceptor,
} from '@nestjs/common';
import type { FastifyReply, FastifyRequest } from 'fastify';
import type { Observable } from 'rxjs';

import {
  CONFIG_SERVICE_TOKEN,
  type InjectedConfigService,
} from '@/common/nest-config-inject-token';
import { isProbePath, type LoggerConfig, pathnameFromUrl } from '@/config/logger.config';

@Injectable()
export class TraceContextInterceptor implements NestInterceptor {
  private static readonly VERSION = '00';

  constructor(
    @Inject(CONFIG_SERVICE_TOKEN)
    private readonly configService: InjectedConfigService,
  ) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const request = context.switchToHttp().getRequest<FastifyRequest>();
    const response = context.switchToHttp().getResponse<FastifyReply>();
    const { probePaths } = this.configService.getOrThrow<LoggerConfig>('logger');

    if (isProbePath(pathnameFromUrl(request.url), probePaths)) {
      return next.handle();
    }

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
