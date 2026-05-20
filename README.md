# silksteel-api

슬리드 투두 백엔드 API 서버

## 기술 스택

- NestJS 11 (Fastify) + PostgreSQL 18 + Floci (AWS Emulator)

| 범주           | 기술                                 |
| -------------- | ------------------------------------ |
| 런타임         | Node.js 24                           |
| 프레임워크     | NestJS 11 + Fastify v5               |
| DB             | PostgreSQL 18                        |
| ORM            | Drizzle ORM + postgres.js            |
| AWS 에뮬레이터 | Floci (LocalStack 대체)              |
| 패키지 매니저  | pnpm 11+                             |
| 빌드 도구      | SWC (`nest-cli.json builder: 'swc'`) |
| 린터/포매터    | Biome 2                              |
| 테스트         | Vitest 4 (unit) / Vitest e2e (분리)  |
| 컨테이너       | OrbStack + Docker Compose            |

## 빠른 시작

```bash
# 1. 의존성 설치
pnpm install

# 2. 환경변수 설정
cp .env.example .env.local

# 3. 인프라 시작 (PostgreSQL + Floci)
docker compose up -d

# 4. DB 마이그레이션
pnpm db:generate
pnpm db:migrate

# 5. 시드 데이터 (선택)
pnpm db:seed

# 6. 개발 서버 시작 (로컬, Docker 없이)
pnpm start:dev

# 또는 전체 Docker 환경 (인프라 + API 기동 후 로그 스트리밍)
pnpm start:local
```

## 포트

| 서비스     | 포트 | 설명                                   |
| ---------- | ---- | -------------------------------------- |
| NestJS API | 8000 | `http://localhost:8000/api/v1`         |
| Swagger    | 8000 | `http://localhost:8000/api/docs`       |
| 디버거     | 9229 | VSCode attach                          |
| PostgreSQL | 5432 | -                                      |
| Floci      | 4566 | AWS SDK endpoint                       |
| Adminer    | 8080 | `docker compose --profile tools up -d` |

## 환경변수

`.env.example`을 복사 후 수정:

```
NODE_ENV            development | test | production
PORT                8000
CORS_ORIGINS        콤마 구분 허용 Origin 목록
PROBLEM_DETAILS_TYPE_BASE_URL  RFC 9457 type URI 접두사 (기본: MDN)

DATABASE_URL        postgresql://<user>:<pass>@<host>:<port>/<db>
DATABASE_MAX_CONNECTIONS  10

# Auth / JWT (EdDSA Ed25519) — 키 생성 방법은 .env.example 주석 참고
JWT_ACCESS_PRIVATE_KEY   base64(PKCS8 PEM) — access token 서명용 Ed25519 개인키
JWT_ACCESS_PUBLIC_KEY    base64(SPKI PEM)  — access token 검증용 Ed25519 공개키
JWT_ACCESS_TTL           15m               — access token 만료 (jose 형식)
JWT_REFRESH_TTL_SEC      1209600           — refresh token 만료 (초, 기본 14일)

AWS_REGION          ap-northeast-2
AWS_ACCESS_KEY_ID   test (Floci 로컬) / 실제 키 (프로덕션, 'test' 불허)
AWS_SECRET_ACCESS_KEY  test (Floci 로컬) / 실제 키 (프로덕션, 'test' 불허)
AWS_ENDPOINT_URL    http://localhost:4566 (Floci) / 생략 (AWS 실제)

AWS_S3_UPLOADS_BUCKET        silksteel-uploads
AWS_S3_STATIC_BUCKET         silksteel-static
AWS_SQS_EMAIL_QUEUE_URL      http://localhost:4566/000000000000/...
AWS_SQS_NOTIFICATIONS_QUEUE_URL  http://localhost:4566/000000000000/...
```

## 스크립트 레퍼런스

```bash
# 개발
pnpm start:dev          # 개발 서버 (nest start --watch)
pnpm start:debug        # 원격 디버거 (Docker 컨테이너용)
pnpm start:local        # Docker 전체 환경 기동 + API 로그 스트리밍

# 테스트
pnpm test               # 단위 테스트 (vitest run)
pnpm test:watch         # watch 모드
pnpm test:coverage      # 커버리지 (목표: lines/functions/statements 80%)
pnpm test:e2e           # E2E 테스트 (Docker 기동 상태 필요)

# DB
pnpm db:generate        # 스키마 변경 → 마이그레이션 파일 생성
pnpm db:migrate         # 마이그레이션 실행 + post-migrate 훅
pnpm db:push            # 개발 중 빠른 스키마 적용 (마이그레이션 없이)
pnpm db:studio          # Drizzle Studio (브라우저 DB GUI)
pnpm db:seed            # 개발용 시드 데이터 삽입
pnpm db:enum-comments   # PG enum 코멘트 갱신

# 코드 품질
pnpm lint               # biome check --write src
pnpm format             # biome format --write src

# Docker (환경별)
pnpm docker:up:dev      # 개발 환경 (.env.development)
pnpm docker:up:prod     # 프로덕션 환경 (.env.production)
pnpm stop:local         # 로컬 Docker 환경 종료
```

## Floci (AWS) 확인

```bash
# S3 버킷 목록
aws --endpoint-url http://localhost:4566 s3 ls

# SQS 큐 목록
aws --endpoint-url http://localhost:4566 sqs list-queues

# 메시지 직접 발행 테스트
aws --endpoint-url http://localhost:4566 sqs send-message \
  --queue-url http://localhost:4566/000000000000/silksteel-email-queue \
  --message-body '{"type":"welcome","email":"test@test.com"}'
```

## DB 워크플로우

```bash
pnpm db:generate   # 스키마 변경 → 마이그레이션 파일 생성
pnpm db:migrate    # 마이그레이션 실행
pnpm db:studio     # Drizzle Studio (브라우저 DB GUI)
pnpm db:push       # 개발 중 빠른 스키마 적용 (마이그레이션 없이)
```

## API 규격

- **Base URL**: `http://localhost:8000/api/v1`
- **에러 형식**: RFC 9457 Problem Details (`application/problem+json`)
- **Swagger**: `http://localhost:8000/api/docs` (개발/스테이징 전용)

### 응답 헤더

| 헤더            | 설명                            |
| --------------- | ------------------------------- |
| `ETag`          | 응답 본문 SHA-256 (조건부 요청) |
| `X-Trace-Id`    | 요청 추적 ID                    |
| `X-RateLimit-*` | Rate limit 상태                 |
| `Sunset`        | 지원 종료 예정 엔드포인트 알림  |

## Rate Limiting

| 버킷   | 제한        |
| ------ | ----------- |
| short  | 10회 / 1초  |
| medium | 50회 / 10초 |
| long   | 200회 / 1분 |
