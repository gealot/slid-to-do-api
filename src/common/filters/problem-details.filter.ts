// =============================================================================
// 전역 예외 필터: RFC 9457 Problem Details
// https://www.rfc-editor.org/rfc/rfc9457
// Content-Type: application/problem+json
// =============================================================================
import {
  type ArgumentsHost,
  Catch,
  type ExceptionFilter,
  HttpException,
  HttpStatus,
  Inject,
  Injectable,
  Logger,
} from '@nestjs/common';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { ZodSerializationException } from 'nestjs-zod';

import {
  CONFIG_SERVICE_TOKEN,
  type InjectedConfigService,
} from '@/common/nest-config-inject-token';
import { HttpMessages } from '@/common/errors/messages/http.messages';
import { problemDetailTitle, problemDetailTypeUri } from '@/common/swagger/problem-detail.shared';
import {
  type FieldValidationError,
  parseValidationErrorLines,
} from '@/common/errors/validation-errors';
import { nowIso } from '@/common/utils';
import type { AppConfig } from '@/config/app.config';

interface ProblemDetail {
  type: string;
  title: string;
  status: number;
  detail: string;
  instance: string;
  timestamp: string;
  traceId?: string;
  errors?: FieldValidationError[];
}

@Injectable()
@Catch()
export class ProblemDetailsFilter implements ExceptionFilter {
  private readonly logger = new Logger(ProblemDetailsFilter.name);
  private readonly baseTypeUrl: string;

  constructor(
    @Inject(CONFIG_SERVICE_TOKEN)
    private readonly configService: InjectedConfigService,
  ) {
    this.baseTypeUrl = this.configService.getOrThrow<AppConfig>('app').problemDetailsTypeBaseUrl;
  }

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const request = ctx.getRequest<FastifyRequest & { traceId?: string }>();
    const reply = ctx.getResponse<FastifyReply>();

    const status =
      exception instanceof HttpException ? exception.getStatus() : HttpStatus.INTERNAL_SERVER_ERROR;

    if (exception instanceof ZodSerializationException) {
      const zodCause = exception.getZodError();
      this.logger.error(
        `[${request.method}] ${request.url} → ${status} (response serialization 실패)`,
        zodCause instanceof Error ? (zodCause.stack ?? zodCause.message) : String(zodCause),
      );
    } else if (status >= 500) {
      this.logger.error(
        `[${request.method}] ${request.url} → ${status}`,
        exception instanceof Error ? exception.stack : String(exception),
      );
    } else {
      this.logger.warn(`[${request.method}] ${request.url} → ${status}`);
    }

    const { detail, errors } = this.resolvePayload(exception);
    const traceId = (request.headers['x-trace-id'] as string | undefined) ?? request.traceId;

    const body: ProblemDetail = {
      type: problemDetailTypeUri(this.baseTypeUrl, status),
      title: problemDetailTitle(status),
      status,
      detail,
      instance: `${request.method} ${request.url}`,
      timestamp: nowIso(),
      ...(traceId ? { traceId } : {}),
      ...(errors.length > 0 ? { errors } : {}),
    };

    void reply.status(status).header('Content-Type', 'application/problem+json').send(body);
  }

  // ─── 내부 헬퍼 ──────────────────────────────────────────────────

  private resolvePayload(exception: unknown): {
    detail: string;
    errors: FieldValidationError[];
  } {
    if (!(exception instanceof HttpException)) {
      return { detail: 'Internal server error', errors: [] };
    }

    const response = exception.getResponse();

    if (typeof response === 'string') {
      return { detail: response, errors: [] };
    }

    if (typeof response !== 'object' || response === null) {
      return { detail: exception.message, errors: [] };
    }

    const { message } = response as { message?: unknown };
    const errors = parseValidationErrorLines(message);

    if (errors.length > 0) {
      return { detail: HttpMessages.VALIDATION_FAILED, errors };
    }

    if (Array.isArray(message)) {
      return { detail: message.join(', '), errors: [] };
    }

    if (typeof message === 'string') {
      return { detail: message, errors: [] };
    }

    return { detail: exception.message, errors: [] };
  }
}
