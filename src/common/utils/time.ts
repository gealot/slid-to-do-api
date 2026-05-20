import { RuntimeMessages } from '@/common/errors';

/**
 * Temporal API 사용 가능 여부 확인
 * globalThis.Temporal namespace는 Node.js 26+ 이상에서만 사용 가능
 */
const temporal = globalThis.Temporal;

/**
 * @description ISO 8601 형식의 현재 시간 문자열 반환
 */
export const nowIso = (): string =>
  temporal !== undefined ? temporal.Now.instant().toString() : new Date().toISOString();

/**
 * @description Date 객체 반환
 */
export const nowDate = (): Date =>
  temporal !== undefined ? new Date(temporal.Now.instant().epochMilliseconds) : new Date();

/** @throws Node.js 26+ 필요 */
/**
 * @description Temporal.Instant 객체 반환 (Node.js 26+ 이상 필요)
 */
export const nowInstant = (): Temporal.Instant => {
  if (temporal === undefined) {
    throw new ReferenceError(RuntimeMessages.TEMPORAL_UNAVAILABLE);
  }
  return temporal.Now.instant();
};

/**
 *
 * @param date - Date 객체 또는 Temporal.Instant 객체
 * @returns ISO 8601 형식의 시간 문자열
 */
export const toIsoString = (date: Date | Temporal.Instant): string => {
  if (temporal !== undefined) {
    return temporal.Now.instant().toString();
  }
  return date instanceof Date ? date.toISOString() : date.toString();
};
