/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Schedule tests cover daylight saving changes, so they run in a fixed
// Canadian time zone that has them. Set before test workers start.
if (process.env.VITEST) process.env.TZ = 'America/Toronto';

export default defineConfig(({ mode }) => ({
  plugins: [react()],
  // Relative asset paths, so the demo build works under any folder.
  base: './',
  ...(mode === 'lib'
    ? {
        // The handover build: one self-contained ES module and one CSS file.
        // React is bundled in, so the host page needs no build tools.
        define: { 'process.env.NODE_ENV': JSON.stringify('production') },
        publicDir: false,
        build: {
          outDir: 'dist-lib',
          // Fully minified: the host loads this file as is, so nothing
          // downstream would remove the whitespace.
          rolldownOptions: { output: { minify: true } },
          lib: {
            entry: 'src/index.ts',
            formats: ['es'],
            fileName: 'shape-ema',
            cssFileName: 'shape-ema',
          },
        },
      }
    : {}),
  test: {
    environment: 'jsdom',
    setupFiles: ['tests/setup.ts'],
    include: ['tests/**/*.test.{ts,tsx}'],
    restoreMocks: true,
  },
}));
