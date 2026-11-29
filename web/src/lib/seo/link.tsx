import type { AnchorHTMLAttributes } from 'react'

import { BASE_PATH } from './routes'

/*
 * Astro kit: stands in for `next/link` in the kit's React files
 * (`article-card.tsx`). Next's basePath prefixes a `<Link>` href; Astro does
 * not, so a site-relative href gets the base path here.
 */
export default function Link({ href, ...props }: AnchorHTMLAttributes<HTMLAnchorElement> & { href: string; prefetch?: boolean }) {
  const { prefetch: _prefetch, ...rest } = props
  return <a href={href.startsWith('/') ? `${BASE_PATH}${href === '/' ? '' : href}` : href} {...rest} />
}
