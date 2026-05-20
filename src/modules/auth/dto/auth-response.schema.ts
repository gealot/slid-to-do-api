import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

import {
  USER_RESPONSE_OPENAPI_EXAMPLE,
  UserResponseSchema,
} from '@/modules/users/dto/user-response.schema';

// eyJhbGciOiJFZERTQSJ9 = base64url({"alg":"EdDSA"})
export const ACCESS_TOKEN_EXAMPLE =
  'eyJhbGciOiJFZERTQSJ9.eyJyb2xlIjoidXNlciIsInN1YiI6IjAxOTI4N2EwLTAwMDAtN2ZmZi04MDAwLTAwMDAwMDAwMDAwMCJ9.example_eddsa_signature';
export const REFRESH_TOKEN_EXAMPLE = 'dGhpcy1pcy1hbi1leGFtcGxlLXJlZnJlc2gtdG9rZW4tdmFsdWU';

/** access + refresh 토큰 쌍 (refresh 응답) */
export const AuthTokensSchema = z
  .object({
    accessToken: z.string(),
    refreshToken: z.string(),
  })
  .meta({
    id: 'AuthTokens',
    examples: [{ accessToken: ACCESS_TOKEN_EXAMPLE, refreshToken: REFRESH_TOKEN_EXAMPLE }],
  });

export class AuthTokensDto extends createZodDto(AuthTokensSchema) {}

export type AuthTokens = z.infer<typeof AuthTokensSchema>;

/** 토큰 쌍 + 사용자 정보 (signup·login 응답) */
export const AuthResultSchema = z
  .object({
    accessToken: z.string(),
    refreshToken: z.string(),
    user: UserResponseSchema,
  })
  .meta({
    id: 'AuthResult',
    examples: [
      {
        accessToken: ACCESS_TOKEN_EXAMPLE,
        refreshToken: REFRESH_TOKEN_EXAMPLE,
        user: USER_RESPONSE_OPENAPI_EXAMPLE,
      },
    ],
  });

export class AuthResultDto extends createZodDto(AuthResultSchema) {}

export type AuthResult = z.infer<typeof AuthResultSchema>;
