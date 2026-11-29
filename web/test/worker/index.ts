// Test-only Worker: the site is fully prerendered, so production is an
// assets-only Worker. This serves the built `dist/client` with the same
// asset settings as wrangler.jsonc.
export default {
  fetch: (request: Request, env: { ASSETS: { fetch(r: Request): Promise<Response> } }) => env.ASSETS.fetch(request),
}
