import { isNull, sql } from 'drizzle-orm';
import { boolean, index, pgTable, text, uniqueIndex } from 'drizzle-orm/pg-core';

import { definePgEnum, dualIds, softDeleteTimestamps } from './helpers';

const userRole = definePgEnum('user_role', [
  ['user', '일반 사용자'],
  ['manager', '팀/그룹 관리자 (팀/그룹 내 권한 관리)'],
  ['admin', '최고 관리자 (시스템 관리자)'],
] as const);

export const userRoleDefinitions = userRole.definitions;
export type UserRole = (typeof userRoleDefinitions)[number][0];
export const userRoles = userRole.labels;
export const userRoleEnum = userRole.enum;
export const userRoleEnumComment = userRole.comment;
export const userRoleEnumCommentSql = userRole.commentSql;

const userStatus = definePgEnum('user_status', [
  ['pending', '가입 대기 (이메일/인증 미완료)'],
  ['active', '활성화 (정상 이용 중)'],
  ['suspended', '정지/제재 (운영자에 의한 차단)'],
  ['deleted', '탈퇴 (소프트 딜리트 상태)'],
] as const);

export const userStatusDefinitions = userStatus.definitions;
export type UserStatus = (typeof userStatusDefinitions)[number][0];
export const userStatuses = userStatus.labels;
export const userStatusEnum = userStatus.enum;
export const userStatusEnumComment = userStatus.comment;
export const userStatusEnumCommentSql = userStatus.commentSql;

/** @see src/database/schema/pg-enum-comments.ts */
export const userPgEnumComments = [userRoleEnumComment, userStatusEnumComment] as const;
export const userPgEnumCommentSql = [userRoleEnumCommentSql, userStatusEnumCommentSql] as const;

/**
 * Users 테이블 스키마
 */
export const users = pgTable(
  'users',
  {
    // ── ID 전략 (Dual ID Pattern) ──────────────────────────────────────────
    ...dualIds(),

    // ── 기본 필드 ──────────────────────────────────────────────────────────
    /**
     * Email
     */
    email: text('email').notNull(),
    /**
     * better-auth 예약 필드(Better-Auth 고유 필드, 이름/타입 변경 금지)
     * - better-auth가 관리하는 Provider 제공 이름
     * - 이름/타입 변경 금지
     * - NULL이면 앱 레이어에서 name으로 fallback
     */
    name: text('name'),
    /**
     * 사용자가 직접 설정한 표시 이름
     * - NULL이면 앱 레이어에서 name으로 fallback
     * - 고유성 없음 (동일 displayName 허용)
     * - UI에 표시되는 최우선 이름
     */
    displayName: text('display_name'),

    /**
     * URL-safe 고유 핸들 (@username)
     * - 프로필 URL, @멘션에 사용: /users/:username
     * - GitHub OAuth 시 login으로 자동 제안
     * - 소문자 + 숫자 + 하이픈만 허용 (앱 레이어 검증)
     * - NULL 허용: 온보딩 완료 전 미설정 상태
     */
    username: text('username'),

    /**
     * 실명(PII 스키마는 별도 테이블에 분리하여 관리해야 함, 여기서는 다루지 않는다)
     */
    // legalName: text('legal_name'),

    role: userRoleEnum('role').default('user').notNull(),
    /**
     * 계정 상태 (Better Auth 온보딩·제재·배치용)
     * - pending: 가입/이메일 인증 미완료
     * - active: 정상 이용
     * - suspended: 운영자 제재
     * - deleted: soft delete 시 앱 레이어에서 동기화 (deleted_at SSOT)
     */
    status: userStatusEnum('status').default('pending').notNull(),

    /**
     * Email Verified
     * - 이메일 인증 여부
     * - better-auth 고유 필드
     * - 이름/타입 변경 금지
     * - default: false
     */
    emailVerified: boolean('email_verified').default(false).notNull(),

    // ── 타임스탬프 ────────────────────────────────────────────────────────
    ...softDeleteTimestamps(),
  },
  (table) => [
    // id — dualIds().unique()가 담당 (users_id_idx 중복 제거)
    // soft-deleted row 제외 — 탈퇴 후 동일 email/username 재가입 허용
    uniqueIndex('users_email_active_idx').on(table.email).where(isNull(table.deletedAt)),
    uniqueIndex('users_username_active_idx').on(table.username).where(isNull(table.deletedAt)),
    // active user 목록 pagination (findAll + ORDER BY created_at)
    index('users_active_created_at_idx').on(table.createdAt).where(isNull(table.deletedAt)),
    // admin role 필터 + 정렬
    index('users_active_role_created_at_idx')
      .on(table.role, table.createdAt)
      .where(isNull(table.deletedAt)),
    // Better Auth onboarding 배치 (pending + created_at)
    index('users_pending_created_at_idx')
      .on(table.createdAt)
      .where(sql`${table.deletedAt} is null and ${table.status} = 'pending'`),
  ],
);

// Drizzle 추론 타입
export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;
