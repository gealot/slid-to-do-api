// =============================================================================
// Path `:id` — 외부 PublicId (UUIDv7)
// =============================================================================
import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

export const PublicIdParamSchema = z
  .object({
    id: z.uuid(),
  })
  .strict();

/** @Controllers GET/DELETE `:id` */
export class PublicIdParamDto extends createZodDto(PublicIdParamSchema) {}
