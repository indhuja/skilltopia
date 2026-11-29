import { describe, expect, it } from 'vitest'

import {
  duplicateKeywords,
  isRepoPath,
  lintEntry,
  repoPathOf,
} from '../../scripts/content-lint-rules.mjs'

const EXISTING = new Set(['src/features/onboarding/ProjectPicker.tsx'])
const context = {
  repoPathExists: (path: string) => EXISTING.has(path),
  knownRefs: new Set(['docs/getting-started', 'guides/triage']),
  today: '2026-09-24',
}

/** A compare entry that passes every rule; each test breaks one thing. */
function entry(overrides: Record<string, unknown> = {}) {
  return {
    kind: 'compare',
    file: 'content/compare/x.md',
    wordCount: 1000,
    keyword: 'gitsu vs linear',
    tldr: 'The answer.',
    faq: [
      { q: 'One?', a: 'Yes.' },
      { q: 'Two?', a: 'Yes.' },
      { q: 'Three?', a: 'Yes.' },
    ],
    sources: ['src/features/onboarding/ProjectPicker.tsx', 'https://linear.app'],
    lastChecked: '2026-09-20',
    related: ['guides/triage'],
    firstHand: 'Only here.',
    ...overrides,
  }
}

const lint = (overrides: Record<string, unknown> = {}) =>
  lintEntry(entry(overrides), context)
const rules = (overrides: Record<string, unknown> = {}) => {
  const { failures, warnings } = lint(overrides)
  return {
    failures: failures.map(f => `${f.rule}: ${f.actual}`),
    warnings: warnings.map(w => `${w.rule}: ${w.actual}`),
  }
}

describe('content lint', () => {
  it('passes a complete entry', () => {
    expect(lint()).toEqual({ failures: [], warnings: [] })
  })

  it.each([
    ['guides', 899, 900],
    ['compare', 899, 900],
    ['features', 499, 500],
    ['docs', 499, 500],
    ['pages', 499, 500],
  ])('fails %s under its %s-word floor', (kind, words, floor) => {
    expect(rules({ kind, wordCount: words }).failures).toContain(
      `word-count: ${words} words (floor ${floor})`
    )
    expect(
      rules({ kind, wordCount: floor }).failures.filter(f =>
        f.startsWith('word-count')
      )
    ).toEqual([])
  })

  it('fails a missing keyword or tldr, or fewer than 3 FAQ entries', () => {
    expect(rules({ keyword: undefined }).failures).toEqual(['keyword: missing'])
    expect(rules({ tldr: undefined }).failures).toEqual(['tldr: missing'])
    expect(rules({ faq: [{ q: 'One?', a: 'Yes.' }] }).failures).toEqual([
      'faq: 1 entries (need 3)',
    ])
  })

  it('fails a compare or features entry without sources', () => {
    for (const kind of ['compare', 'features']) {
      expect(rules({ kind, sources: [] }).failures).toContain('sources: missing')
    }
  })

  it('fails a compare entry without lastChecked, and only warns when it is stale', () => {
    expect(rules({ lastChecked: undefined }).failures).toEqual([
      'lastChecked: missing',
    ])
    expect(rules({ lastChecked: '2026-01-01' })).toEqual({
      failures: [],
      warnings: ['lastChecked: 2026-01-01 is 266 days old (over 180)'],
    })
    expect(rules({ lastChecked: '2026-03-28' }).warnings).toEqual([])
  })

  it('fails a repo-path source that does not exist, resolving from the repo root', () => {
    expect(
      rules({ sources: ['src/features/onboarding/ProjectPickerGone.tsx'] })
        .failures
    ).toEqual([
      'sources: src/features/onboarding/ProjectPickerGone.tsx does not exist',
    ])
    expect(
      rules({ sources: ['src/features/onboarding/ProjectPicker.tsx#L40'] })
        .failures
    ).toEqual([])
  })

  it('fails a collection entry without firstHand or without a repo-path source', () => {
    for (const kind of ['compare', 'features', 'guides', 'docs']) {
      expect(rules({ kind, firstHand: undefined }).failures).toContain(
        'firstHand: missing'
      )
      expect(
        rules({ kind, sources: ['https://linear.app/docs'] }).failures
      ).toContain('sources: no repo-path source among 1 external source(s)')
    }
    expect(rules({ kind: 'pages', firstHand: undefined, sources: [] }).failures).toEqual([])
  })

  it('only warns on a related entry that does not exist yet', () => {
    expect(rules({ related: ['guides/not-yet'] })).toEqual({
      failures: [],
      warnings: ['related: guides/not-yet does not exist (yet)'],
    })
  })

  it('leaves blog posts alone', () => {
    expect(lintEntry({ ...entry(), kind: 'blog', wordCount: 1 }, context)).toEqual({
      failures: [],
      warnings: [],
    })
  })
})

describe('repo paths', () => {
  it.each([
    ['src/a.ts', true],
    ['./src/a.ts', true],
    ['https://example.com/a', false],
    ['mailto:x@y.z', false],
    ['//cdn.example.com/a', false],
  ])('%s is a repo path: %s', (source, expected) => {
    expect(isRepoPath(source)).toBe(expected)
  })

  it('drops line anchors and a leading ./', () => {
    expect(repoPathOf('./src/a.ts#L10')).toBe('src/a.ts')
    expect(repoPathOf('src/a.ts:10-20')).toBe('src/a.ts')
  })
})

describe('duplicateKeywords', () => {
  it('fails every page that shares a keyword, ignoring case and spacing', () => {
    const failures = duplicateKeywords([
      { file: 'a.md', keyword: 'github projects desktop app' },
      { file: 'b.md', keyword: 'GitHub  Projects desktop app ' },
      { file: 'c.md', keyword: 'github projects client' },
      { file: 'd.md' },
    ])
    expect(failures.map(f => `${f.file}: ${f.rule}: ${f.actual}`)).toEqual([
      'a.md: duplicate-keyword: "github projects desktop app" is also the keyword of b.md',
      'b.md: duplicate-keyword: "github projects desktop app" is also the keyword of a.md',
    ])
  })

  it('passes distinct keywords', () => {
    expect(
      duplicateKeywords([
        { file: 'a.md', keyword: 'x' },
        { file: 'b.md', keyword: 'y' },
      ])
    ).toEqual([])
  })
})
