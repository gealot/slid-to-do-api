# CLAUDE.md — silksteel-api

## 프로젝트 개요

**NestJS 11 + Fastify + PostgreSQL 18 + Drizzle ORM 기반 REST API 서버**

| 항목           | 값                                                         |
| -------------- | ---------------------------------------------------------- |
| 런타임         | Node.js 24                                                 |
| 프레임워크     | NestJS 11 + Fastify v5                                     |
| DB             | PostgreSQL 18 (postgres.js 드라이버 + Drizzle ORM)         |
| AWS 에뮬레이터 | Floci (LocalStack 호환)                                    |
| 패키지 매니저  | pnpm 11+                                                   |
| 빌드 도구      | SWC (`nest-cli.json builder: 'swc'`, typeCheck: true)      |
| 린터/포매터    | Biome 2                                                    |
| 테스트         | Vitest 4 (unit) + Vitest e2e config 분리                   |
| TypeScript     | 6.0+ (strict: true, module: preserve, bundler)             |
| Auth           | EdDSA(Ed25519) JWT + argon2 + refresh token rotation       |

### 포트

| 서비스           | 포트 |
| ---------------- | ---- |
| API              | 8000 |
| VSCode 디버거    | 9229 |
| PostgreSQL       | 5432 |
| Floci (AWS 에뮬) | 4566 |
| Adminer (선택)   | 8080 |

### 주요 스크립트

```bash
pnpm start:local        # 전체 Docker 환경 기동 + API 로그 스트리밍
pnpm start:dev          # 개발 서버 (nest start --watch)
pnpm start:debug        # 디버그 모드 (Docker 내부 실행용)
pnpm test               # vitest run (단위 테스트)
pnpm test:watch         # watch 모드
pnpm test:e2e           # vitest e2e
pnpm test:coverage      # 커버리지 리포트 (lines/functions/statements 80%)
pnpm db:generate        # drizzle-kit generate (마이그레이션 파일 생성)
pnpm db:migrate         # drizzle-kit migrate + post-migrate 훅
pnpm db:push            # 빠른 스키마 적용 (마이그레이션 없이)
pnpm db:studio          # Drizzle Studio (DB GUI)
pnpm db:enum-comments   # PG enum 코멘트 갱신 (CLI runner)
pnpm db:seed            # 개발용 시드 데이터
pnpm docker:up:dev      # 개발 환경 Docker 기동 (.env.development)
pnpm docker:up:prod     # 프로덕션 환경 Docker 기동 (.env.production)
pnpm lint               # biome check --write src
pnpm format             # biome format --write src
```

---

## 핵심 설계 결정

### 1. 이중 ID 패턴 (Dual ID Pattern)

모든 엔티티에 `internal_id` (BIGINT GENERATED ALWAYS AS IDENTITY, 내부 조인용)와 `id` (UUIDv7, 외부 노출용) 두 개의 ID를 사용한다.
API 응답과 URL 파라미터에는 `id`만 노출하고, JOIN은 `internal_id`로 수행해 성능과 보안을 동시에 확보한다.
`id` 기본값은 앱 레이어(`$default(uuidv7)`)와 DB 네이티브(`default(uuidv7())`) 이중으로 설정해 raw SQL insert도 안전하다.

### 2. Branded Types (타입 안전 ID)

`src/types/branded.ts`의 `InternalId`, `PublicId` branded type으로 컴파일 타임에 ID 혼용을 방지한다.
`toPublicId(str)` 헬퍼로 외부 입력을 명시적으로 변환해야 한다.

### 3. Zod 기반 환경변수 검증 (Fail Fast)

`src/config/env.validation.ts`의 `validate()` 함수가 ConfigModule에 주입되어 앱 시작 시 환경변수를 즉시 검증한다.
`.superRefine()`으로 프로덕션 환경에서 AWS 자격증명 `'test'` 사용을 금지한다.
Joi/class-validator 대신 Zod를 사용해 타입 추론을 런타임과 컴파일 타임에 동시에 확보한다.

### 4. RFC 9457 Problem Details 에러 응답

