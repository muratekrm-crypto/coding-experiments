import { viteSingleFile } from 'vite-plugin-singlefile'
import { defineConfig } from 'vitest/config'

// The plugin inlines scripts, styles, fonts and every other imported asset into dist/index.html.
export default defineConfig({
  publicDir: false,
  plugins: [viteSingleFile()],
  build: {
    target: 'baseline-widely-available',
    sourcemap: false,
    modulePreload: { polyfill: false },
    reportCompressedSize: false,
  },
  test: { include: ['tests/**/*.test.ts'] },
})
