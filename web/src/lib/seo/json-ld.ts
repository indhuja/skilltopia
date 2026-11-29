import type { Article, FaqItem } from '../articles'
import type { Entry } from '../content'
import { articleCanonical, articleImageUrl, articlePath } from './resources'
import {
  absoluteUrl,
  getPage,
  type PagePath,
  SITE_NAME,
  SITE_SUMMARY,
  SITE_URL,
} from './routes'

const CONTEXT = 'https://schema.org'

/** Coduo Studio's public profiles for `Organization.sameAs` (coduo-seo-kit Coduo identity). */
const SAME_AS: readonly string[] = [
  'https://github.com/sahildave',
  'https://x.com/sahiltheway',
  'https://www.linkedin.com/in/sahiltheway/',
]

export function organizationJsonLd() {
  return {
    '@context': CONTEXT,
    '@type': 'Organization',
    name: SITE_NAME,
    url: SITE_URL,
    logo: absoluteUrl('/logos/skilltopia-logo.png'),
    sameAs: [...SAME_AS],
  }
}

export function websiteJsonLd() {
  return {
    '@context': CONTEXT,
    '@type': 'WebSite',
    name: SITE_NAME,
    url: SITE_URL,
    description: SITE_SUMMARY,
  }
}

/** Skilltopia is free and open source: one zero-price `Offer` pointing at the GitHub releases. */
export function softwareApplicationJsonLd() {
  return {
    '@context': CONTEXT,
    '@type': 'SoftwareApplication',
    name: SITE_NAME,
    url: SITE_URL,
    description: SITE_SUMMARY,
    applicationCategory: 'DeveloperApplication',
    operatingSystem: 'macOS, Windows, Linux',
    license: 'https://opensource.org/license/mit',
    offers: {
      '@type': 'Offer',
      price: '0',
      priceCurrency: 'USD',
      url: 'https://github.com/sahildave/skilltopia/releases',
    },
  }
}

/** Home → … → the page, following each registry page's `parent`. */
export function breadcrumbJsonLd(path: PagePath) {
  const trail = []
  for (let page = getPage(path); ; page = getPage(page.parent)) {
    trail.unshift(page)
    if (page.parent === null) break
  }
  return {
    '@context': CONTEXT,
    '@type': 'BreadcrumbList',
    itemListElement: trail.map((page, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: page.name,
      item: absoluteUrl(page.path),
    })),
  }
}

/** A post's `BlogPosting`: author, both dates, share image, publisher logo. */
export function blogPostingJsonLd(article: Article) {
  const url = articleCanonical(article)
  return {
    '@context': CONTEXT,
    '@type': 'BlogPosting',
    headline: article.title,
    description: article.description,
    datePublished: article.date,
    dateModified: article.updated,
    image: articleImageUrl(article),
    url,
    mainEntityOfPage: url,
    ...(article.tags.length > 0 && { keywords: article.tags.join(', ') }),
    author: { '@type': 'Organization', name: article.author },
    publisher: {
      '@type': 'Organization',
      name: SITE_NAME,
      url: SITE_URL,
      logo: { '@type': 'ImageObject', url: absoluteUrl('/logos/skilltopia-logo.png') },
    },
  }
}

/** The founder, as named on `/about` (#846). */
export const FOUNDER = {
  name: 'Sahil Dave',
  jobTitle: 'Founder of Coduo Studio',
  github: 'https://github.com/sahildave',
} as const

/** The founder's `Person`: every content page's author, and `/about`'s subject. */
export function personJsonLd() {
  return {
    '@context': CONTEXT,
    '@type': 'Person',
    name: FOUNDER.name,
    jobTitle: FOUNDER.jobTitle,
    url: 'https://www.coduo.co',
    sameAs: [FOUNDER.github],
    worksFor: { '@type': 'Organization', name: SITE_NAME, url: SITE_URL },
  }
}

/**
 * `FAQPage` from the frontmatter `faq`, the same list the page renders, so
 * the questions are written once. `null` when the entry has none.
 */
export function faqPageJsonLd(faq: readonly FaqItem[]) {
  if (faq.length === 0) return null
  return {
    '@context': CONTEXT,
    '@type': 'FAQPage',
    mainEntity: faq.map(({ q, a }) => ({
      '@type': 'Question',
      name: q,
      acceptedAnswer: { '@type': 'Answer', text: a },
    })),
  }
}

/**
 * Home › Collection › the page (Home › Resources › the post for a post, Home ›
 * the page for a single page): the registry trail with the entry appended.
 */
export function articleBreadcrumbJsonLd(article: Entry) {
  const trail = breadcrumbJsonLd(
    article.kind === 'blog' ? '/blog' : '/'
  )
  return {
    ...trail,
    itemListElement: [
      ...trail.itemListElement,
      {
        '@type': 'ListItem',
        position: trail.itemListElement.length + 1,
        name: article.title,
        item: absoluteUrl(articlePath(article)),
      },
    ],
  }
}

/**
 * The body of a `<script type="application/ld+json">`. `<` is escaped so a
 * string value can never close the script element; JSON.parse reads it back.
 */
export function jsonLdHtml(data: unknown): string {
  return JSON.stringify(data).replace(/</g, '\\u003c')
}
