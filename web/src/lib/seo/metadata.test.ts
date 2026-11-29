import { describe, expect, it } from 'vitest'

import { buildMetadata, pageMetadata, siteMetadata } from './metadata'
import { absoluteUrl, PAGES, SITE_NAME, SITE_URL } from './routes'
import { SHARE_IMAGE } from './share-image'

// Astro kit: github-projects landing/lib/seo/metadata.test.ts, path-hosted:
// image URLs are absolute under SITE_URL and metadataBase is the origin only.
const IMAGE = absoluteUrl(SHARE_IMAGE.path)

describe('buildMetadata', () => {
  const metadata = buildMetadata({
    path: '/download',
    title: `Download ${SITE_NAME} for macOS`,
    description: 'A description long enough to be a real one for a real page.',
  })

  it('sets title, description and an absolute canonical under SITE_URL', () => {
    expect(metadata.title).toBe(`Download ${SITE_NAME} for macOS`)
    expect(metadata.description).toContain('real page')
    expect(metadata.alternates?.canonical).toBe(`${SITE_URL}/download`)
  })

  it('carries Open Graph with site name, type, url and an absolute image with alt', () => {
    expect(metadata.openGraph).toMatchObject({
      siteName: SITE_NAME,
      type: 'website',
      url: `${SITE_URL}/download`,
      images: [{ url: IMAGE, width: SHARE_IMAGE.width, height: SHARE_IMAGE.height, alt: SHARE_IMAGE.alt }],
    })
    expect(IMAGE.startsWith(`${SITE_URL}/`)).toBe(true)
  })

  it('asks for a large Twitter card with the same image', () => {
    expect(metadata.twitter).toMatchObject({ card: 'summary_large_image', images: [IMAGE] })
  })

  it('uses SITE_URL itself as the home canonical', () => {
    expect(buildMetadata({ path: '/', title: 'x'.repeat(20), description: 'y' }).alternates?.canonical).toBe(SITE_URL)
  })
})

describe('pageMetadata', () => {
  it('reads each registry page’s own title and description', () => {
    for (const page of PAGES) {
      const metadata = pageMetadata(page.path)
      expect(metadata.title).toBe(page.title)
      expect(metadata.description).toBe(page.description)
    }
  })
})

describe('siteMetadata', () => {
  const site = siteMetadata()

  it('sets an origin-only metadataBase and the shared site name, image and card', () => {
    expect(site.metadataBase?.toString()).toBe(`${new URL(SITE_URL).origin}/`)
    expect(site.openGraph).toMatchObject({ siteName: SITE_NAME })
    expect(site.openGraph?.images).toEqual(buildMetadata({ path: '/', title: 't', description: 'd' }).openGraph?.images)
    expect(site.twitter).toMatchObject({ card: 'summary_large_image' })
  })

  it('names no single page', () => {
    expect(site.alternates).toBeUndefined()
    expect(site.openGraph).not.toHaveProperty('url')
    expect(site.openGraph).not.toHaveProperty('title')
  })
})
