import path from 'node:path'

import { defineConfig } from 'vitest/config'

import { siteImages } from './src/images/site-images-plugin.mjs'

// Astro kit: the SEO kit's unit tests read content/ and run the build
// scripts' rules, so they run under Node, apart from the Workers-pool suite.
export default defineConfig({
  plugins: [siteImages()],
  resolve: { alias: { '@': path.resolve(import.meta.dirname, 'src') } },
  test: { include: ['src/**/*.test.{ts,tsx}'], environment: 'node' },
})
