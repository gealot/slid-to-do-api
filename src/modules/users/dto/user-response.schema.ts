import { createZodDto } from 'nestjs-zod';
import { uuidv7 } from 'uuidv7';
import { z } from 'zod';
import { nowIso } from '@/common/utils';
import type { User } from '@/database/schema';
import { userRoleDefinitions, userStatusDefinitions } from '@/database/schema/users.schema';
import { toPublicId } from '@/types/branded';

/** definePgEnum `definitions` → z.enum용 튜플 */
function defsToEnumTuple(values: readonly (readonly [string, string])[]): [string, ...string[]] {
  const literals = values.map(([v]) => v);
  return literals as [string, ...string[]];
}

const ROLE_ENUM_TUPLE = defsToEnumTuple(userRoleDefinitions);
const STATUS_ENUM_TUPLE = defsToEnumTuple(userStatusDefinitions);

/** Swagger Example Value — sampler 가 이메일/날짜를 패턴으로 채워 넣지 않도록 고정 */
export const USER_RESPONSE_OPENAPI_EXAMPLE = {
  id: toPublicId(uuidv7()),
  email: 'test@example.com',
  name: '홍길동',
  displayName: '홍길동',
  username: 'honggildong',
  role: 'user',
  status: 'pending',
  emailVerified: false,
  createdAt: nowIso(),
  updatedAt: nowIso(),
  deletedAt: null,
} as const;

export const UserResponseSchema = z
  .object({
    id: z.uuid(),
    email: z.email(),
    name: z.string().nullable(),
    displayName: z.string().nullable(),
    username: z.string().nullable(),
    role: z.enum(ROLE_ENUM_TUPLE),
    status: z.enum(STATUS_ENUM_TUPLE),
    emailVerified: z.boolean(),
    createdAt: z.iso.datetime(),
    updatedAt: z.iso.datetime(),
    deletedAt: z.iso.datetime().nullable(),
  })
  .meta({
    // OpenAPI: `.meta({ id })`는 cleanupOpenApiDoc에서 스키마 이름을 바꾸는데,
    // @ZodResponse({ type: [UserResponseDto] }) 배열 응답의 $ref는 Dto.Output 이름에 남아
    // UserResponseDto_Output 미해결 오류가 난다. 고정 id 없이 DTO 기반 이름을 쓴다.
    examples: [USER_RESPONSE_OPENAPI_EXAMPLE],
  });

export class UserResponseDto extends createZodDto(UserResponseSchema) {}

/** API 응답으로 직렬화되는 사용자 DTO 타입 (`internal_id` 미포함) */
export type UserResponse = z.infer<typeof UserResponseSchema>;

function toIsoString(value: Date | string): string {
  return value instanceof Date ? value.toISOString() : value;
}

export function mapUserRowToResponse(row: User): UserResponse {
  const deletedAt =
    row.deletedAt === null || row.deletedAt === undefined ? null : toIsoString(row.deletedAt);

  return UserResponseDto.create({
    id: String(row.id),
    email: row.email,
    name: row.name,
    displayName: row.displayName,
    username: row.username,
    role: row.role,
    status: row.status,
    emailVerified: row.emailVerified,
    createdAt: toIsoString(row.createdAt),
    updatedAt: toIsoString(row.updatedAt),
    deletedAt,
  });
}
