// =============================================================================
// 루트 모듈
// =============================================================================
import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { ZodSerializerInterceptor } from 'nestjs-zod';
import { ProblemDetailsFilter } from '@/common/filters/problem-details.filter';
import { appConfig } from '@/config/app.config';
import { authConfig } from '@/config/auth.config';
import { awsConfig } from '@/config/aws.config';
import { databaseConfig } from '@/config/database.config';
import { validate } from '@/config/env.validation';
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
      cache: true, // 환경변수 캐싱으로 반복 접근 최적화
      validate, // Zod 기반 환경변수 검증
      load: [appConfig, authConfig, databaseConfig, awsConfig],
      envFilePath: ['.env.local', '.env'],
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
  ],
})
export class AppModule {}
