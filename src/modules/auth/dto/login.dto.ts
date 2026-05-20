import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

const LoginSchema = z
  .object({
    email: z.email(),
    password: z.string().min(1).max(128),
  })
  .meta({
    examples: [{ email: 'test@example.com', password: 'SecurePass1' }],
  });

export class LoginDto extends createZodDto(LoginSchema) {}
