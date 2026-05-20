// =============================================================================
// drizzle-kit migrate 직후 실행할 post-migrate 작업 묶음
// 실행: pnpm db:run post-migrate
// =============================================================================

import { applyEnumComments } from '@/database/cli/apply-enum-comments';

export async function runPostMigrate() {
  await applyEnumComments();
}
