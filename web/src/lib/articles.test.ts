import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

import { afterEach, describe, expect, it } from 'vitest'

import { getArticleBySlug, getArticles, parseArticle } from './articles'

const FALLBACK_DATE = new Date('2026-01-15T12:00:00Z')

function post(frontmatter: string, body = 'First paragraph of the post.') {
  return `---\n${frontmatter}\n---\n\n${body}\n`
}

describe('parseArticle', () => {
  it('reads every field from YAML frontmatter', () => {
    const article = parseArticle(
      'a-post',
      post(
        [
          "title: 'A post: with a colon'",
          'description: "Quoted summary."',
          "date: '2026-08-24'",
          'updated: 2026-09-24',
          'category: Agents',
          'author: Someone',
          'image: /blog/a.png',
          'tags: [agents, github]',
          'draft: false',
          'canonical: https://example.com/a-post',
        ].join('\n')
      ),
      FALLBACK_DATE
    )

    expect(article).toMatchObject({
      slug: 'a-post',
      title: 'A post: with a colon',
      description: 'Quoted summary.',
      date: '2026-08-24',
      formattedDate: 'Aug 24, 2026',
      updated: '2026-09-24',
      category: 'Agents',
      author: 'Someone',
      image: '/blog/a.png',
      tags: ['agents', 'github'],
      draft: false,
      canonical: 'https://example.com/a-post',
      body: 'First paragraph of the post.',
    })
  })

  it('parses a block-style tag list', () => {
    const article = parseArticle(
      'a-post',
      post("title: 'T'\ntags:\n  - one\n  - two"),
      FALLBACK_DATE
    )

    expect(article.tags).toEqual(['one', 'two'])
  })

  it('falls back to date when updated is absent', () => {
    const article = parseArticle(
      'a-post',
      post("date: '2026-08-24'"),
      FALLBACK_DATE
    )

    expect(article.updated).toBe('2026-08-24')
  })

  it('reads draft: true as a draft and defaults to published', () => {
    expect(
      parseArticle('a', post('draft: true'), FALLBACK_DATE).draft
    ).toBe(true)
    expect(parseArticle('a', post("title: 'T'"), FALLBACK_DATE).draft).toBe(
      false
    )
  })

  it('keeps every existing fallback when the frontmatter is empty', () => {
    const article = parseArticle(
      'some-slug',
      'Body only, with no frontmatter at all.',
      FALLBACK_DATE
    )

    expect(article).toMatchObject({
      title: 'some slug',
      description: 'Body only, with no frontmatter at all.',
      date: '2026-01-15',
      updated: '2026-01-15',
      category: 'Field notes',
      author: 'Skilltopia team',
      tags: [],
      draft: false,
      readTime: 1,
    })
    expect(article.image).toBeUndefined()
    expect(article.canonical).toBeUndefined()
  })

  it('falls back to the file date when date does not parse', () => {
    expect(
      parseArticle('a', post('date: not-a-date'), FALLBACK_DATE).date
    ).toBe('2026-01-15')
  })

  it('shortens a long fallback description to 160 characters', () => {
    const article = parseArticle(
      'a',
      post("title: 'T'", 'word '.repeat(80)),
      FALLBACK_DATE
    )

    expect(article.description.length).toBe(158)
    expect(article.description.endsWith('…')).toBe(true)
  })

  it('skips headings and lists when picking the fallback description', () => {
    const article = parseArticle(
      'a',
      post("title: 'T'", '## Heading\n\n- item\n\nThe **real** paragraph.'),
      FALLBACK_DATE
    )

    expect(article.description).toBe('The real paragraph.')
  })

  it('ignores blank and non-string values instead of rendering them', () => {
    const article = parseArticle(
      'a-b',
      post("title: ''\ncategory:\nauthor: 42\ntags: agents"),
      FALLBACK_DATE
    )

    expect(article.title).toBe('a b')
    expect(article.category).toBe('Field notes')
    expect(article.author).toBe('Skilltopia team')
    expect(article.tags).toEqual(['agents'])
  })
})

describe('getArticles', () => {
  const directories: string[] = []

  afterEach(() => {
    for (const directory of directories.splice(0)) {
      fs.rmSync(directory, { recursive: true, force: true })
    }
  })

  function directoryWith(files: Record<string, string>) {
    const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'articles-'))
    directories.push(directory)
    for (const [name, source] of Object.entries(files)) {
      fs.writeFileSync(path.join(directory, name), source)
    }
    return directory
  }

  it('drops drafts and sorts newest first', () => {
    const directory = directoryWith({
      'old.md': post("title: 'Old'\ndate: '2026-08-01'"),
      'new.md': post("title: 'New'\ndate: '2026-08-30'"),
      'hidden.md': post("title: 'Hidden'\ndate: '2026-09-01'\ndraft: true"),
      'notes.txt': 'not an article',
    })

    expect(getArticles(directory).map(article => article.slug)).toEqual([
      'new',
      'old',
    ])
    expect(getArticleBySlug('hidden', directory)).toBeUndefined()
    expect(getArticleBySlug('new', directory)?.title).toBe('New')
  })

  it('returns nothing for a missing directory', () => {
    expect(getArticles(path.join(os.tmpdir(), 'no-such-articles'))).toEqual(
      []
    )
  })

  it('publishes no posts while every remaining article is a draft', () => {
    const directory = path.join(__dirname, '..', 'articles')

    expect(
      getArticles(directory)
        .map(article => article.slug)
        .sort()
    ).toEqual([])
  })
})
