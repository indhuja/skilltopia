import { getAllEntries } from '@/lib/content'
import { buildLlmsFullTxt } from '@/lib/seo/crawl'
import { PAGES } from '@/lib/seo/routes'

export const prerender = true

/** Astro kit: `app/llms-full.txt/route.ts`. Every content page as markdown, in `llms.txt` order. */
export function GET() {
  return new Response(buildLlmsFullTxt(PAGES, getAllEntries()), {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  })
}