`ProblemDetailsFilter`가 모든 예외를 `{ type, title, status, detail, instance, timestamp, traceId?, errors? }` 형식으로 통일한다.
Content-Type: `application/problem+json`.
`ProblemDetailsFilter`는 DI로 등록(`@Injectable()`)하고 `AppModule.providers`에 추가한 뒤 `app.get(ProblemDetailsFilter)`으로 가져온다.
공유 로직(`problemDetailTypeUri`, `problemDetailTitle` 등)은 `src/common/swagger/problem-detail.shared.ts`에 SSOT로 집중.

### 5. Drizzle 스키마 SSOT

`src/database/schema/index.ts`가 단일 진실 공급원(SSOT)으로, `drizzle.config.ts`와 앱 코드가 동일 소스를 참조한다.
모든 테이블 정의는 `schema/` 디렉터리에서만 작성한다.

**타임스탬프 헬퍼 구분:**
- `baseTimestamps()` — `created_at`, `updated_at` (Better-Auth 관리 테이블: accounts, sessions, verifications)
- `softDeleteTimestamps()` — `baseTimestamps` + `deleted_at` (앱 도메인 테이블: users)

### 6. SoftDelete 패턴

`timestamps.helper.ts`의 `softDeleteTimestamps`를 spread해 사용한다.
물리 삭제 대신 `deleted_at` 컬럼으로 처리하며, Repository 레이어에서 `isNull(table.deletedAt)` 필터를 기본 적용한다.
Better-Auth가 lifecycle을 관리하는 테이블(accounts, sessions, verifications)은 **물리 삭제**를 사용한다 — `baseTimestamps()`만 적용.

### 7. ConfigService 계층화

`appConfig`, `authConfig`, `databaseConfig`, `awsConfig`를 `registerAs()`로 네임스페이스 분리한 뒤,
서비스/모듈에서 `configService.getOrThrow<T>('namespace')` 타입 안전하게 주입받는다.
`registerAs` 팩토리 내부에서만 `process.env` 직접 접근이 허용된다.

**DI 주의사항:** `@Inject(ConfigService)`와 `import type ConfigService`를 함께 쓰면 TS1361이 발생한다.
`src/common/nest-config-inject-token.ts`의 `CONFIG_SERVICE_TOKEN`과 `InjectedConfigService`를 사용한다.

### 8. 에러 메시지 SSOT

`src/common/errors/messages/` 하위에 도메인별 메시지 상수 객체를 분리해 관리한다.

- `runtime.messages.ts` — `RuntimeMessages`: 런타임 에러 메시지
- `http.messages.ts` — `HttpMessages`: HTTP 응답 관련 메시지
- `auth.messages.ts` — `AuthMessages`: 인증 도메인 메시지
- `codes.ts` — 에러 코드 상수
  `src/common/errors/index.ts`가 re-export SSOT 역할을 한다.

### 9. Temporal API 유틸리티

`src/common/utils/time.ts`가 시간 관련 유틸리티 SSOT다.

- `nowIso()` — ISO 8601 문자열 (Temporal 우선, `Date` fallback)
- `nowDate()` — `Date` 객체
- `nowInstant()` — `Temporal.Instant` (Node.js 26+ 필수)
  `new Date()` 직접 사용 대신 반드시 이 유틸리티를 사용한다.

### 10. HTTP 헤더 인터셉터

전역 등록 인터셉터 (실행 순서: TraceContext → Logging → RateLimitHeader):
1. `TraceContextInterceptor` — `X-Trace-Id` 헤더 주입
2. `LoggingInterceptor` — 요청/응답 로깅
3. `RateLimitHeaderInterceptor` — `RateLimit-*` 헤더 노출 (ThrottlerGuard와 연동)

선택적 적용 (데코레이터/수동 등록):
- `ETagInterceptor` — RFC 9111 ETag + 304 조건부 응답 (GET 전용)
- `SunsetInterceptor` — RFC 8594 Sunset 헤더 (`@Sunset({ date, migrationUrl })` 데코레이터)

### 11. DB CLI Runner

`src/database/cli/index.ts`가 마이그레이션 후 훅 및 DB 유지보수 CLI를 통합 관리한다.
- `post-migrate` — 마이그레이션 직후 자동 실행 (`pnpm db:migrate`가 자동 호출)
- `enum-comments` — PG enum COMMENT 수동 갱신

