import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { config } from 'dotenv';

const ENV_FILES = ['.env', '.env.local'] as const;

/**
 * drizzle-kit / tsx CLI 스크립트용 env 로더.
 *
 * `dotenv/config`는 `.env`만 읽는다. 이 프로젝트는 `.env.local`을 쓰므로
 * 존재하는 파일을 순서대로 로드하고, 뒤에 로드된 값이 우선한다.
 */
export function loadEnvFiles(cwd = process.cwd()): void {
  for (const file of ENV_FILES) {
    const path = resolve(cwd, file);
    if (existsSync(path)) {
      config({ path, override: true });
    }
  }
}
