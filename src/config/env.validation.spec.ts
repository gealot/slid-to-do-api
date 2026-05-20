import { describe, expect, it } from 'vitest';

import { LOCAL_AWS_CREDENTIAL, validate } from './env.validation';

const baseEnv = {
  DATABASE_URL: 'postgresql://silksteel:secret@localhost:5432/silksteel_dev',
  /** `.env.example` 과 동일한 base64(PEM) 더미 — 스키마에만 통과하면 됨 */
  JWT_ACCESS_PRIVATE_KEY:
    'LS0tLS1CRUdJTiBQUklWQVRFIEtFWS0tLS0tCk1DNENBUUF3QlFZREsyVndCQ0lFSUxOU0c5RnlLVnFDZGJvMlFPc3ZkZ2JHL3N5RU1lQnM3WGdUa25RbStjTGgKLS0tLS1FTkQgUFJJVkFURSBLRVktLS0tLQo=',
  JWT_ACCESS_PUBLIC_KEY:
    'LS0tLS1CRUdJTiBQVUJMSUMgS0VZLS0tLS0KTUNvd0JRWURLMlZ3QXlFQTRGdUxoSmZzRng4TTRrUWNFU1hpVHpadWxUY01TWXRVVTFxMEM0UjQ5VlU9Ci0tLS0tRU5EIFBVQkxJQyBLRVktLS0tLQo=',
} as const;

describe('env.validation', () => {
  it('development에서는 AWS placeholder test를 허용한다', () => {
    expect(
      validate({
        ...baseEnv,
        NODE_ENV: 'development',
        AWS_ACCESS_KEY_ID: LOCAL_AWS_CREDENTIAL,
        AWS_SECRET_ACCESS_KEY: LOCAL_AWS_CREDENTIAL,
      }),
    ).toMatchObject({
      NODE_ENV: 'development',
      AWS_ACCESS_KEY_ID: LOCAL_AWS_CREDENTIAL,
    });
  });

  it('production에서 AWS_ACCESS_KEY_ID가 test이면 거부한다', () => {
    expect(() =>
      validate({
        ...baseEnv,
        NODE_ENV: 'production',
        AWS_ACCESS_KEY_ID: LOCAL_AWS_CREDENTIAL,
        AWS_SECRET_ACCESS_KEY: 'real-secret',
      }),
    ).toThrow(/AWS_ACCESS_KEY_ID.*production/);
  });

  it('production에서 AWS_SECRET_ACCESS_KEY가 test이면 거부한다', () => {
    expect(() =>
      validate({
        ...baseEnv,
        NODE_ENV: 'production',
        AWS_ACCESS_KEY_ID: 'AKIAREALKEY',
        AWS_SECRET_ACCESS_KEY: LOCAL_AWS_CREDENTIAL,
      }),
    ).toThrow(/AWS_SECRET_ACCESS_KEY.*production/);
  });

  it('production에서 실제 AWS 자격증명은 허용한다', () => {
    expect(
      validate({
        ...baseEnv,
        NODE_ENV: 'production',
        AWS_ACCESS_KEY_ID: 'AKIAREALKEY',
        AWS_SECRET_ACCESS_KEY: 'real-secret-value',
      }),
    ).toMatchObject({
      NODE_ENV: 'production',
      AWS_ACCESS_KEY_ID: 'AKIAREALKEY',
    });
  });
});
