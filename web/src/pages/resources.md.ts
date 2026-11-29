import { getAllEntries } from '@/lib/content'
import { markdownTwinHeaders, resourcesMarkdown } from '@/lib/seo/resources'
import { getPage } from '@/lib/seo/routes'

export const prerender = true

/** Astro kit: `app/resources.md/route.ts`. The hub as markdown. */
export function GET() {
  return new Response(resourcesMarkdown(getAllEntries()), {
    headers: markdownTwinHeaders(getPage('/resources')),
  })
}
