#!/usr/bin/env bash
# usage: deploy.sh <dev|prod>
# Builds skilltopia with its public build-time PostHog key from Infisical <env>, then deploys
# the Worker. The site has no runtime secrets. Run from web/, signed in to Infisical and Wrangler. A plain `astro build` ships no PostHog browser key:
# the client reads import.meta.env at build time, not from Worker secrets.
set -euo pipefail
ENV=${1:-}
[ "$ENV" = dev ] || [ "$ENV" = prod ] || { echo "usage: $0 <dev|prod>"; exit 2; }
I=(--domain https://eu.infisical.com --projectId 98b67832-dfaa-4123-a9bf-784263d27b56 --env "$ENV" --silent --plain)
NEXT_PUBLIC_POSTHOG_KEY=$(infisical secrets get NEXT_PUBLIC_POSTHOG_KEY --path /products/skilltopia "${I[@]}" | tr -d '\n')
[ -n "$NEXT_PUBLIC_POSTHOG_KEY" ] || { echo "EMPTY NEXT_PUBLIC_POSTHOG_KEY in /products/skilltopia"; exit 1; }
export NEXT_PUBLIC_POSTHOG_KEY
# A dev build sets astro.config.mjs `site` to workers.dev; canonicals and the sitemap stay www (routes.ts SITE_URL).
[ "$ENV" = dev ] && export SITE_URL=${SITE_URL:-https://skilltopia.hello8073.workers.dev}
pnpm build
grep -rqF "$NEXT_PUBLIC_POSTHOG_KEY" dist/client/skilltopia/_astro || { echo "built bundle has no PostHog key"; exit 1; }
pnpm wrangler deploy --config wrangler.jsonc
