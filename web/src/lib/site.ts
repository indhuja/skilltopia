/**
 * The product's site URL, `https://www.coduo.co/skilltopia`, from `site` + `base`
 * in astro.config.mjs. Every absolute URL (redirects, Apple's redirect URI)
 * is built here, never from the request host: behind the coduo.co rewrite
 * the Worker sees its own workers.dev host.
 */
export const basePath = import.meta.env.BASE_URL.replace(/\/+$/, "")

export const siteUrl = `${new URL(import.meta.env.SITE).origin}${basePath}`

/** An absolute URL under the site URL. `path` is site-relative and starts with `/`. */
export function url(path: string): string {
  if (!path.startsWith("/")) throw new Error(`path must start with "/" (got ${JSON.stringify(path)})`)
  return `${siteUrl}${path}`
}

/**
 * A request path relative to the base path (`/skilltopia/account` → `/account`),
 * or null for a path outside it.
 */
export function sitePath(pathname: string): string | null {
  if (pathname === basePath) return "/"
  if (!pathname.startsWith(`${basePath}/`)) return null
  return pathname.slice(basePath.length).replace(/(.)\/+$/, "$1")
}

/**
 * The Supabase auth cookie path. Every coduo.co product shares one origin and
 * one Supabase project, so they share one cookie name; the path is what keeps
 * signing out of one product from signing you out of another.
 */
export const authCookiePath = basePath || "/"
