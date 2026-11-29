import posthog from "posthog-js"

import { scrubEvent } from "@/lib/posthog-scrub"

/**
 * Product analytics and browser error tracking (posthog-js), initialised once
 * from `src/components/Analytics.astro`. Copied from Shareling
 * `web/src/lib/posthog/client.ts`.
 *
 * Cookieless: `persistence: 'memory'` stores nothing in the browser. Pageviews,
 * page leaves, web vitals and uncaught exceptions are on; autocapture, session
 * recording, surveys, heatmaps and remote flags are locked off so a PostHog
 * project toggle cannot widen capture. No key means no init and no send.
 *
 * The project ("COMMON - MA", 225153) is shared with other Coduo sites, so
 * every event carries `product: "skilltopia"`.
 */

let initialised = false

export function initPostHog(): void {
  if (initialised) return
  const key = import.meta.env.NEXT_PUBLIC_POSTHOG_KEY
  if (!key) return
  initialised = true
  posthog.init(key, {
    // PostHog's managed proxy on the Coduo domain, past ad blockers that
    // refuse *.posthog.com. It carries no coduo.co cookies. PostHog sees
    // the visitor's address here, so the privacy page's "drops your IP
    // address" rests on project 225153's "Discard client IP data" setting
    // (`anonymize_ips`) as well as the `$ip: null` scrub. Keep it on.
    api_host: "https://p.coduo.co",
    ui_host: "https://eu.posthog.com",
    capture_pageview: "history_change",
    capture_exceptions: true,
    autocapture: false,
    disable_session_recording: true,
    disable_surveys: true,
    capture_heatmaps: false,
    capture_dead_clicks: false,
    advanced_disable_flags: true,
    capture_performance: { web_vitals: true, network_timing: false },
    persistence: "memory",
    person_profiles: "identified_only",
    before_send: scrubEvent,
  })
  posthog.register({
    product: "skilltopia",
    environment: import.meta.env.PROD ? "production" : "development",
  })
}
