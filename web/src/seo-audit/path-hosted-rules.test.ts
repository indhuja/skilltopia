import { describe, expect, it } from 'vitest'

import { auditPage, internalPath, offBasePath } from '../../scripts/seo-audit-rules.mjs'

// Astro kit: the path-hosted rules (Brain 11-path-hosted.md "The audit").
const SITE = 'https://www.coduo.co/acme'

describe('path-hosted links', () => {
  it('strips the base path from an internal href', () => {
    expect(internalPath('/acme/privacy', SITE)).toBe('/privacy')
    expect(internalPath('/acme', SITE)).toBe('/')
    expect(internalPath('https://www.coduo.co/acme/guides/x', SITE)).toBe('/guides/x')
  })

  it('names a same-origin href outside the base path, unless HOST_LINKS lists it', () => {
    expect(offBasePath('/privacy', SITE)).toBe('/privacy')
    expect(offBasePath('https://www.coduo.co/', SITE)).toBeNull()
    expect(offBasePath('/acme/privacy', SITE)).toBeNull()
    expect(offBasePath('https://example.com/privacy', SITE)).toBeNull()
  })

  it('fails a page that links a bare /privacy', () => {
    const html = `<html><head><title>A title long enough</title></head><body><main><h1>A</h1><a href="/privacy">Privacy</a></main></body></html>`
    const { failures } = auditPage(html, {
      siteUrl: SITE,
      expectedCanonical: SITE,
      pagePaths: new Set(['/', '/privacy']),
      files: new Set(),
    })
    expect(failures).toContainEqual({ rule: 'off-base-link', actual: '/privacy' })
  })
})
