// =============================================================================
// NestJS 11 + Fastify 진입점
// =============================================================================

import helmet from '@fastify/helmet';
import { VersioningType } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { Logger } from 'nestjs-pino';
import { cleanupOpenApiDoc } from 'nestjs-zod';

import { AppModule } from '@/app.module';
import { ProblemDetailsFilter } from '@/common/filters/problem-details.filter';
import { RateLimitHeaderInterceptor } from '@/common/interceptors/rate-limit-header.interceptor';
import { TraceContextInterceptor } from '@/common/interceptors/trace-context.interceptor';
import { AppZodValidationPipe } from '@/common/pipes/zod-validation.pipe';
import type { AppConfig } from '@/config/app.config';

async function bootstrap() {
  // Fastify 어댑터 (Express 대비 약 20-30% 처리량 향상)
  // logger: false — nestjs-pino의 LoggerModule이 pino 로깅을 담당
  const app = await NestFactory.create<NestFastifyApplication>(
    AppModule,
    new FastifyAdapter({
      logger: false,
      trustProxy: true,
    }),
    { bufferLogs: true }, // 부트스트랩 로그를 pino 준비 후 flush
  );

  // pino를 NestJS 기본 로거로 대체 (모든 Logger.log/warn/error 가 pino 경유)
  app.useLogger(app.get(Logger));

  const configService = app.get(ConfigService);
  const appConfig = configService.getOrThrow<AppConfig>('app');

  // ─── 전역 설정 ────────────────────────────────────────────────────────────
  app.enableShutdownHooks();

  await app.register(helmet, {
    contentSecurityPolicy: appConfig.nodeEnv === 'production',
  });

  app.setGlobalPrefix('api');
  app.enableVersioning({ type: VersioningType.URI, defaultVersion: '1' });

  app.enableCors({
    origin: appConfig.corsOrigins,
    credentials: true,
  });

  app.useGlobalPipes(new AppZodValidationPipe());
  app.useGlobalFilters(app.get(ProblemDetailsFilter));

  // LoggingInterceptor는 APP_INTERCEPTOR(DI)로 등록 — PinoLogger 주입 필요
  app.useGlobalInterceptors(new TraceContextInterceptor(), new RateLimitHeaderInterceptor());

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
  }

  // ─── 서버 시작 ────────────────────────────────────────────────────────────
  // Fastify는 기본적으로 127.0.0.1 바인딩 → Docker 컨테이너 접근을 위해 0.0.0.0 필수
  await app.listen(appConfig.port, '0.0.0.0');

  const logger = app.get(Logger);
  logger.log(`Server running on http://localhost:${appConfig.port}/api/v1`, 'Bootstrap');
  logger.log(`ENV: ${appConfig.nodeEnv}`, 'Bootstrap');

  if (appConfig.nodeEnv !== 'production') {
    logger.log(`Swagger: http://localhost:${appConfig.port}/api/docs`, 'Bootstrap');
  }
}

bootstrap().catch((err) => {
  process.stderr.write(`Bootstrap failed: ${String(err)}\n`);
  process.exit(1);
});
