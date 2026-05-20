import { BadRequestException } from '@nestjs/common';
import { createZodValidationPipe, type ZodValidationPipe } from 'nestjs-zod';

import { formatZodIssuesToValidationLines } from '@/common/errors/validation-errors';

/**
 * Zod 기반 전역 DTO 유효성 검사 (field|message|code → ProblemDetailsFilter errors[])
 */
export const AppZodValidationPipe: typeof ZodValidationPipe = createZodValidationPipe({
  createValidationException: (error) =>
    new BadRequestException(formatZodIssuesToValidationLines(error)),
});
