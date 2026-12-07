import { defineConfig } from 'tsdown';

export default defineConfig({
  entry: ['src/index.ts'],
  outDir: 'dist',
  format: 'esm',
  platform: 'node',
  target: 'node24',
  clean: true,
  dts: false,
  deps: { neverBundle: true },
  outputOptions: { entryFileNames: 'index.js' },
});
