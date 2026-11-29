import { renderShareImage } from '@/lib/seo/ShareImage'

export const prerender = true

/** Astro kit: `app/opengraph-image.tsx`. The default link preview; drawn in lib/seo/ShareImage. */
export function GET() {
  return renderShareImage()
}
