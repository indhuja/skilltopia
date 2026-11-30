import {
  absoluteUrl,
  getPage,
  type PagePath,
  SITE_NAME,
  SITE_URL,
} from './routes'
import { SHARE_IMAGE } from './share-image'

/*
 * Astro kit: github-projects landing/lib/seo/metadata.ts without `next`.
 * `Metadata` is the subset of Next's type the kit fills, and
 * `components/seo/Seo.astro` renders it into the head. Path-hosted
 * (Brain 11-path-hosted.md): `metadataBase` is the origin only, and every
 * URL here is absolute, built by `absoluteUrl()` over `SITE_URL`.
 */

type Image = { url: string; width?: number; height?: number; alt?: string }

export interface Metadata {
  title?: string
  description?: string
  metadataBase?: URL
  robots?: { index?: boolean; follow?: boolean }
  alternates?: {
    canonical?: string
    /** MIME type → one URL, or a list of `{ url, title }` (RSS). */
    types?: Record<string, string | { url: string; title?: string }[]>
  }
  openGraph?: {
    siteName?: string
    type?: 'website' | 'article'
    url?: string
    title?: string
    description?: string
    publishedTime?: string
    modifiedTime?: string
    authors?: string[]
    tags?: string[]
    images?: Image[]
  }
  twitter?: {
    card?: 'summary' | 'summary_large_image'
    title?: string
    description?: string
    images?: string[]
  }
}

export interface MetadataInput {
  readonly path: string
  readonly title: string
  readonly description: string
  readonly type?: 'website' | 'article'
}

const SHARE_IMAGES = [
  {
    url: absoluteUrl(SHARE_IMAGE.path),
    width: SHARE_IMAGE.width,
    height: SHARE_IMAGE.height,
    alt: SHARE_IMAGE.alt,
  },
]

/** Every route's `Metadata`: canonical, Open Graph and a large Twitter card. */
export function buildMetadata({
  path,
  title,
  description,
  type = 'website',
}: MetadataInput): Metadata {
  const url = absoluteUrl(path)
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: {
      siteName: SITE_NAME,
      type,
      url,
      title,
      description,
      images: SHARE_IMAGES,
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [absoluteUrl(SHARE_IMAGE.path)],
    },
  }
}

/** `buildMetadata` for a registry page, from its own title and description. */
export function pageMetadata(path: PagePath): Metadata {
  const page = getPage(path)
  return buildMetadata({
    path: page.path,
    title: page.title,
    description: page.description,
  })
}

/**
 * The defaults every page shares and nothing that names one page; a page's
 * own `Metadata` is laid over them (`Seo.astro`).
 */
export function siteMetadata(): Metadata {
  const home = getPage('/')
  return {
    metadataBase: new URL(new URL(SITE_URL).origin),
    title: home.title,
    description: home.description,
    openGraph: { siteName: SITE_NAME, type: 'website', images: SHARE_IMAGES },
    twitter: { card: 'summary_large_image', images: [absoluteUrl(SHARE_IMAGE.path)] },
  }
}
