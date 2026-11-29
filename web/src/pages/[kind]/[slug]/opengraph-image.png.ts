import type { APIRoute, GetStaticPaths } from 'astro'

import { collectionInfo, type Entry, getAllEntries, isCollection } from '@/lib/content'
import { renderArticleShareImage } from '@/lib/seo/ArticleShareImage'

export const prerender = true

/**
 * Astro kit: every `app/<collection>/[slug]/opengraph-image.tsx` and
 * `app/blog/[slug]/opengraph-image.tsx`. A post shows its category, a
 * collection entry its collection's name.
 */
export const getStaticPaths = (() =>
  getAllEntries()
    .filter(entry => entry.kind !== 'pages')
    .map(entry => ({ params: { kind: entry.kind, slug: entry.slug }, props: { entry } }))) satisfies GetStaticPaths

export const GET: APIRoute = ({ props }) => {
  const { entry } = props as { entry: Entry }
  return renderArticleShareImage({
    title: entry.title,
    category: isCollection(entry.kind) ? collectionInfo(entry.kind).name : entry.category,
  })
}
