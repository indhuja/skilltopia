/// <reference types="astro/client" />

// The Worker reads no secrets: the site is static. Declared so the route tests
// can call `exports.default.fetch`; no Workers types package is installed.
declare module "cloudflare:workers" {
  export const exports: { default: { fetch(request: Request): Promise<Response> } }
}

// Inlined at build time by astro.config.mjs; the browser client reads it.
interface ImportMetaEnv {
  readonly NEXT_PUBLIC_POSTHOG_KEY?: string
}
