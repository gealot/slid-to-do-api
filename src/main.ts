// =============================================================================
// NestJS 11 + Fastify 진입점
// =============================================================================

import helmet from '@fastify/helmet';
import { Logger, VersioningType } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { cleanupOpenApiDoc } from 'nestjs-zod';

import { AppModule } from '@/app.module';
import { ProblemDetailsFilter } from '@/common/filters/problem-details.filter';
import { LoggingInterceptor } from '@/common/interceptors/logging.interceptor';
import { RateLimitHeaderInterceptor } from '@/common/interceptors/rate-limit-header.interceptor';
import { TraceContextInterceptor } from '@/common/interceptors/trace-context.interceptor';
import { AppZodValidationPipe } from '@/common/pipes/zod-validation.pipe';
import type { AppConfig } from '@/config/app.config';

async function bootstrap() {
  // Fastify 어댑터 (Express 대비 약 20-30% 처리량 향상)
  const app = await NestFactory.create<NestFastifyApplication>(
    AppModule,
    new FastifyAdapter({
      logger: false, // NestJS Logger 사용 (pino는 별도 설정)
      trustProxy: true, // 프록시 서버 신뢰 (NestJS 11 기본)
    }),
  );

  const configService = app.get(ConfigService);
  const appConfig = configService.getOrThrow<AppConfig>('app');

  // ─── 전역 설정 ────────────────────────────────────────────────────────────
  // 서버 종료 시 모든 연결 해제
  app.enableShutdownHooks();

  // HTTP 보안 헤더 (helmet)
  // 프로덕션에서는 CSP 활성화, 개발에서는 Swagger UI 스크립트 허용을 위해 비활성화
  await app.register(helmet, {
    contentSecurityPolicy: appConfig.nodeEnv === 'production',
  });

  // URL 버저닝: /api/v1/...
  app.setGlobalPrefix('api');
  app.enableVersioning({ type: VersioningType.URI, defaultVersion: '1' });

  // CORS
  app.enableCors({
    origin: appConfig.corsOrigins,
    credentials: true,
  });

  // Zod 기반 전역 DTO 유효성 검사 (field|message|code → ProblemDetailsFilter errors[])
  app.useGlobalPipes(new AppZodValidationPipe());

  // 전역 예외 필터(RFC 9457 Problem Details 형식으로 에러 응답 통일)
  app.useGlobalFilters(app.get(ProblemDetailsFilter));

  // 전역 인터셉터 (실행 순서: TraceContext → Logging → RateLimitHeader)
  app.useGlobalInterceptors(
    new TraceContextInterceptor(),
    new LoggingInterceptor(),
    new RateLimitHeaderInterceptor(),
  );

  // ─── Swagger (개발/스테이징만) ────────────────────────────────────────────
  if (appConfig.nodeEnv !== 'production') {
    const swaggerConfig = new DocumentBuilder()
      .setTitle('silksteel API')
      .setDescription('silksteel 백엔드 API 문서')
      .setVersion('1.0')
      .setOpenAPIVersion('3.1.0')
      .addBearerAuth()
      .build();

    const document = cleanupOpenApiDoc(SwaggerModule.createDocument(app, swaggerConfig));
    SwaggerModule.setup('api/docs', app, document, {
      swaggerOptions: { persistAuthorization: true },
    });

    Logger.log(`📚 Swagger: http://localhost:${appConfig.port}/api/docs`, 'Bootstrap');
  }

  // ─── 서버 시작 ────────────────────────────────────────────────────────────
  // Fastify는 기본적으로 127.0.0.1 바인딩 → Docker 컨테이너 접근을 위해 0.0.0.0 필수
  await app.listen(appConfig.port, '0.0.0.0');

  Logger.log(`🚀 Server: http://localhost:${appConfig.port}/api/v1`, 'Bootstrap');
  Logger.log(`🌍 ENV: ${appConfig.nodeEnv}`, 'Bootstrap');
}

bootstrap().catch((err) => {
  Logger.error('❌ 부트스트랩 실패', err, 'Bootstrap');
  process.exit(1);
});
