// =============================================================================
// DB ops CLI entry — subcommand 라우터
// 실행: pnpm db:run <command>
// =============================================================================

import { Logger } from '@nestjs/common';

import { loadEnvFiles } from '@/config/load-env';

import { applyEnumComments } from './apply-enum-comments';
import { runPostMigrate } from './post-migrate';

loadEnvFiles();

/**
 * 데이터베이스 관련 CLI 명령어 목록
 * - enum-comments: PG enum type comment 적용
 * - post-migrate: drizzle-kit migrate 직후 실행할 post-migrate 작업 묶음
 * - 여기에 추가할 나머지 명령을 등록할 수 있고, 필요 시 package.json에 스크립트 추가 가능
 * @example 'my-task': myTask, (import한 메서드)
 * pnpm db:run                          # usage 출력
 * pnpm db:run enum-comments            # enum comment만
 * pnpm db:run post-migrate             # migrate 후처리 묶음
 * pnpm db:enum-comments                # alias
 * pnpm db:migrate                      # commands에 있는 모든 명령을 실행
 */
const commands = {
  'enum-comments': applyEnumComments,
  'post-migrate': runPostMigrate,
} as const;

type DbCliCommand = keyof typeof commands;

function printUsage() {
  const names = Object.keys(commands).join(' | ');
  Logger.error(`Usage: pnpm db:run <${names}>`);
}

async function main() {
  const command = process.argv[2] as DbCliCommand | undefined;

  if (!command || !(command in commands)) {
    printUsage();
    process.exit(1);
  }

  await commands[command]();
}

main().catch((err: unknown) => {
  Logger.error('❌ DB CLI 실행 실패:', err);
  process.exit(1);
});
