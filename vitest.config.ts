import swc from 'unplugin-swc';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  // unplugin-swc 가 esbuild 끔 → Vite 8 기본 변환기(oxc)도 끄지 않으면 경고가 난다.
  // 실제 TS 변환은 SWC 플러그인이 담당.
  oxc: false,
  plugins: [swc.vite({ module: { type: 'es6' } })],
  test: {
    globals: true,
    root: './',
    environment: 'node',
    include: ['src/**/*.spec.ts'],
    exclude: ['dist/**', 'node_modules/**'],
    alias: { '@/': new URL('./src/', import.meta.url).pathname },
    coverage: {
      provider: 'v8',
      reporter: ['text', 'lcov', 'html'],
      exclude: [
        'migrations/**',
        'src/database/seeds/**',
        'src/database/cli/**',
        '**/*.module.ts',
        '**/*.spec.ts',
        '**/*.e2e-spec.ts',
        '**/main.ts',
        '**/*.config.ts',
        '**/*.token.ts',
        'src/types/**',
        'src/common/swagger/**',
        '**/decorators/**',
      ],
      thresholds: {
        lines: 80,
        functions: 80,
        branches: 80,
        statements: 80,
      },
    },
  },
});
