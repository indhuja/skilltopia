import fs from 'node:fs'
import { createRequire } from 'node:module'

import { Resvg } from '@resvg/resvg-js'
import type { ReactNode } from 'react'
import satori from 'satori'

/*
 * Astro kit: `next/og`'s `ImageResponse` for `ShareImage.tsx` and
 * `ArticleShareImage.tsx`, which import it from here and are otherwise the
 * kit's files. satori draws the same JSX to SVG and resvg rasterises it to
 * PNG. Share images prerender at build (`prerenderEnvironment: 'node'` in
 * astro.config.mjs), so the native resvg binary never reaches the Worker.
 * Inter (400 and 600) stands in for next/og's bundled face; satori reads
 * woff, not woff2.
 */
const require = createRequire(import.meta.url)
const font = (weight: 400 | 600) => ({
  name: 'Inter',
  weight,
  style: 'normal' as const,
  data: fs.readFileSync(require.resolve(`@fontsource/inter/files/inter-latin-${weight}-normal.woff`)),
})
const FONTS = [font(400), font(600)]

export class ImageResponse extends Response {
  constructor(element: ReactNode, { width, height }: { width: number; height: number }) {
    const body = new ReadableStream<Uint8Array>({
      async start(controller) {
        const svg = await satori(element, { width, height, fonts: FONTS })
        controller.enqueue(new Resvg(svg).render().asPng())
        controller.close()
      },
    })
    super(body, { headers: { 'Content-Type': 'image/png' } })
  }
}
