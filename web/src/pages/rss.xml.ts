import { getAllEntries } from '@/lib/content'
import { buildRss } from '@/lib/seo/resources'

export const prerender = true

/** Astro kit: `app/rss.xml/route.ts`. RSS 2.0 for the published posts and guides, newest first. */
export function GET() {
  return new Response(buildRss(getAllEntries()), {
    headers: { 'Content-Type': 'application/rss+xml; charset=utf-8' },
  })
}
