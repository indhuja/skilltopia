import type { APIRoute } from "astro"

/**
 * Unmatched paths. On demand so the adapter builds a Worker: with every page
 * prerendered it emits an assets-only config rooted at `dist/client/skilltopia`,
 * which 404s every `/skilltopia/*` URL and serves its own `wrangler.json`.
 */
export const prerender = false

export const GET: APIRoute = () => new Response("Not found", { status: 404 })
