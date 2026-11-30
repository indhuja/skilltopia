import type { APIRoute, GetStaticPaths } from 'astro'

import { type Entry, getAllEntries } from '@/lib/content'
import { renderArticleShareImage } from '@/lib/seo/ArticleShareImage'

export const prerender = true

/** Each post's share image, showing its category. */
export const getStaticPaths = (() =>
  getAllEntries()
    .map(entry => ({ params: { kind: entry.kind, slug: entry.slug }, props: { entry } }))) satisfies GetStaticPaths

export const GET: APIRoute = ({ props }) => {
  const { entry } = props as { entry: Entry }
  return renderArticleShareImage({
    title: entry.title,
    category: entry.category,
  })
}
