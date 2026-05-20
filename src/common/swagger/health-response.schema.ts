// =============================================================================
// Health 엔드포인트 응답 Zod 스키마 (Swagger + Zod serializer)
// =============================================================================
import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

export const HealthLivenessSchema = z
  .object({
    status: z.literal('ok'),
    timestamp: z.string(),
  })
  .meta({ id: 'HealthLiveness' });

export class HealthLivenessDto extends createZodDto(HealthLivenessSchema) {}

export const HealthReadinessSchema = z
  .object({
    status: z.enum(['ok', 'degraded']),
    checks: z.object({
      database: z.enum(['up', 'down']),
    }),
    timestamp: z.string(),
  })
  .meta({ id: 'HealthReadiness' });

export class HealthReadinessDto extends createZodDto(HealthReadinessSchema) {}
