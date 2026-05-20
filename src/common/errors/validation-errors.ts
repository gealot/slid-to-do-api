// =============================================================================
// Validation error 직렬화 — Pipe ↔ ProblemDetailsFilter 계약
// 형식: "field|message|code" (ValidationPipe exceptionFactory와 동일)
// =============================================================================

export interface FieldValidationError {
  field: string;
  message: string;
  code: string;
}

const VALIDATION_LINE_SEPARATOR = '|';

interface ZodIssueLike {
  path: PropertyKey[];
  message: string;
  code: string;
}

function isZodIssueLike(value: unknown): value is ZodIssueLike {
  if (typeof value !== 'object' || value === null) {
    return false;
  }

  const issue = value as Record<string, unknown>;
  return (
    Array.isArray(issue.path) && typeof issue.message === 'string' && typeof issue.code === 'string'
  );
}

function issuePathToField(path: PropertyKey[]): string {
  if (path.length === 0) {
    return 'body';
  }

  return path.map(String).join('.');
}

function issueCodeToValidationCode(code: string): string {
  return code.toUpperCase();
}

/** ZodError → BadRequestException message[] (Pipe에서 사용) */
export function formatZodIssuesToValidationLines(error: unknown): string[] {
  if (typeof error !== 'object' || error === null || !('issues' in error)) {
    return [];
  }

  const { issues } = error as { issues: unknown };
  if (!Array.isArray(issues)) {
    return [];
  }

  return issues.filter(isZodIssueLike).map((issue) => {
    const field = issuePathToField(issue.path);
    const code = issueCodeToValidationCode(issue.code);
    return [field, issue.message, code].join(VALIDATION_LINE_SEPARATOR);
  });
}

/** BadRequestException message[] → RFC 9457 errors[] (Filter에서 사용) */
export function parseValidationErrorLines(messages: unknown): FieldValidationError[] {
  if (!Array.isArray(messages)) {
    return [];
  }

  const errors: FieldValidationError[] = [];

  for (const item of messages) {
    if (typeof item !== 'string') {
      continue;
    }

    const parsed = parseValidationErrorLine(item);
    if (parsed) {
      errors.push(parsed);
    }
  }

  return errors;
}

function parseValidationErrorLine(line: string): FieldValidationError | undefined {
  const firstSep = line.indexOf(VALIDATION_LINE_SEPARATOR);
  const lastSep = line.lastIndexOf(VALIDATION_LINE_SEPARATOR);

  if (firstSep === -1 || lastSep === -1 || firstSep === lastSep) {
    return undefined;
  }

  const field = line.slice(0, firstSep);
  const message = line.slice(firstSep + 1, lastSep);
  const code = line.slice(lastSep + 1);

  if (!field || !message || !code) {
    return undefined;
  }

  return { field, message, code };
}
