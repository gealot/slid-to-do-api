# 프로젝트 기술 및 기획 문서 저장소 (`@docs`)

이 디렉터리는 슬리드 투두 백엔드 프로젝트의 모든 설계 문서와 참고 자료를 보관합니다.
코드와 함께 버전 관리되어 의사결정 맥락, API 명세, 아키텍처 설계를 코드베이스 안에서 추적할 수 있습니다.

## 디렉터리 구조

```tree
docs/
├── adr/           # 아키텍처 의사결정 기록 (Architecture Decision Records)
├── api/           # API 명세 및 엔드포인트 문서
├── architecture/  # 시스템 아키텍처 설계 문서
├── assets/        # 문서에서 참조하는 이미지, 다이어그램 등 정적 파일
├── database/      # 데이터베이스 스키마 설계 및 ERD
├── prd/           # 제품 요구사항 문서 (Product Requirements Documents)
└── todo/          # 작업 목록, 스프린트 계획, 기술 부채 트래킹
```

## 디렉터리 역할

### `adr/` — 아키텍처 의사결정 기록

주요 기술 선택과 아키텍처 결정을 경량 ADR(Architecture Decision Record) 형식으로 기록합니다.
결정 배경(Context), 선택한 결정(Decision), 검토한 대안(Alternatives), 결과(Consequences)를 구조화해
미래의 팀원이 "왜 이렇게 만들었는가"를 코드 없이 이해할 수 있도록 합니다.

- 새 ADR 작성 시 [`adr/TEMPLATE.md`](adr/TEMPLATE.md)를 복사해 `ADR-NNNN-decision-title.md`로 저장
- 모든 ADR 목록은 [`adr/README.md`](adr/README.md) 인덱스에서 확인

### `api/` — API 명세

REST API 엔드포인트의 요청/응답 스펙, 인증 방식, 에러 코드, 버전 정책을 기술합니다.
Swagger(`/api/docs`)가 자동 생성하는 OpenAPI 스펙의 보완 문서로, 클라이언트 팀과의 계약(Contract) 역할을 합니다.

- 엔드포인트별 사용 예시, curl 샘플, 페이지네이션 규칙 등 Swagger가 담지 못하는 맥락 포함
- Breaking change 발생 시 마이그레이션 가이드 포함

### `architecture/` — 시스템 아키텍처

전체 시스템 구성, 컴포넌트 간 의존 관계, 데이터 흐름, 배포 구조를 설명합니다.
모듈 경계, 레이어 책임(Controller → Service → Repository), AWS 인프라 연동 방식 등
코드 레벨보다 한 단계 위의 시각에서 시스템을 이해하는 데 사용합니다.

- C4 모델(Context → Container → Component → Code) 다이어그램 권장
- 다이어그램 소스 파일(Mermaid, PlantUML 등)도 이 디렉터리에 보관

### `assets/` — 정적 파일

다른 문서(`adr/`, `architecture/`, `prd/` 등)에서 참조하는 이미지, 다이어그램 PNG/SVG, 스크린샷을 보관합니다.
문서 내 이미지는 `../assets/filename.png` 상대 경로로 참조합니다.

- 다이어그램 원본이 있는 경우 편집 가능한 소스 파일도 함께 보관
- 파일명은 참조하는 문서 이름을 접두사로 사용 (예: `architecture-overview.png`)

### `database/` — 데이터베이스 설계

테이블 정의, ERD(Entity-Relationship Diagram), 인덱스 전략, 마이그레이션 정책을 기록합니다.
`src/database/schema/`의 Drizzle 스키마 코드와 병행해, 비기술 직군이나 신규 팀원이
DB 구조를 코드 없이 파악할 수 있는 레퍼런스를 제공합니다.

- 이중 ID 패턴(`internal_id` / `id`), softDelete 컬럼 등 프로젝트 고유 패턴 설명 포함
- 스키마 변경 시 ERD와 함께 업데이트

### `prd/` — 제품 요구사항 문서

기능별 제품 요구사항(PRD), 유저 스토리, 수용 기준(Acceptance Criteria)을 기록합니다.
"무엇을 왜 만드는가"를 정의하는 문서로, 개발 착수 전 팀이 공유해야 할 기능 범위와 제약을 명확히 합니다.

- 파일명: `PRD-NNNN-feature-name.md` (ADR과 동일한 번호 체계)
- 구현 완료 후 실제 동작과 요구사항 간 차이를 주석으로 기록

### `todo/` — 작업 목록 및 기술 부채

스프린트 계획, 기능 백로그, 기술 부채(Tech Debt) 목록을 마크다운 체크리스트로 관리합니다.
GitHub Issues나 Jira를 사용하지 않거나, 코드 레포와 동기화된 경량 작업 관리가 필요할 때 활용합니다.

- `CLAUDE.md`의 MoSCoW 우선순위 목록의 상세 분해 작업을 여기에 기록
- 기술 부채는 발견한 파일·라인 위치와 해결 방향을 함께 명시

## 문서 작성 원칙

- **코드와 함께 커밋**: 기능 구현 PR에 관련 문서 업데이트를 포함한다
- **간결하게**: 문서는 2분 안에 읽을 수 있는 분량을 목표로 한다
- **현재 시제**: "우리는 X를 사용한다" — 미래형이나 조건문을 피한다
- **결정 근거 우선**: What보다 Why를 먼저 설명한다
