import Link from '@/lib/seo/link'

import type { Entry } from '../../lib/content'
import { BASE_PATH } from '../../lib/seo/routes'

const CARD_VISUALS = [
  { background: '#123b36', accent: '#02b09d' },
  { background: '#25231d', accent: '#e0c37b' },
  { background: '#192e40', accent: '#7bbce0' },
  { background: '#2b2134', accent: '#c695e8' },
  { background: '#36231f', accent: '#ef9e7b' },
]

function ArrowUpRight() {
  return (
    <svg
      aria-hidden="true"
      className="size-4 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M7 17 17 7M7 7h10v10" />
    </svg>
  )
}

export function ArticleCard({
  article,
  index,
}: {
  article: Entry
  index: number
}) {
  const visual = CARD_VISUALS[index % CARD_VISUALS.length]
  const number = String(index + 1).padStart(2, '0')

  return (
    <Link
      href={article.path}
      className="group flex h-full flex-col overflow-hidden rounded-[28px] border border-hairline/70 bg-card-surface transition-all duration-300 hover:-translate-y-1 hover:border-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/80"
    >
      <div
        className="relative aspect-[16/10] overflow-hidden border-b border-hairline/70"
        style={{ backgroundColor: visual.background }}
      >
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-cover bg-center opacity-20 mix-blend-screen transition-transform duration-500 group-hover:scale-105"
          style={{ backgroundImage: `url(${BASE_PATH}/design/dots.png)` }}
        />
        <div
          aria-hidden="true"
          className="absolute -right-16 -top-20 size-64 rounded-full border transition-transform duration-500 group-hover:translate-x-3 group-hover:translate-y-3"
          style={{ borderColor: `${visual.accent}99` }}
        />
        <div
          aria-hidden="true"
          className="absolute -bottom-24 -left-14 size-52 rounded-full border transition-transform duration-500 group-hover:-translate-x-2 group-hover:translate-y-2"
          style={{ borderColor: `${visual.accent}66` }}
        />
        <div className="absolute inset-0 flex items-end justify-between p-6 md:p-7">
          <span
            className="font-mono text-xs tracking-[0.2em]"
            style={{ color: visual.accent }}
          >
            {number}
          </span>
          <span className="font-display text-[clamp(3.5rem,9vw,7rem)] leading-none text-ink/90">
            {number}
          </span>
        </div>
      </div>

      <div className="flex flex-1 flex-col gap-5 p-6 md:p-7">
        <div className="flex flex-1 flex-col gap-3">
          <h2 className="font-display line-clamp-2 overflow-hidden pb-1.5 text-3xl leading-8 tracking-[-0.02em] text-ink lg:pb-2">
            {article.title}
          </h2>
          <p className="text-base leading-6 text-subtle">
            {article.description}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-[0.68rem] font-medium uppercase tracking-[0.16em] text-subtle">
          <span className="rounded-full border border-hairline/70 px-2.5 py-1 text-secondary">
            {article.category}
          </span>
          <time dateTime={article.date}>{article.formattedDate}</time>
        </div>

        <div className="flex items-center justify-between border-t border-hairline/60 pt-4 text-sm text-ink/80">
          <span>{article.readTime} min read</span>
          <span className="inline-flex items-center gap-1.5 text-secondary">
            Read article
            <ArrowUpRight />
          </span>
        </div>
      </div>
    </Link>
  )
}
