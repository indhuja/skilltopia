import ReactMarkdown, { type Components } from 'react-markdown'
import remarkGfm from 'remark-gfm'

import type { ArticleHeading } from '../../lib/articles'

function createComponents(headings: ArticleHeading[]): Components {
  let headingIndex = 0
  const getHeadingId = () => {
    const heading = headings[headingIndex]
    headingIndex += 1
    return heading?.id ?? `section-${headingIndex}`
  }

  return {
    h1: ({ children }) => (
      <h2
        id={getHeadingId()}
        className="mt-12 scroll-m-24 text-2xl font-semibold tracking-tight text-ink sm:text-3xl"
      >
        {children}
      </h2>
    ),
    h2: ({ children }) => (
      <h2
        id={getHeadingId()}
        className="mt-12 scroll-m-24 text-2xl font-semibold tracking-tight text-ink sm:text-3xl"
      >
        {children}
      </h2>
    ),
    h3: ({ children }) => (
      <h3
        id={getHeadingId()}
        className="mt-9 scroll-m-24 text-xl font-semibold tracking-tight text-ink"
      >
        {children}
      </h3>
    ),
    p: ({ children }) => (
      <p className="my-5 text-[1.05rem] leading-8 text-ink/75">
        {children}
      </p>
    ),
    strong: ({ children }) => (
      <strong className="font-semibold text-ink">
        {children}
      </strong>
    ),
    em: ({ children }) => (
      <em className="text-ink">{children}</em>
    ),
    // `node` is react-markdown's hast node; spreading it writes
    // node="[object Object]" onto the DOM (#863). Spread first so the
    // attributes below always win.
    // eslint-disable-next-line @typescript-eslint/no-unused-vars -- dropped, see above
    a: ({ children, href, node: _node, ...props }) => {
      const external = href?.startsWith('http')

      return (
        <a
          {...props}
          href={href}
          target={external ? '_blank' : undefined}
          rel={external ? 'noreferrer' : undefined}
          className="text-teal underline decoration-teal/40 underline-offset-4 transition-colors hover:text-ink"
        >
          {children}
        </a>
      )
    },
    ul: ({ children }) => (
      <ul className="my-6 list-disc space-y-2 pl-6 marker:text-teal">
        {children}
      </ul>
    ),
    ol: ({ children }) => (
      <ol className="my-6 list-decimal space-y-2 pl-6 marker:text-teal">
        {children}
      </ol>
    ),
    li: ({ children }) => (
      <li className="pl-2 text-[1.05rem] leading-8 text-ink/75">
        {children}
      </li>
    ),
    blockquote: ({ children }) => (
      <blockquote className="my-8 border-s-2 border-teal/70 bg-teal/[0.06] px-5 py-1 text-ink sm:px-6">
        {children}
      </blockquote>
    ),
    hr: () => (
      <hr className="my-10 border-0 border-t border-hairline/70" />
    ),
    pre: ({ children }) => (
      <pre className="my-8 overflow-x-auto rounded-lg border border-hairline/70 bg-[#080909] p-5 text-sm leading-7 text-teal/90">
        {children}
      </pre>
    ),
    // eslint-disable-next-line @typescript-eslint/no-unused-vars -- hast node, see `a`
    code: ({ children, className, node: _node, ...props }) => (
      <code
        {...props}
        className={
          className
            ? 'font-mono text-[0.9em] text-teal/90'
            : 'rounded bg-teal/[0.06] px-1.5 py-0.5 font-mono text-[0.9em] text-ink'
        }
      >
        {children}
      </code>
    ),
    table: ({ children }) => (
      <div className="my-8 overflow-x-auto rounded-lg border border-hairline/70">
        <table className="min-w-full border-collapse text-start text-sm">
          {children}
        </table>
      </div>
    ),
    thead: ({ children }) => (
      <thead className="bg-teal/[0.06] text-xs uppercase tracking-[0.12em] text-ink/75">
        {children}
      </thead>
    ),
    th: ({ children }) => (
      <th className="border-b border-hairline/70 px-4 py-3 text-start font-medium">
        {children}
      </th>
    ),
    td: ({ children }) => (
      <td className="border-b border-hairline/70 px-4 py-3 text-ink/75 last:border-b-0">
        {children}
      </td>
    ),
    img: ({ src, alt, title }) => (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={src ?? ''}
        alt={alt ?? ''}
        title={title}
        loading="lazy"
        className="my-8 h-auto w-full rounded-lg border border-hairline/70"
      />
    ),
  }
}

export function MarkdownContent({
  content,
  headings,
}: {
  content: string
  headings: ArticleHeading[]
}) {
  return (
    <div className="min-w-0">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={createComponents(headings)}
        skipHtml
      >
        {content}
      </ReactMarkdown>
    </div>
  )
}