### 12. JWT 인증 설계

`src/modules/auth/` — EdDSA(Ed25519) JWT + argon2 + refresh token rotation

- **access token** — jose `SignJWT` (stateless, EdDSA 서명, TTL: 15m)
- **refresh token** — `node:crypto.randomBytes(32)` URL-safe base64 (stateful, `sessions` 테이블)
- **rotation** — `POST /auth/refresh` 시 기존 세션 폐기 + 신규 세션 생성을 **트랜잭션 원자적**으로 처리
- **argon2** — credential 인증 비밀번호 해싱 (scrypt 대비 side-channel 저항성)
- **user enumeration 방지** — 사용자 미존재·비밀번호 불일치 모두 동일 메시지

JWT 키는 `base64(PEM)` 형식으로 `.env`에 저장. 키 생성 명령은 `.env.example` 주석 참고.

### 13. Swagger / OpenAPI 3.1.0

- `@ZodResponse` — 성공 응답 스키마 등록
- `@ApiProblemResponses(route, ...statuses)` — RFC 9457 에러 응답 일괄 등록
- `@ApiStandardErrors(route)` — 400, 404, 409, 429, 500 프리셋
- `ProblemDetailDto.Output` — OpenAPI Schema SSOT (`$ref`)
- `example` 고정값은 `.meta({ examples: [...] })`로 Zod 스키마에 인라인 → sampler가 생성한 이상한 값 방지

### 14. Rate Limiting

`ThrottlerModule.forRoot()`에 3개 버킷 설정 + `APP_GUARD: ThrottlerGuard` 전역 등록.
`RateLimitHeaderInterceptor`가 ThrottlerGuard가 설정한 헤더를 IETF draft 표준 헤더(`RateLimit-*`)로 변환.

특정 핸들러에서 제외: `@SkipThrottle()` 데코레이터 사용.

---

## 구현 우선순위 (MoSCoW)

### Must Have (완료)

- [x] `@fastify/helmet` 설치 및 `main.ts` 등록 — HTTP 보안 헤더
- [x] `app.enableShutdownHooks()` — SIGTERM 시 DB 연결 누수 방지
- [x] `dotenv` devDependency 추가
- [x] `tsconfig.json` `strict: true` 활성화
- [x] `ThrottlerGuard` APP_GUARD 등록 — Rate limiting 실제 적용

### Should Have (완료)

- [x] `lefthook` + pre-commit biome 훅 설정
- [x] vitest `coverage.provider: 'v8'` 및 threshold (lines 80%) 설정
- [x] `migrations/` 경로를 루트로 이동
- [x] `tsconfig.json` `module: "preserve"`, `moduleResolution: "bundler"` 변경
- [x] `biome.json` Biome 2 호환 업데이트
- [x] `@swc/core` devDependency 명시
- [x] `biome.json` `noNonNullAssertion: "error"` 설정
- [x] `database.module.ts` process.env 직접 접근 제거 (ConfigService 사용)
- [x] `vitest.config.ts` coverage exclude 경로 정정 (`src/database/migrations/**` → `migrations/**`)
- [x] `vitest.e2e.config.ts` `environment: 'node'` 추가
- [x] `ProblemDetailsFilter` DI injectable 전환
- [x] 프로덕션 AWS 자격증명 'test' 가드 (`superRefine`)
- [x] Auth 모듈 (JWT EdDSA + argon2 + refresh rotation)
- [x] OpenAPI 3.1.0 + `@ZodResponse` + `@ApiProblemResponses`
- [x] `ZodSerializerInterceptor` APP_INTERCEPTOR 등록
- [x] `vitest.config.ts` `oxc: false` 추가 (Vite 8 경고 제거)

### Could Have (다음 스프린트)

- [ ] `uuidv7()` 네이티브 함수 적용 (PG18 지원) — `dualIds.helper.ts` 참고
- [ ] Dockerfile.dev pnpm 버전 고정 (`pnpm@latest` → 구체적 버전)
- [ ] Docker 이미지 버전 고정 (`floci/floci:latest`, `adminer:latest`)
- [ ] `noUncheckedIndexedAccess: true` 추가
- [ ] `ETagInterceptor` 글로벌 등록 검토 (현재 미등록)
- [ ] AuthService / TokenService 단위 테스트 추가
- [ ] tsconfig.test.json 분리 검토

