// =============================================================================
// 루트 모듈
// =============================================================================
import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { LoggerModule } from 'nestjs-pino';
import { ZodSerializerInterceptor } from 'nestjs-zod';

import { ProblemDetailsFilter } from '@/common/filters/problem-details.filter';
import { LoggingInterceptor } from '@/common/interceptors/logging.interceptor';
import { TraceContextInterceptor } from '@/common/interceptors/trace-context.interceptor';
import type { AppConfig } from '@/config/app.config';
import { appConfig } from '@/config/app.config';
import { authConfig } from '@/config/auth.config';
import { awsConfig } from '@/config/aws.config';
import { databaseConfig } from '@/config/database.config';
import { validate } from '@/config/env.validation';
import { buildPinoParams, type LoggerConfig, loggerConfig } from '@/config/logger.config';
import { DatabaseModule } from '@/database/database.module';
import { AuthModule } from '@/modules/auth/auth.module';
import { AwsModule } from '@/modules/aws/aws.module';
import { HealthModule } from '@/modules/health/health.module';
import { UsersModule } from '@/modules/users/users.module';

@Module({
  imports: [
    // ── 환경변수 ──────────────────────────────────────────────────────────
    ConfigModule.forRoot({
      isGlobal: true,
      cache: true,
      validate,
      load: [appConfig, authConfig, databaseConfig, awsConfig, loggerConfig],
      envFilePath: ['.env.local', '.env'],
    }),

    // ── 구조화 로깅 (pino) ────────────────────────────────────────────────
    LoggerModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => {
        const { level, probePaths } = configService.getOrThrow<LoggerConfig>('logger');
        const { nodeEnv } = configService.getOrThrow<AppConfig>('app');
        return buildPinoParams(level, nodeEnv, probePaths);
      },
    }),

    // ── Rate Limiting ──────────────────────────────────────────────────────
    ThrottlerModule.forRoot([
      { name: 'short', ttl: 1_000, limit: 10 }, // 1초당 10회
      { name: 'medium', ttl: 10_000, limit: 50 }, // 10초당 50회
      { name: 'long', ttl: 60_000, limit: 200 }, // 1분당 200회
    ]),

    // ── 인프라 ────────────────────────────────────────────────────────────
    DatabaseModule,
    AwsModule,

    // ── 도메인 모듈 ───────────────────────────────────────────────────────
    HealthModule,
    UsersModule,
    AuthModule,
  ],
  providers: [
    ProblemDetailsFilter,
    // Rate limiting: ThrottlerModule.forRoot() 설정을 전역 적용
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_INTERCEPTOR, useClass: ZodSerializerInterceptor },
    { provide: APP_INTERCEPTOR, useClass: TraceContextInterceptor },
    // DI 의존성(PinoLogger)이 있으므로 APP_INTERCEPTOR로 등록
    { provide: APP_INTERCEPTOR, useClass: LoggingInterceptor },
  ],
})
export class AppModule {}
