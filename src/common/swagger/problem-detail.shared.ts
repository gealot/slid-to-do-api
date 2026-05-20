// =============================================================================
// RFC 9457 Problem Details — 필터·Swagger 예시 공통 (slug/title/type URI)
// @see ProblemDetailsFilter · ApiProblemResponses
// =============================================================================
import { HttpStatus } from '@nestjs/common';

import { HttpMessages } from '@/common/errors/messages/http.messages';
import { DEFAULT_PROBLEM_DETAILS_TYPE_BASE_URL } from '@/config/app.config';
import { nowIso } from '../utils';

/** ProblemDetailsFilter 의 `type` URI 마지막 세그먼트와 동일 */
export const PROBLEM_DETAILS_SLUG_MAP: Record<number, string> = {
  400: 'bad-request',
  401: 'unauthorized',
  403: 'forbidden',
  404: 'not-found',
  405: 'method-not-allowed',
  408: 'request-timeout',
  409: 'conflict',
  410: 'gone',
  422: 'validation-failed',
  429: 'too-many-requests',
  500: 'internal-server-error',
  502: 'bad-gateway',
  503: 'service-unavailable',
};

/** RFC 응답 `title` 과 동일 */
export const PROBLEM_DETAILS_TITLE_MAP: Record<number, string> = {
  400: 'Bad Request',
  401: 'Unauthorized',
  403: 'Forbidden',
  404: 'Not Found',
  405: 'Method Not Allowed',
  408: 'Request Timeout',
  409: 'Conflict',
  410: 'Gone',
  422: 'Validation Failed',
  429: 'Too Many Requests',
  500: 'Internal Server Error',
  502: 'Bad Gateway',
  503: 'Service Unavailable',
};

export function problemDetailTitle(status: number): string {
  return PROBLEM_DETAILS_TITLE_MAP[status] ?? (HttpStatus[status] || 'Error');
}

/** `${baseUrl}/${status}` — 필터와 동일 규칙 (MDN은 숫자 코드로 URL 구성) */
export function problemDetailTypeUri(baseTypeUrl: string, status: number): string {
  return `${baseTypeUrl}/${status}`;
}

function openapiExampleDetailFallback(status: number): string {
  if (status >= 500) return 'Internal server error';
  switch (status) {
    case 400:
      return 'Bad Request';
    case 404:
      return 'Resource not found';
    case 409:
      return 'Conflict';
    case 422:
      return HttpMessages.VALIDATION_FAILED;
    default:
      return problemDetailTitle(status);
  }
}

function openapiExampleErrors(
  status: number,
): Array<{ field: string; message: string; code: string }> {
  if (status === 400 || status === 422) {
    return [{ field: 'email', message: 'Invalid email', code: 'invalid_format' }];
  }
  return [];
}

/** ProblemDetailsFilter 의 `instance` 와 동일: `METHOD path` (method 는 대문자) */
export function problemDetailInstanceLine(method: string, openApiPath: string): string {
  return `${method.toUpperCase()} ${openApiPath}`;
}

/** Swagger Example 용 라우트 — OpenAPI 문서의 path item 키와 method 를 그대로 쓴다 */
export type ProblemDetailOpenApiRouteContext = {
  method: string;
  path: string;
};

/** OpenAPI `application/problem+json` Example 본문 — `status` 필드가 같은 HTTP 응답 코드와 일치 */
export function problemDetailOpenApiExample(
  status: number,
  route: ProblemDetailOpenApiRouteContext,
): Record<string, unknown> {
  const baseUrl = DEFAULT_PROBLEM_DETAILS_TYPE_BASE_URL;
  const detail = openapiExampleDetailFallback(status);
  const errors = openapiExampleErrors(status);

  const body: Record<string, unknown> = {
    type: problemDetailTypeUri(baseUrl, status),
    title: problemDetailTitle(status),
    status,
    detail,
    instance: problemDetailInstanceLine(route.method, route.path),
    timestamp: nowIso(),
  };

  if (errors.length > 0) {
    body.errors = errors;
  }

  return body;
}
