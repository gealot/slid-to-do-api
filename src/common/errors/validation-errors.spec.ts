import { describe, expect, it } from 'vitest';
import { z } from 'zod';

import { formatZodIssuesToValidationLines, parseValidationErrorLines } from './validation-errors';

describe('validation-errors', () => {
  it('Zod 이슈를 field|message|code 형식으로 직렬화한다', () => {
    const result = z.object({ email: z.email() }).safeParse({ email: 'not-an-email' });
    expect(result.success).toBe(false);
    if (result.success) {
      return;
    }

    const lines = formatZodIssuesToValidationLines(result.error);
    expect(lines).toEqual(['email|Invalid email address|INVALID_FORMAT']);
  });

  it('직렬화된 라인을 RFC 9457 errors[]로 파싱한다', () => {
    const errors = parseValidationErrorLines(['email|Invalid email address|INVALID_FORMAT']);
    expect(errors).toEqual([
      {
        field: 'email',
        message: 'Invalid email address',
        code: 'INVALID_FORMAT',
      },
    ]);
  });

  it('message에 |가 포함되어도 마지막 구분자 기준으로 code를 분리한다', () => {
    const errors = parseValidationErrorLines(['field|a|b|c|CODE']);
    expect(errors).toEqual([
      {
        field: 'field',
        message: 'a|b|c',
        code: 'CODE',
      },
    ]);
  });
});
