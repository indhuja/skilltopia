import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

import { afterEach, describe, expect, it } from 'vitest'

import { countWords, parseArticle } from './articles'
import { getAllEntries } from './content'

const FALLBACK_DATE = new Date('2026-01-15T12:00:00Z')
const roots: string[] = []

function page(frontmatter: string, body = 'Body text.') {
  return `---\n${frontmatter}\n---\n\n${body}\n`
}

/** A throwaway `articles/` tree: `{ 'articles/a.md': source }`. */
function tree(files: Record<string, string>) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'gitsu-content-'))
  roots.push(root)
  for (const [file, source] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(root, file)), { recursive: true })
    fs.writeFileSync(path.join(root, file), source)
  }
  return { articles: path.join(root, 'articles') }
}

afterEach(() => {
  for (const root of roots.splice(0)) {
    fs.rmSync(root, { recursive: true, force: true })
  }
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
      FALLBACK_DATE
    )

    expect(entry).toMatchObject({
      kind: 'blog',
      path: '/blog/x',
      file: 'articles/x.md',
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
      parseArticle('x', page(frontmatter), FALLBACK_DATE)
    ).toThrow(`Invalid frontmatter in articles/x.md: ${message}`)
  })

  it('fails the read on a bad file, naming it', () => {
    const { articles } = tree({
      'articles/broken.md': page('faq: [one]'),
    })
    expect(() => getAllEntries({ articles })).toThrow('articles/broken.md')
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
