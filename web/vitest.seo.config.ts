import path from 'node:path'

import { defineConfig } from 'vitest/config'

// Astro kit: the SEO kit's unit tests read content/ and run the build
// scripts' rules, so they run under Node, apart from the Workers-pool suite.
export default defineConfig({
  resolve: { alias: { '@': path.resolve(import.meta.dirname, 'src') } },
  test: { include: ['src/**/*.test.{ts,tsx}'], environment: 'node' },
})
