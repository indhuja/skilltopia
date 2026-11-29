import { describe, expect, it } from 'vitest'

import { collectRedirects } from './redirects'

function entry(path: string, redirectFrom: string[]) {
  return { path, file: `content${path}.md`, redirectFrom }
}

describe('collectRedirects', () => {
  it('turns every redirectFrom into one permanent redirect to its entry', () => {
    expect(
      collectRedirects(
        [
          entry('/compare/linear', ['/blog/linear-post', '/linear']),
          entry('/docs/start', []),
        ],
        ['/', '/download']
      )
    ).toEqual([
      { source: '/blog/linear-post', destination: '/compare/linear', permanent: true },
      { source: '/linear', destination: '/compare/linear', permanent: true },
    ])
  })

  it('refuses a source two files claim, naming both', () => {
    expect(() =>
      collectRedirects(
        [entry('/docs/a', ['/old']), entry('/docs/b', ['/old'])],
        []
      )
    ).toThrow(
      'content/docs/b.md: redirectFrom /old is already claimed by content/docs/a.md'
    )
  })

  it('refuses a source that is a registry page', () => {
    expect(() =>
      collectRedirects([entry('/docs/a', ['/download'])], ['/download'])
    ).toThrow('content/docs/a.md: redirectFrom /download is a live page')
  })

  it('refuses a source that is another entry', () => {
    expect(() =>
      collectRedirects(
        [entry('/docs/a', ['/docs/b']), entry('/docs/b', [])],
        []
      )
    ).toThrow('content/docs/a.md: redirectFrom /docs/b is a live page')
  })
})
