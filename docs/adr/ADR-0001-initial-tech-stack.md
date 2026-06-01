# ADR-0001: 프로젝트 초기 풀스택 기술 스택 선정

**Date**: 2026-05-20
**Status**: accepted
**Authors**: @gealot, @heyimcsy
**Issue/PR (관련 이슈/PR)**: 없음

## Context

슬리드 투두의 백엔드 API 서버를 새로 구축합니다. Node.js 생태계를 기반으로 하되, 높은 처리량과 낮은 지연 시간, 타입 안전성, 장기 유지보수성을 동시에 확보해야 합니다. 인증(JWT), 파일 스토리지(S3), 메시징(SQS) 등 다양한 인프라 요소가 필요하며, 로컬 개발 환경에서도 AWS 서비스를 에뮬레이션합니다. 팀은 TypeScript 중심의 풀스택 개발 경험을 갖추고 있으며, 빠른 초기 개발 속도와 운영 안정성을 모두 요구합니다.

## Decision

NestJS 11 + Fastify v5 + PostgreSQL 18 + Drizzle ORM 조합을 핵심 스택으로 채택한다. 런타임은 Node.js 24, 언어는 TypeScript 6(strict), 패키지 매니저는 pnpm 11, 빌드 도구는 SWC, 린터/포매터는 Biome 2, 테스트는 Vitest 4를 사용한다. 로컬 AWS 에뮬레이션은 Floci(LocalStack 호환)로 처리하기로 하였습니다.

## Alternatives Considered

### Alternative 1: Express + Prisma

- **Pros**: 생태계가 넓고 레퍼런스가 풍부함; Prisma의 타입 안전 쿼리 빌더와 마이그레이션 경험이 우수함
- **Cons**: Express는 미들웨어 스택 기반으로 Fastify 대비 처리량이 낮음; NestJS 없이 직접 구조를 설계해야 하므로 대규모 코드베이스에서 일관성 유지 비용이 큼; Prisma는 복잡한 쿼리에서 raw SQL 이탈 빈도가 높고 쿼리 커스텀이 제한됨
- **Why not**: 높은 처리량 요구사항과 NestJS의 모듈/DI 시스템이 제공하는 구조적 이점을 포기하기 어려움

### Alternative 2: NestJS + Express + TypeORM

- **Pros**: NestJS 공식 문서의 기본 조합; TypeORM은 데코레이터 기반 스키마 정의로 NestJS와 자연스럽게 통합됨
- **Cons**: Express는 Fastify 대비 처리량 낮음; TypeORM은 복잡한 관계 쿼리에서 N+1 문제가 발생하기 쉽고, TypeScript 타입 추론이 Drizzle 대비 약함; 런타임 검증을 위해 class-validator/class-transformer 의존성이 강제됨
- **Why not**: 처리량 및 타입 안전성 측면에서 Fastify + Drizzle 조합이 우위이며, drizzle-zod를 통해 Zod 기반 검증 파이프라인으로 통일성과 DX 향상

### Alternative 3: Hono + Drizzle (프레임워크리스 경량 접근)

- **Pros**: 매우 낮은 오버헤드; Edge Runtime 지원; Drizzle 연동이 자연스러움
- **Cons**: NestJS의 모듈/Guard/Interceptor/Pipe 같은 엔터프라이즈 레이어가 없어 직접 설계해야 함; Swagger/OpenAPI 통합에 추가 작업 필요; DI 컨테이너 부재로 테스트 격리 비용 증가
- **Why not**: 팀 규모와 기능 복잡도를 고려할 때 프레임워크의 구조적 보호막이 필요함

### Alternative 4: LocalStack (AWS 에뮬레이터)

- **Pros**: 가장 널리 쓰이는 AWS 에뮬레이터; 공식 문서와 커뮤니티 지원 풍부
- **Cons**: 무거운 컨테이너 이미지; 무료 티어 기능 제한; 로컬 개발 환경에서 리소스 소비가 큼; 최근 기능 동결 및 Deprecated 에정됨
- **Why not**: Floci가 LocalStack 호환 API를 제공하면서 더 경량이고 로컬 개발 목적에 충분함

## Consequences

### Positive

- Fastify v5의 높은 처리량(Express 대비 약 2~3배)으로 API 레이턴시 확보
- NestJS의 모듈/DI/Guard/Interceptor/Pipe 구조로 도메인 간 경계가 명확해지고 테스트 격리가 용이함
- Drizzle ORM은 SQL에 가까운 타입 안전 쿼리를 제공하며, 마이그레이션 파일이 순수 SQL이어서 DB 변경 이력 추적이 쉬움
- Zod 단일 검증 레이어(DTO + 환경변수 + 응답 직렬화)로 class-validator/class-transformer 의존성 제거
- Biome 2 단일 도구로 ESLint + Prettier를 대체해 툴체인 복잡도 감소
- Vitest는 ESM 네이티브 지원과 빠른 실행 속도로 테스트 피드백 루프 단축
- pnpm의 엄격한 의존성 격리로 유령 의존성(phantom dependency) 문제 방지

### Negative

- NestJS + Fastify 조합은 NestJS 기본 Express 어댑터와 달리 일부 서드파티 미들웨어 호환성을 직접 검증해야 함
- Drizzle은 Prisma에 비해 마이그레이션 자동화 수준이 낮아 스키마 변경 시 `drizzle-kit generate` → `migrate` 두 단계를 수동으로 실행해야 함
- TypeScript 6 + `module: preserve` 설정은 일부 오래된 라이브러리와 타입 충돌이 발생할 수 있음
- Biome 2는 ESLint 플러그인 생태계를 완전히 대체하지 못하므로 특수 린트 규칙이 필요할 경우 별도 대응이 필요함

### Risks & Mitigation

- **Drizzle ORM 성숙도**: Prisma 대비 생태계가 작아 엣지 케이스에서 이슈 발생 가능 → 복잡한 쿼리는 `sql` 태그 raw SQL로 우회하고, 릴리스 노트를 주기적으로 모니터링
- **Floci 장기 지원 불확실성**: 소규모 프로젝트이므로 메이저 업데이트 공백이 생길 수 있음 → AWS SDK 추상화 레이어(`aws.module.ts`)를 유지해 LocalStack으로 교체 가능하도록 설계
- **TypeScript 6 breaking changes**: 아직 초기 버전이므로 컴파일러 버그 가능성 존재 → SWC 빌드를 병행해 tsc 컴파일러 의존도를 낮추고, `typeCheck: true`로 타입 검사와 트랜스파일을 분리

### Follow-ups

- [ ] On-premise 환경에서 dev, prod를 운영할 것이므로 보안을 고려하여 Github Actions 등 CI/CD 구성 필요
