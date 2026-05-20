import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

const SignupSchema = z
  .object({
    email: z.email(),
    password: z.string().min(8).max(128),
    name: z.string().min(1).max(100).optional(),
  })
  .meta({
    /** Swagger Example Value — email 등에 sampler 가 긴 패턴 문자열을 넣지 않도록 고정 */
    examples: [{ email: 'test@example.com', password: 'SecurePass1', name: '홍길동' }],
  });

export class SignupDto extends createZodDto(SignupSchema) {}
