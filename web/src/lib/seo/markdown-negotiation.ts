/*
 * Content negotiation for the markdown twins: the blog's (#843), then every
 * collection entry and single page (#846). Coding agents send
 * `Accept: text/markdown`; browsers put `text/html` first. `landing/proxy.ts`
 * calls these, and they stay here so the root vitest run can reach them.
 */

/** The `q` of the first Accept entry naming `type` exactly; 0 if absent. */
function acceptEntry(accept: string, type: string) {
  const entries = accept.split(',')

  for (let index = 0; index < entries.length; index += 1) {
    const [name, ...params] = entries[index].split(';')
    if (name.trim().toLowerCase() !== type) continue

    const q = params
      .map(param => param.trim().match(/^q=([\d.]+)$/i))
      .find(Boolean)
    const quality = q ? Number(q[1]) : 1
    return { quality: Number.isFinite(quality) ? quality : 0, index }
  }

  return { quality: 0, index: Number.POSITIVE_INFINITY }
}

/**
 * True when the request names `text/markdown` and ranks it above
 * `text/html`: by `q`, then by order on a tie. A wildcard never counts, so
 * `*\/*` alone is HTML.
 */
export function prefersMarkdown(accept: string | null): boolean {
  if (!accept) return false

  const markdown = acceptEntry(accept, 'text/markdown')
  const html = acceptEntry(accept, 'text/html')

  if (markdown.quality === 0) return false
  if (markdown.quality !== html.quality) return markdown.quality > html.quality
  return markdown.index < html.index
}

/** Path prefixes whose unknown children are a 404, never a rendered shell. */
const ENTRY_PREFIXES = /^\/(?:blog|compare|features|guides|docs)\/[^/]+$/

/** The app route that answers an entry's markdown twin. */
export function twinRoute(entry: { kind: string; slug: string }): string {
  return entry.kind === 'blog'
    ? `/blog.md/${entry.slug}`
    : `/content.md/${entry.kind}/${entry.slug}`
}

/**
 * Registry pages with a markdown twin: home (#954: `llms.txt` as markdown, so
 * `/` answers `Accept: text/markdown`), the hub, and each collection index.
 * Home's public copy is `/index.md`; every other page's is `<page>.md`.
 */
export const PAGE_TWINS: Readonly<Record<string, string>> = {
  '/': '/index.md',
  '/resources': '/resources.md',
  '/guides': '/collection.md/guides',
  '/compare': '/collection.md/compare',
  '/features': '/collection.md/features',
  '/docs': '/collection.md/docs',
}

/** The public URL path of a page's markdown copy: `/x` → `/x.md`, `/` → `/index.md`. */
export function markdownPath(pagePath: string): string {
  return pagePath === '/' ? '/index.md' : `${pagePath}.md`
}

/**
 * The `Link` value an HTML page carries so an agent finds its markdown copy
 * without guessing the URL (#954). Relative, so a preview names itself.
 */
export function markdownAlternateLink(pagePath: string): string {
  return `<${markdownPath(pagePath)}>; rel="alternate"; type="text/markdown"`
}

/**
 * Page path → the app route that serves its markdown: every registry page in
 * `PAGE_TWINS`, and every published entry's path → its twin route.
 */
export function buildMarkdownTwins(
  entries: readonly { kind: string; slug: string; path: string }[]
): Record<string, string> {
  return Object.fromEntries([
    ...Object.entries(PAGE_TWINS),
    ...entries.map(entry => [entry.path, twinRoute(entry)]),
  ])
}

export type MarkdownRequest =
  /** Not a page with a twin: let it through untouched. */
  | { readonly kind: 'none' }
  /** An unpublished or unknown entry under a collection: answer 404. */
  | { readonly kind: 'not-found' }
  /**
   * A page with a twin. `forced` is the `.md` URL itself, always markdown;
   * otherwise the Accept header decides.
   */
  | { readonly kind: 'twin'; readonly route: string; readonly forced: boolean }

export function classifyMarkdownRequest(
  pathname: string,
  twins: Readonly<Record<string, string>>
): MarkdownRequest {
  const clean = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname
  const forced = clean.endsWith('.md')
  const page = forced ? clean.slice(0, -3) : clean

  if (Object.hasOwn(twins, page)) {
    return { kind: 'twin', route: twins[page], forced }
  }
  if (ENTRY_PREFIXES.test(page)) return { kind: 'not-found' }
  return { kind: 'none' }
}