### Won't Have (현 단계)

- class-validator/class-transformer (Zod로 충분)
- 모노레포 패키지 분리 (pnpm-workspace.yaml 준비는 됨)

---

## 코드 작성 규칙

### NEVER

- `any` 타입 사용 금지 — `unknown`으로 받아서 타입 가드로 좁혀라
- `process.env.X` 직접 접근 금지 — `registerAs` 팩토리 내부에서만 예외 허용. 서비스/모듈에서는 반드시 `configService.getOrThrow<T>('namespace')` 사용
- `!` non-null assertion 금지 — `?.` + 예외 처리 또는 Zod parse 사용 (Biome `noNonNullAssertion: "error"`)
- `findById()` 없이 내부 `internalId`를 API에 노출 금지
- 물리 삭제(`DELETE`) 금지 — softDelete 패턴 사용 (Better-Auth 관리 테이블 제외)
- `console.log` 금지 — `Logger.log/warn/error()` 사용
- Repository에서 비즈니스 로직 작성 금지 — DB 쿼리만
- DTO 없이 컨트롤러에서 `@Body() body: any` 수신 금지
- `new Date()` 직접 사용 금지 — `@/common/utils`의 `nowDate()` / `nowIso()` 사용
- 에러 메시지 문자열 리터럴 직접 사용 금지 — `src/common/errors/messages/` SSOT 상수 사용
- `InternalId`를 API 응답/URL에 노출 금지 — `PublicId`(`id` 컬럼)만 사용
- `@Inject(ConfigService)` + `import type ConfigService` 혼용 금지 — `CONFIG_SERVICE_TOKEN` + `InjectedConfigService` 사용

### ALWAYS

- 새 테이블 스키마에 `softDeleteTimestamps` 스프레드 포함 (Better-Auth 관리 테이블은 `baseTimestamps`)
- Repository 조회 쿼리에 `isNull(table.deletedAt)` 필터 기본 적용 (softDelete 테이블만)
- 새 모듈에 `@ApiTags()` + `@ApiOperation()` Swagger 데코레이터 추가
- 성공 응답에 `@ZodResponse(...)`, 에러 응답에 `@ApiProblemResponses(route, ...statuses)` 추가
- ConfigService 타입: `configService.getOrThrow<T>('key')` 패턴
- 에러 응답은 NestJS 예외 클래스(`NotFoundException`, `ConflictException` 등)만 사용
- 테스트 파일 위치: `*.spec.ts` (단위), `*.e2e-spec.ts` (E2E)
- DTO는 `nestjs-zod`의 `createZodDto()` 패턴 사용 (class-validator 금지)
- 경로 별칭 `@/` 사용 (`tsconfig.json` `paths: { "@/*": ["./src/*"] }`)
- 외부 입력 ID는 `PublicIdParamDto` 또는 `toPublicId(id)` 변환 후 사용
- Swagger Example Value에 고정값 지정 — `.meta({ examples: [{...}] })` (sampler 패턴 방지)

---

## 디렉터리 구조

