import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { MarkdownContent } from './markdown-content'

// react-markdown passes its hast `node` to every component override. Spreading
// the rest props onto the DOM wrote `node="[object Object]"` onto every link
// and code span of every content page (#863).
const content = [
  'See [the guide](/docs/getting-started) and [GitHub](https://github.com).',
  '',
  'Run `npm install` first.',
  '',
  '```bash',
  'npm run dev',
  '```',
].join('\n')

function render() {
  return renderToStaticMarkup(
    <MarkdownContent content={content} headings={[]} />
  )
}

describe('MarkdownContent (#863)', () => {
  it('never writes the hast node onto the DOM', () => {
    const html = render()
    expect(html).toContain('<code')
    expect(html).not.toContain('node=')
  })

  it('opens external links in a new tab without a referrer', () => {
    const html = render()
    expect(html).toMatch(
      /<a href="https:\/\/github\.com" target="_blank" rel="noreferrer"/
    )
  })

  it('keeps internal links in the same tab', () => {
    const html = render()
    expect(html).toMatch(/<a href="\/docs\/getting-started" class="/)
  })
})
