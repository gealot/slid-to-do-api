/**
 *
 * RFC 8594 - The Sunset HTTP Header Field
 * draft-ietf-httpapi-deprecation-header
 *   - Sunset: API 종료 예정 일시 (RFC 1123 날짜 형식)
 *   - Deprecation: true (현재 버전 deprecated 표시)
 *   - Link; rel="sunset": 마이그레이션 가이드 URL
 *
 * @Sunset() 데코레이터로 특정 라우트 또는 컨트롤러에 적용
 */

import {
  type CallHandler,
  type ExecutionContext,
  Injectable,
  type NestInterceptor,
  SetMetadata,
} from '@nestjs/common';
import type { Reflector } from '@nestjs/core';
import type { FastifyReply } from 'fastify';
import type { Observable } from 'rxjs';
import { tap } from 'rxjs/operators';

export const SUNSET_METADATA_KEY = 'sunset_options';

export interface SunsetOptions {
  /** API 서비스 종료 예정 일시 */
  date: Date;
  /** 마이그레이션 가이드 URL (Link; rel="sunset") */
  migrationUrl?: string;
}

/** 라우트 또는 컨트롤러에 Sunset 메타데이터 부여 */
export const Sunset = (options: SunsetOptions) => SetMetadata(SUNSET_METADATA_KEY, options);

@Injectable()
export class SunsetInterceptor implements NestInterceptor {
  constructor(private readonly reflector: Reflector) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    // 핸들러 → 클래스 순서로 메타데이터 탐색
    const options = this.reflector.getAllAndOverride<SunsetOptions | undefined>(
      SUNSET_METADATA_KEY,
      [context.getHandler(), context.getClass()],
    );

    if (!options) return next.handle();

    const response = context.switchToHttp().getResponse<FastifyReply>();

    return next.handle().pipe(
      tap(() => {
        // RFC 8594 - Sunset 헤더 (RFC 1123 형식)
        void response.header('Sunset', options.date.toUTCString());

        // draft-ietf-httpapi-deprecation-header
        void response.header('Deprecation', 'true');

        // RFC 8288 - Link; rel="sunset" (마이그레이션 가이드)
        if (options.migrationUrl) {
          void response.header('Link', `<${options.migrationUrl}>; rel="sunset"`);
        }
      }),
    );
  }
}
