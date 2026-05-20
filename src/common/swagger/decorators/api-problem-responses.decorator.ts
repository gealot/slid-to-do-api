import { applyDecorators } from '@nestjs/common';
import { ApiExtraModels, ApiResponse, getSchemaPath } from '@nestjs/swagger';

import { ProblemDetailDto } from '@/common/swagger/problem-detail.schema';
import {
  type ProblemDetailOpenApiRouteContext,
  problemDetailOpenApiExample,
} from '@/common/swagger/problem-detail.shared';

const PROBLEM_MEDIA = 'application/problem+json';

const PROBLEM_DESCRIPTIONS: Record<number, string> = {
  400: 'Bad Request (유효성 검증 실패 포함)',
  401: 'Unauthorized',
  403: 'Forbidden',
  404: 'Not Found',
  405: 'Method Not Allowed',
  409: 'Conflict',
  422: 'Validation Failed',
  429: 'Too Many Requests',
  500: 'Internal Server Error',
  503: 'Service Unavailable',
};

/** RFC 9457 Problem Detail 응답을 OpenAPI에 일괄 등록한다. */
export function ApiProblemResponses(
  route: ProblemDetailOpenApiRouteContext,
  ...statuses: readonly number[]
): MethodDecorator {
  return applyDecorators(
    ApiExtraModels(ProblemDetailDto.Output),
    ...statuses.map((status) =>
      ApiResponse({
        status,
        description: PROBLEM_DESCRIPTIONS[status] ?? 'Error',
        content: {
          [PROBLEM_MEDIA]: {
            schema: { $ref: getSchemaPath(ProblemDetailDto.Output) },
            example: problemDetailOpenApiExample(status, route),
          },
        },
      }),
    ),
  );
}

/** 목록 등 일반 라우트용 공통 에러 프리셋 */
export function ApiStandardErrors(route: ProblemDetailOpenApiRouteContext): MethodDecorator {
  return ApiProblemResponses(route, 400, 404, 409, 429, 500);
}
