import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

import { REFRESH_TOKEN_EXAMPLE } from './auth-response.schema';

/** refresh·logout 공통 본문: refresh token 1건 */
const RefreshTokenSchema = z
  .object({
    refreshToken: z.string().min(1),
  })
  .meta({
    examples: [{ refreshToken: REFRESH_TOKEN_EXAMPLE }],
  });

export class RefreshTokenDto extends createZodDto(RefreshTokenSchema) {}
