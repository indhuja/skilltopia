import type { APIRoute, GetStaticPaths } from 'astro'

import { type Entry, getAllEntries } from '@/lib/content'
import { articleMarkdown, markdownTwinHeaders } from '@/lib/seo/resources'

export const prerender = true

/** `/blog/<slug>.md`, the markdown twin of every published post. */
export const getStaticPaths = (() =>
  getAllEntries()
    .map(entry => ({ params: { kind: entry.kind, slug: entry.slug }, props: { entry } }))) satisfies GetStaticPaths

export const GET: APIRoute = ({ props }) => {
  const { entry } = props as { entry: Entry }
  return new Response(articleMarkdown(entry), { headers: markdownTwinHeaders(entry) })
}
