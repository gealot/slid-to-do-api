// =============================================================================
// 요청/응답 구조화 로깅 인터셉터 (pino)
// =============================================================================
import {
  type CallHandler,
  type ExecutionContext,
  Inject,
  Injectable,
  type NestInterceptor,
} from '@nestjs/common';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { InjectPinoLogger, type PinoLogger } from 'nestjs-pino';
import { type Observable, tap } from 'rxjs';

import {
  CONFIG_SERVICE_TOKEN,
  type InjectedConfigService,
} from '@/common/nest-config-inject-token';
import { type LoggerConfig, shouldSkipAccessLog } from '@/config/logger.config';

@Injectable()
export class LoggingInterceptor implements NestInterceptor {
  constructor(
    @InjectPinoLogger(LoggingInterceptor.name)
    private readonly logger: PinoLogger,
    @Inject(CONFIG_SERVICE_TOKEN)
    private readonly configService: InjectedConfigService,
  ) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const req = context.switchToHttp().getRequest<FastifyRequest>();
    const res = context.switchToHttp().getResponse<FastifyReply>();
    const { method, url } = req;
    const start = Date.now();
    let body: unknown;
    let error: unknown;

    const { skipAccessLogPaths } = this.configService.getOrThrow<LoggerConfig>('logger');

    // NestJS는 handler/exception filter 이후 reply.send()로 응답을 보냄.
    // statusCode·responseTime은 raw 'finish' 시점에만 정확함.
    res.raw.once('finish', () => {
      const statusCode = res.raw.statusCode ?? res.statusCode ?? null;

      if (shouldSkipAccessLog(url, statusCode, error, skipAccessLogPaths)) {
        return;
      }

      const responseTime = Date.now() - start;
      const payload = {
        req: { method, url },
        res: {
          statusCode,
          ...(error === undefined ? { body: body ?? null } : {}),
        },
        responseTime,
        ...(error !== undefined ? { err: error } : {}),
      };

      if (error !== undefined) {
        if ((statusCode ?? 500) >= 500) {
          this.logger.error(payload, 'request error');
        } else {
          this.logger.warn(payload, 'request error');
        }
        return;
      }

      this.logger.info(payload, 'request completed');
    });

    return next.handle().pipe(
      tap({
        next: (value: unknown) => {
          body = value;
        },
        error: (err: unknown) => {
          error = err;
        },
      }),
    );
  }
}
