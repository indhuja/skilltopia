// @ts-check
/* global process */
import { defineConfig } from "astro/config";
import cloudflare from "@astrojs/cloudflare";
import react from "@astrojs/react";
import tailwindcss from "@tailwindcss/vite";

import { siteImages } from "./src/images/site-images-plugin.mjs";

// Served at coduo.co/skilltopia through the coduo.co rewrite (prefix kept).
// `site` + `base` are the product's site URL: src/lib/site.ts builds every
// absolute URL from them, never from the request host.
export default defineConfig({
  // SITE_URL overrides the origin for a dev deploy on workers.dev (deploy.sh dev sets it).
  site: process.env.SITE_URL || "https://www.coduo.co",
  base: "/skilltopia",
  output: "static",
  // Share images (satori + resvg) and the content loader (node:fs) prerender
  // under Node at build; nothing native reaches the Worker.
  adapter: cloudflare({ prerenderEnvironment: "node", imageService: "compile" }),
  integrations: [react()],
  // No Astro sessions: without this the adapter adds a SESSION KV binding that deploy would provision.
  session: false,
  vite: {
    plugins: [tailwindcss(), siteImages()],
    // In dev the workerd `ssr` environment pre-bundles every route's deps,
    // share-image routes included, and rolldown cannot load resvg's native
    // .node binary (UNLOADABLE_DEPENDENCY, dev server never starts). The
    // adapter forwards this exclude into its server environments.
    optimizeDeps: { exclude: ["@resvg/resvg-js"] },
    // The browser PostHog key, inlined at build time; empty when unset.
    define: { "import.meta.env.NEXT_PUBLIC_POSTHOG_KEY": JSON.stringify(/** @type {any} */ (globalThis).process.env.NEXT_PUBLIC_POSTHOG_KEY ?? "") },
  },
});
