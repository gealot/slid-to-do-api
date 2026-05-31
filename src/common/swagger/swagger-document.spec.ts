import 'reflect-metadata';

import { VersioningType } from '@nestjs/common';
import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { Test } from '@nestjs/testing';
import { cleanupOpenApiDoc } from 'nestjs-zod';
import { beforeAll, describe, expect, it, vi } from 'vitest';

import { DrizzleService } from '@/database/drizzle.service';
import { HealthController } from '@/modules/health/health.controller';
import { UsersController } from '@/modules/users/users.controller';
import { UsersService } from '@/modules/users/users.service';

/** components.schemas 값은 `$ref` 레퍼런스일 수 있어 `examples` 접근 전에 분기한다 */
function examplesFromInlineSchema(schema: unknown): unknown[] | undefined {
  if (!schema || typeof schema !== 'object') return undefined;
  if ('$ref' in schema) return undefined;
  const candidates = 'examples' in schema ? (schema as { examples?: unknown }).examples : undefined;
  return Array.isArray(candidates) ? candidates : undefined;
}

function problemDetailExampleFromMedia(media: unknown): Record<string, unknown> | undefined {
  if (!media || typeof media !== 'object') return undefined;
  const m = media as Record<string, unknown>;
  const top = m.example;
  if (top && typeof top === 'object') return top as Record<string, unknown>;
  const schema = m.schema;
  if (schema && typeof schema === 'object') {
    const nested = (schema as { example?: unknown }).example;
    if (nested && typeof nested === 'object') return nested as Record<string, unknown>;
  }
  return undefined;
}

function problemDetailMediaExample(
  paths: Record<string, unknown>,
  pathKey: string,
  method: string,
  statusCode: string,
): Record<string, unknown> | undefined {
  const pathItem = paths[pathKey];
  if (!pathItem || typeof pathItem !== 'object') return undefined;
  const op = (pathItem as Record<string, unknown>)[method];
  if (!op || typeof op !== 'object') return undefined;
  const responses = (op as Record<string, unknown>).responses;
  if (!responses || typeof responses !== 'object') return undefined;
  const response = (responses as Record<string, unknown>)[statusCode];
  if (!response || typeof response !== 'object') return undefined;
  const content = (response as Record<string, unknown>).content;
  if (!content || typeof content !== 'object') return undefined;
  const media = (content as Record<string, unknown>)['application/problem+json'];
  return problemDetailExampleFromMedia(media);
}

describe('OpenAPI 문서(zod/swagger)', () => {
  let document: ReturnType<typeof cleanupOpenApiDoc>;

  beforeAll(async () => {
    const mockUsersService = {
      findAll: vi.fn(),
      findOne: vi.fn(),
      create: vi.fn(),
      remove: vi.fn(),
    };

    const mockDrizzle = {
      ping: vi.fn(() => Promise.resolve(true)),
      db: {},
      transaction: vi.fn(),
      onModuleDestroy: vi.fn(),
    };

    const moduleFixture = await Test.createTestingModule({
      controllers: [UsersController, HealthController],
      providers: [
        { provide: UsersService, useValue: mockUsersService },
        { provide: DrizzleService, useValue: mockDrizzle },
      ],
    }).compile();

    const app = moduleFixture.createNestApplication<NestFastifyApplication>(
      new FastifyAdapter({ logger: false }),
    );

    await app.init();
    app.setGlobalPrefix('api');
    app.enableVersioning({ type: VersioningType.URI, defaultVersion: '1' });

    const swaggerConfig = new DocumentBuilder()
      .setTitle('t')
      .setVersion('1')
      .setOpenAPIVersion('3.1.0')
      .build();

    document = cleanupOpenApiDoc(SwaggerModule.createDocument(app, swaggerConfig), {
      version: '3.1',
    });

    await app.close();
  });

  it('UserResponseDto·ProblemDetail output 스키마가 components 에 등록된다', () => {
    const schemas = document.components?.schemas;
    expect(schemas?.UserResponseDto_Output).toBeTruthy();
    expect(schemas?.ProblemDetail_Output ?? schemas?.ProblemDetail).toBeTruthy();
    expect(schemas?.HealthLiveness_Output ?? schemas?.HealthLiveness).toBeTruthy();
  });

  it('UserResponseDto 스키마 Example에 문서화된 예시가 있다', () => {
    const schemas = document.components?.schemas ?? {};
    const userOut = schemas.UserResponseDto_Output;
    const example = examplesFromInlineSchema(userOut)?.[0] as Record<string, unknown> | undefined;
    expect(example?.email).toBe('test@example.com');
    expect(typeof example?.createdAt).toBe('string');
    expect(String(example?.createdAt)).toMatch(/^\d{4}-\d{2}-\d{2}T/);
    expect(example?.deletedAt).toBeNull();
  });

  it('POST /users 요청 본문 스키마에 고정 예시가 있다', () => {
    const schemas = document.components?.schemas ?? {};
    const bodySchema = schemas.CreateUserDto;
    expect(bodySchema).toBeTruthy();
    const example = examplesFromInlineSchema(bodySchema)?.[0] as
      | Record<string, unknown>
      | undefined;
    expect(example?.email).toBe('test@example.com');
  });

  it('각 Problem 응답 Example 의 status 가 해당 HTTP 코드와 같다', () => {
    const paths = document.paths ?? {};
    expect(problemDetailMediaExample(paths, '/api/v1/users/{id}', 'get', '404')?.status).toBe(404);
    expect(problemDetailMediaExample(paths, '/api/v1/users/{id}', 'delete', '404')?.status).toBe(
      404,
    );
    expect(problemDetailMediaExample(paths, '/api/v1/users', 'get', '404')?.status).toBe(404);
    expect(problemDetailMediaExample(paths, '/api/v1/users', 'post', '400')?.status).toBe(400);
    expect(problemDetailMediaExample(paths, '/api/v1/users', 'post', '409')?.status).toBe(409);
  });

  it('각 Problem 응답 Example 의 instance 가 METHOD + OpenAPI path 와 같다', () => {
    const paths = document.paths ?? {};
    expect(problemDetailMediaExample(paths, '/api/v1/users/{id}', 'get', '404')?.instance).toBe(
      'GET /api/v1/users/{id}',
    );
    expect(problemDetailMediaExample(paths, '/api/v1/users/{id}', 'delete', '404')?.instance).toBe(
      'DELETE /api/v1/users/{id}',
    );
    expect(problemDetailMediaExample(paths, '/api/v1/users', 'get', '404')?.instance).toBe(
      'GET /api/v1/users',
    );
    expect(problemDetailMediaExample(paths, '/api/v1/users', 'post', '400')?.instance).toBe(
      'POST /api/v1/users',
    );
    expect(problemDetailMediaExample(paths, '/api/v1/users', 'post', '409')?.instance).toBe(
      'POST /api/v1/users',
    );
  });

  it('버전 접두 포함 users·health 경로가 문서화된다', () => {
    const paths = document.paths ?? {};
    const pathKeys = Object.keys(paths).join('\n');
    expect(pathKeys).toContain('/api/v1/users');
    expect(pathKeys).toContain('/api/v1/users/{id}');
    expect(pathKeys).toContain('/api/v1/health');
    expect(pathKeys).toContain('/api/v1/health/ready');
  });
});
