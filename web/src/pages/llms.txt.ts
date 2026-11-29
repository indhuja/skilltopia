import { getAllEntries } from '@/lib/content'
import { buildLlmsTxt } from '@/lib/seo/crawl'
import { PAGES } from '@/lib/seo/routes'

export const prerender = true

/** Astro kit: `app/llms.txt/route.ts`. https://llmstxt.org — the site summarised for answer engines. */
export function GET() {
  return new Response(buildLlmsTxt(PAGES, getAllEntries()), {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  })
}