```
slid-to-do-api/
├── src/
│   ├── main.ts                         # 진입점: Fastify, helmet, CORS, Pipe, Swagger
│   ├── app.module.ts                   # 루트 모듈: Config, Throttler(APP_GUARD), DB, AWS
│   ├── types/
│   │   └── branded.ts                  # InternalId / PublicId branded types
│   ├── config/
│   │   ├── app.config.ts               # 앱 설정 (port, cors, nodeEnv, problemDetailsTypeBaseUrl)
│   │   ├── auth.config.ts              # JWT 설정 (Ed25519 PEM, TTL)
│   │   ├── database.config.ts          # DB 설정 (url, maxConnections)
│   │   ├── aws.config.ts               # AWS 설정 (region, endpoint, buckets, queues)
│   │   ├── env.validation.ts           # Zod 환경변수 검증 스키마 (production guard 포함)
│   │   └── load-env.ts                 # drizzle-kit / tsx CLI용 dotenv 로더
│   ├── common/
│   │   ├── nest-config-inject-token.ts # ConfigService DI 토큰 (TS1361 회피)
│   │   ├── errors/
│   │   │   ├── index.ts                # 에러 메시지 SSOT re-export
│   │   │   ├── codes.ts                # 에러 코드 상수
│   │   │   ├── validation-errors.ts    # Zod 유효성 에러 파싱
│   │   │   └── messages/
│   │   │       ├── runtime.messages.ts # RuntimeMessages
│   │   │       ├── http.messages.ts    # HttpMessages
│   │   │       └── auth.messages.ts    # AuthMessages
│   │   ├── filters/
│   │   │   └── problem-details.filter.ts  # RFC 9457 에러 응답 (Injectable)
│   │   ├── interceptors/
│   │   │   ├── logging.interceptor.ts
│   │   │   ├── rate-limit-header.interceptor.ts  # RateLimit-* 헤더 (ThrottlerGuard 연동)
│   │   │   ├── trace-context.interceptor.ts
│   │   │   ├── etag.interceptor.ts     # RFC 9111 ETag (선택적 적용)
│   │   │   └── sunset.interceptor.ts   # RFC 8594 Sunset (@Sunset 데코레이터)
│   │   ├── pipes/
│   │   │   └── zod-validation.pipe.ts  # 전역 Zod ValidationPipe
│   │   ├── swagger/
│   │   │   ├── index.ts                # re-export
│   │   │   ├── problem-detail.schema.ts   # ProblemDetailDto (OpenAPI Schema SSOT)
│   │   │   ├── problem-detail.shared.ts   # slug/title/type URI 공유 로직
│   │   │   ├── public-id-param.schema.ts  # PublicIdParamDto (:id 파라미터)
│   │   │   ├── health-response.schema.ts  # 헬스체크 응답 스키마
│   │   │   └── decorators/
│   │   │       └── api-problem-responses.decorator.ts  # @ApiProblemResponses / @ApiStandardErrors
│   │   └── utils/
│   │       ├── index.ts                # 유틸리티 SSOT re-export
│   │       └── time.ts                 # nowIso / nowDate / nowInstant
│   ├── database/
│   │   ├── database.module.ts          # postgres.js + Drizzle 프로바이더 (Global)
│   │   ├── database.token.ts           # DB 주입 토큰 (Symbol)
│   │   ├── drizzle.service.ts          # ping(), transaction() 헬퍼
│   │   ├── cli/
│   │   │   ├── index.ts                # CLI runner (post-migrate, enum-comments)
│   │   │   ├── apply-enum-comments.ts  # enum COMMENT 갱신 로직
│   │   │   └── post-migrate.ts         # 마이그레이션 후 훅
│   │   ├── schema/
│   │   │   ├── index.ts                # 스키마 SSOT re-export
│   │   │   ├── users.schema.ts         # users 테이블 (softDelete)
│   │   │   ├── accounts.schema.ts      # accounts 테이블 (Better-Auth, baseTimestamps)
│   │   │   ├── sessions.schema.ts      # sessions 테이블 (Better-Auth, baseTimestamps)
│   │   │   ├── verifications.schema.ts # verifications 테이블 (Better-Auth, baseTimestamps)
│   │   │   ├── helpers/
│   │   │   │   ├── index.ts
│   │   │   │   ├── dual-ids.helper.ts  # dualIds() — BIGINT PK + UUIDv7 UK
│   │   │   │   ├── timestamps.helper.ts # baseTimestamps / softDeleteTimestamps / TIMESTAMP_OPTIONS
│   │   │   │   └── pg-enum.helper.ts   # definePgEnum() — enum + comment SSOT
│   │   │   └── utils/
│   │   │       ├── index.ts
│   │   │       └── pg-enum-comments.ts # enum COMMENT SQL 생성 유틸
│   │   └── seeds/
│   │       └── index.ts                # 개발용 시드 데이터
│   └── modules/
│       ├── health/
│       │   ├── health.controller.ts    # GET /health, GET /health/ready
│       │   ├── health.module.ts
│       │   └── health.e2e-spec.ts
│       ├── auth/                       # 인증 도메인 (JWT + argon2)
│       │   ├── auth.controller.ts      # POST /auth/{signup,login,refresh,logout}
│       │   ├── auth.service.ts         # 비즈니스 로직 (signup/login/refresh/logout)
│       │   ├── auth.repository.ts      # accounts·sessions DB 접근
│       │   ├── token.service.ts        # JWT 서명·refresh 토큰 생성
│       │   ├── auth.module.ts
│       │   └── dto/
│       │       ├── signup.dto.ts       # SignupDto (Zod)
│       │       ├── login.dto.ts        # LoginDto (Zod)
│       │       ├── refresh.dto.ts      # RefreshTokenDto (Zod)
│       │       └── auth-response.schema.ts  # AuthResultDto / AuthTokensDto
│       ├── users/
│       │   ├── dto/
│       │   │   ├── create-user.dto.ts  # Zod 기반 생성 DTO
│       │   │   └── user-response.schema.ts  # UserResponseDto + mapUserRowToResponse
│       │   ├── users.controller.ts
│       │   ├── users.service.ts
│       │   ├── users.service.spec.ts
│       │   ├── users.repository.ts
│       │   └── users.module.ts
│       └── aws/
│           ├── aws.module.ts           # S3 + SQS + SNS + SecretsManager 클라이언트
│           ├── aws.token.ts
│           ├── s3.service.ts
│           └── sqs.service.ts
├── migrations/                         # drizzle-kit 생성 SQL (루트 위치)
├── docker/
│   ├── postgres/init/                  # PostgreSQL 초기화 SQL
│   └── floci/init/                     # Floci 리소스 초기화 sh
├── docker-compose.yml                  # postgres + floci + api + adminer(선택)
├── Dockerfile.dev                      # 개발용 이미지 (hot-reload + debugger)
├── drizzle.config.ts                   # Drizzle Kit 설정
├── lefthook.yml                        # pre-commit biome 훅
├── vitest.config.ts                    # 단위 테스트 설정
├── vitest.e2e.config.ts                # E2E 테스트 설정
├── biome.json                          # 린터/포매터 규칙 (Biome 2, overrides 포함)
├── nest-cli.json                       # SWC 빌더, typeCheck: true
├── tsconfig.json                       # 컴파일러 옵션 (@/* 경로 별칭 포함, spec 포함)
├── tsconfig.build.json                 # 빌드 전용 (dist 출력, spec 제외)
└── .env.example                        # 환경변수 템플릿 (키 생성 명령 포함)
```

