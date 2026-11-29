import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

import { afterEach, describe, expect, it } from 'vitest'

import { countWords, parseArticle } from './articles'
import {
  getCollection,
  getPage,
  getPages,
} from './content'

const FALLBACK_DATE = new Date('2026-01-15T12:00:00Z')
const roots: string[] = []

function page(frontmatter: string, body = 'Body text.') {
  return `---\n${frontmatter}\n---\n\n${body}\n`
}

/** A throwaway `content/` + `articles/` tree: `{ 'docs/a.md': source }`. */
function tree(files: Record<string, string>) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'gitsu-content-'))
  roots.push(root)
  for (const [file, source] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(root, file)), { recursive: true })
    fs.writeFileSync(path.join(root, file), source)
  }
  return {
    content: path.join(root, 'content'),
    articles: path.join(root, 'articles'),
  }
}

afterEach(() => {
  for (const root of roots.splice(0)) {
    fs.rmSync(root, { recursive: true, force: true })
  }
})

describe('collections', () => {
  it('reads each collection from content/<collection>/, with its own path and file', () => {
    const { content } = tree({
      'content/docs/getting-started.md': page("title: 'Start'\ndate: '2026-09-20'"),
      'content/docs/older.md': page("title: 'Older'\ndate: '2026-09-01'"),
      'content/docs/hidden.md': page("title: 'Hidden'\ndraft: true"),
      'content/guides/triage.md': page("title: 'Triage'"),
      'content/docs/.gitkeep': '',
    })

    const docs = getCollection('docs', content)
    expect(docs.map(entry => [entry.slug, entry.kind, entry.path, entry.file])).toEqual([
      ['getting-started', 'docs', '/docs/getting-started', 'content/docs/getting-started.md'],
      ['older', 'docs', '/docs/older', 'content/docs/older.md'],
    ])
    expect(getCollection('guides', content).map(entry => entry.path)).toEqual([
      '/guides/triage',
    ])
    expect(getCollection('compare', content)).toEqual([])
  })

  it('registers a single page at /<slug> only once its file exists', () => {
    const { content } = tree({
      'content/pages/pricing.md': page("title: 'Pricing'"),
    })

    expect(getPages(content).map(entry => [entry.kind, entry.path])).toEqual([
      ['pages', '/pricing'],
    ])
    expect(getPage('pricing', content)?.title).toBe('Pricing')
    expect(getPage('parity', content)).toBeUndefined()
  })

})

describe('content frontmatter', () => {
  it('reads every #846 field', () => {
    const entry = parseArticle(
      'x',
      page(
        [
          'keyword: gitsu boards',
          "tldr: 'The short answer.'",
          'faq:',
          "  - q: 'One?'",
          "    a: 'Yes.'",
          'sources: [src/a.ts, https://example.com]',
          'lastChecked: 2026-09-20',
          'related: [docs/other, blog/a-post]',
          "firstHand: 'Only here.'",
          'redirectFrom: [/blog/old-thing/, /old]',
        ].join('\n')
      ),
      FALLBACK_DATE,
      { kind: 'compare' }
    )

    expect(entry).toMatchObject({
      kind: 'compare',
      path: '/compare/x',
      file: 'content/compare/x.md',
      keyword: 'gitsu boards',
      tldr: 'The short answer.',
      faq: [{ q: 'One?', a: 'Yes.' }],
      sources: ['src/a.ts', 'https://example.com'],
      lastChecked: '2026-09-20',
      related: ['docs/other', 'blog/a-post'],
      firstHand: 'Only here.',
      redirectFrom: ['/blog/old-thing', '/old'],
    })
  })

  it('defaults every list to empty and every optional field to undefined', () => {
    expect(parseArticle('x', page("title: 'T'"), FALLBACK_DATE)).toMatchObject({
      faq: [],
      sources: [],
      related: [],
      redirectFrom: [],
      keyword: undefined,
      tldr: undefined,
      lastChecked: undefined,
      firstHand: undefined,
    })
  })

  it.each([
    ['faq: [one, two]', 'faq must be a list of {q, a}'],
    ["faq:\n  - q: 'Only a question'", 'faq must be a list of {q, a}'],
    ['faq: nope', 'faq must be a list of {q, a}'],
    ['sources: src/a.ts', 'sources must be a list of strings'],
    ['sources: [1, 2]', 'sources must be a list of strings'],
    ['related: [not a ref]', 'related must be a list of collection/slug references'],
    ['redirectFrom: [blog/old]', 'redirectFrom must be a list of site paths'],
    ['redirectFrom: /old', 'redirectFrom must be a list of site paths'],
    ["lastChecked: 'last week'", 'lastChecked must be a YYYY-MM-DD date'],
    ['keyword: [a, b]', 'keyword must be a non-empty string'],
    ["tldr: ''", 'tldr must be a non-empty string'],
    ['firstHand: 3', 'firstHand must be a non-empty string'],
  ])('refuses %j, naming the file', (frontmatter, message) => {
    expect(() =>
      parseArticle('x', page(frontmatter), FALLBACK_DATE, { kind: 'docs' })
    ).toThrow(`Invalid frontmatter in content/docs/x.md: ${message}`)
  })

  it('fails the collection read on a bad file, naming it', () => {
    const { content } = tree({
      'content/guides/broken.md': page('faq: [one]'),
    })
    expect(() => getCollection('guides', content)).toThrow(
      'content/guides/broken.md'
    )
  })
})

describe('countWords', () => {
  it('counts prose and skips fenced code, comments and link targets', () => {
    const body = [
      'One two [three](/docs/a-very-long-path) four.',
      '',
      '```bash',
      'npm run many words that do not count',
      '```',
      '',
      '<!-- a comment that does not count -->',
      '| five | six |',
      '| ---- | --- |',
    ].join('\n')
    expect(countWords(body)).toBe(6)
  })
})
