// =============================================================================
// RFC 9457 Problem Details OpenAPI 스키마 (Swagger용 SSOT)
// @see ProblemDetailsFilter 응답 본문
// =============================================================================
import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

/** Pipe ↔ Filter 검증 줄 파싱과 동일 세 필드 (@see FieldValidationError) */
const FieldValidationErrorSchema = z.object({
  field: z.string(),
  message: z.string(),
  code: z.string(),
});

/** application/problem+json — nowIso 등 다양한 ISO 표현 허용 */
export const ProblemDetailSchema = z
  .object({
    type: z.url(),
    title: z.string(),
    /** RFC 9457 `status`는 HTTP 상태 코드와 동일해야 함 — 문서 샘플러 범위 제한 */
    status: z.number().int().min(400).max(599),
    detail: z.string(),
    instance: z.string(),
    timestamp: z.string(),
    traceId: z.string().optional(),
    errors: z.array(FieldValidationErrorSchema).optional(),
  })
  .meta({ id: 'ProblemDetail' });

export class ProblemDetailDto extends createZodDto(ProblemDetailSchema) {}