---

## 자주 쓰는 명령어

```bash
# 로컬 개발 (Docker 없이)
cp .env.example .env.local
pnpm install
pnpm start:dev

# Docker 풀스택 기동
pnpm start:local
docker compose logs -f api

# JWT Ed25519 키 생성 (처음 한 번만, .env.example 주석 참고)
node -e "const c=require('node:crypto'),{privateKey:pk,publicKey:pub}=c.generateKeyPairSync('ed25519',{privateKeyEncoding:{type:'pkcs8',format:'pem'},publicKeyEncoding:{type:'spki',format:'pem'}});console.log('JWT_ACCESS_PRIVATE_KEY='+Buffer.from(pk).toString('base64'));console.log('JWT_ACCESS_PUBLIC_KEY='+Buffer.from(pub).toString('base64'))"

# 마이그레이션
pnpm db:generate      # 스키마 변경 후 마이그레이션 파일 생성
pnpm db:migrate       # 마이그레이션 실행 (post-migrate 자동 포함)
pnpm db:studio        # DB GUI (브라우저)
pnpm db:push          # 개발 중 빠른 스키마 적용

# 테스트
pnpm test             # 단위 테스트
pnpm test:watch       # watch 모드
pnpm test:coverage    # 커버리지 (목표: lines 80%)
pnpm test:e2e         # E2E (Docker 기동 상태 필요)

# 코드 품질
pnpm lint             # biome check + fix
pnpm format           # biome format

# Floci AWS 리소스 확인 (로컬)
aws --endpoint-url http://localhost:4566 s3 ls
aws --endpoint-url http://localhost:4566 sqs list-queues

# DB CLI 직접 실행
pnpm db:run post-migrate      # post-migrate 훅 단독 실행
pnpm db:run enum-comments     # enum COMMENT 갱신
```
