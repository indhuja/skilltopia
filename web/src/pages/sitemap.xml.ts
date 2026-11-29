import type { APIRoute } from 'astro'

import { getAllEntries } from '@/lib/content'
import { buildSitemap } from '@/lib/seo/crawl'
import { PAGES } from '@/lib/seo/routes'

export const prerender = true

/**
 * Astro kit: `app/sitemap.ts`. `/<slug>/sitemap.xml`; coduo.co's sitemap
 * index lists it, and coduo.co's robots.txt carries the crawl rules.
 */
export const GET: APIRoute = () => {
  const urls = buildSitemap(PAGES, getAllEntries())
    .map(({ url, lastModified }) => `  <url><loc>${url}</loc><lastmod>${lastModified}</lastmod></url>`)
    .join('\n')
  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`,
    { headers: { 'Content-Type': 'application/xml; charset=utf-8' } }
  )
}
