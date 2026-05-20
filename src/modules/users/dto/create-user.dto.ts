import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

const CreateUserSchema = z
  .object({
    email: z.email(),
    displayName: z.string().max(100).optional(),
  })
  .meta({
    /** Swagger Example Value — sampler 가 패턴 기반으로 긴 문자열을 만들지 않도록 고정 */
    examples: [{ email: 'test@example.com', displayName: '홍길동' }],
  });

export class CreateUserDto extends createZodDto(CreateUserSchema) {}
