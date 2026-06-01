import { describe, expect, it } from 'vitest';

import { isProbePath, PROBE_TRACE_ID, pathnameFromUrl, shouldSkipAccessLog } from './logger.config';

const PROBE_PATHS = ['/api/v1/health', '/api/v1/health/ready'] as const;

describe('logger.config probe helpers', () => {
  it('pathnameFromUrl strips query string', () => {
    expect(pathnameFromUrl('/api/v1/health?verbose=1')).toBe('/api/v1/health');
  });

  it('isProbePath matches configured pathnames only', () => {
    expect(isProbePath('/api/v1/health', PROBE_PATHS)).toBe(true);
    expect(isProbePath('/api/v1/users', PROBE_PATHS)).toBe(false);
  });

  it('shouldSkipAccessLog skips only probe 200 without error', () => {
    expect(shouldSkipAccessLog('/api/v1/health', 200, undefined, PROBE_PATHS)).toBe(true);
    expect(shouldSkipAccessLog('/api/v1/health', 503, undefined, PROBE_PATHS)).toBe(false);
    expect(shouldSkipAccessLog('/api/v1/health', 200, new Error('fail'), PROBE_PATHS)).toBe(false);
    expect(shouldSkipAccessLog('/api/v1/users', 200, undefined, PROBE_PATHS)).toBe(false);
  });

  it('PROBE_TRACE_ID is 32 hex chars', () => {
    expect(PROBE_TRACE_ID).toMatch(/^[0-9a-f]{32}$/);
  });
});
