import type { APIRoute, GetStaticPaths } from 'astro'

import { type Entry, getAllEntries } from '@/lib/content'
import { articleMarkdown, markdownTwinHeaders } from '@/lib/seo/resources'

export const prerender = true

/**
 * Astro kit: `app/content.md/[kind]/[slug]/route.ts` and
 * `app/blog.md/[slug]/route.ts`. `/<kind>/<slug>.md`, the markdown twin of
 * every published post and collection entry.
 */
export const getStaticPaths = (() =>
  getAllEntries()
    .filter(entry => entry.kind !== 'pages')
    .map(entry => ({ params: { kind: entry.kind, slug: entry.slug }, props: { entry } }))) satisfies GetStaticPaths

export const GET: APIRoute = ({ props }) => {
  const { entry } = props as { entry: Entry }
  return new Response(articleMarkdown(entry), { headers: markdownTwinHeaders(entry) })
}
