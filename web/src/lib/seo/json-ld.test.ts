import { describe, expect, it } from 'vitest'

import type { Article } from '../articles'
import {
  blogPostingJsonLd,
  breadcrumbJsonLd,
  jsonLdHtml,
  organizationJsonLd,
  websiteJsonLd,
} from './json-ld'
import { SITE_URL } from './routes'

describe('organizationJsonLd', () => {
  it('names Skilltopia with its url, logo and profile links', () => {
    const org = organizationJsonLd()
    expect(org).toMatchObject({
      '@context': 'https://schema.org',
      '@type': 'Organization',
      name: 'Skilltopia',
      url: SITE_URL,
    })
    expect(org.logo.startsWith(`${SITE_URL}/`)).toBe(true)
    expect(Array.isArray(org.sameAs)).toBe(true)
  })
})

describe('websiteJsonLd', () => {
  it('is a WebSite on the canonical origin', () => {
    expect(websiteJsonLd()).toMatchObject({
      '@type': 'WebSite',
      name: 'Skilltopia',
      url: SITE_URL,
    })
  })
})

describe('breadcrumbJsonLd', () => {
  it('walks from Home to the page through registry parents', () => {
    expect(breadcrumbJsonLd('/privacy')).toEqual({
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: SITE_URL },
        {
          '@type': 'ListItem',
          position: 2,
          name: 'Privacy Policy',
          item: `${SITE_URL}/privacy`,
        },
      ],
    })
  })
})

describe('blogPostingJsonLd', () => {
  it('describes a post with its absolute url and frontmatter date', () => {
    const post: Article = {
      kind: 'blog',
      path: '/blog/one',
      file: 'articles/one.md',
      slug: 'one',
      title: 'Post one',
      description: 'Summary.',
      date: '2026-08-24',
      formattedDate: 'Aug 24, 2026',
      updated: '2026-08-24',
      category: 'Notes',
      author: 'Skilltopia team',
      tags: [],
      draft: false,
      readTime: 2,
      wordCount: 0,
      body: '',
      headings: [],
      faq: [],
      sources: [],
      related: [],
      redirectFrom: [],
    }
    expect(blogPostingJsonLd(post)).toMatchObject({
      '@type': 'BlogPosting',
      headline: 'Post one',
      datePublished: '2026-08-24',
      url: `${SITE_URL}/blog/one`,
    })
  })
})

describe('jsonLdHtml', () => {
  it('round-trips through JSON.parse and cannot close its script tag', () => {
    const html = jsonLdHtml({ name: '</script><b>' })
    expect(html).not.toContain('</script>')
    expect(JSON.parse(html)).toEqual({ name: '</script><b>' })
  })
})
