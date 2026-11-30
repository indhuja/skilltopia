import { getAllEntries } from '@/lib/content'
import { buildLlmsTxt } from '@/lib/seo/crawl'
import { markdownTwinHeaders } from '@/lib/seo/resources'
import { PAGES } from '@/lib/seo/routes'

export const prerender = true

/** Astro kit: `app/index.md/route.ts`. Home's markdown copy: the `llms.txt` body. */
export function GET() {
  return new Response(buildLlmsTxt(PAGES, getAllEntries()), {
    headers: markdownTwinHeaders({ path: '/' }),
  })
}
