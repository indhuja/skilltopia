/**
 * Shared `before_send` scrub for the browser (posthog-js) and server
 * (posthog-node) PostHog clients. Harvested from Gitsu's landing error
 * forwarder and Web Analytics plane (github-projects
 * `landing/app/_analytics/{error-forwarder,web-analytics}.ts`).
 *
 * - Redacts secret- and email-shaped substrings from every string property.
 *   `token` is left alone: it is the project key posthog-js stamps on every
 *   event, and ingestion silently drops an event whose token is redacted.
 * - Cuts every http(s) URL, alone or inside a message, at its first `?` or `#`, so OAuth `code`, `next` and other
 *   query values never leave the app.
 * - Drops `$exception` events that are Next.js control flow, not defects.
 */

const REDACTIONS: ReadonlyArray<readonly [RegExp, string]> = [
  [/\b(gh[pousr]_[A-Za-z0-9]{16,}|github_pat_[A-Za-z0-9_]{20,})\b/g, "[redacted-token]"],
  [/\b(sk|pk)-[A-Za-z0-9_-]{16,}\b/g, "[redacted-token]"],
  [/\bsb_(secret|publishable)_[A-Za-z0-9_-]{16,}\b/g, "[redacted-token]"],
  [/\bre_[A-Za-z0-9_]{16,}\b/g, "[redacted-token]"],
  [/\bph[cx]_[A-Za-z0-9]{16,}\b/g, "[redacted-token]"],
  [/\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\b/g, "[redacted-token]"],
  [/\bBearer\s+[A-Za-z0-9._-]{8,}/gi, "Bearer [redacted-token]"],
  // Starts after a delimiter and ends on an alphabetic TLD outside a path, so
  // a pnpm frame like `.pnpm/next@16.3.8_react-dom@19.3.1/...` survives.
  [
    /(?<=^|[\s<>()[\]:;,"'=])[^\s@<>()[\]:;,"'/]+@(?:[A-Za-z0-9-]+\.)+[A-Za-z]{2,}(?![\w/-]|\.\w)/g,
    "[redacted-email]",
  ],
]

/** Next.js control flow and browser noise that is not a fixable defect. */
const FRAMEWORK_NOISE: readonly RegExp[] = [
  /^NEXT_REDIRECT/,
  /^NEXT_NOT_FOUND/,
  /^NEXT_HTTP_ERROR_FALLBACK/,
  /^DYNAMIC_SERVER_USAGE/,
  /Router action dispatched before initialization/,
  /ResizeObserver loop (limit exceeded|completed)/i,
]

/** Keys whose value must reach PostHog untouched. */
const PRESERVED_KEYS = new Set(["token", "api_key"])

export function redactText(text: string): string {
  let out = text
  for (const [pattern, replacement] of REDACTIONS) {
    out = out.replace(pattern, replacement)
  }
  return out
}

export function isFrameworkNoise(message: string): boolean {
  return FRAMEWORK_NOISE.some((pattern) => pattern.test(message))
}

function scrubValue(value: unknown): unknown {
  if (typeof value === "string") {
    return redactText(value).replace(/\b(https?:\/\/[^\s?#"'<>]*)[?#][^\s"'<>]*/gi, "$1")
  }
  if (Array.isArray(value)) return value.map(scrubValue)
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {}
    for (const [key, inner] of Object.entries(value)) {
      // A search engine's `q`, which posthog-js records as `ph_keyword`.
      if (key.endsWith("ph_keyword")) continue
      out[key] = PRESERVED_KEYS.has(key) ? inner : scrubValue(inner)
    }
    return out
  }
  return value
}

/** The messages of an `$exception` event, for the noise check. */
function exceptionMessages(properties: Record<string, unknown>): string[] {
  const list = properties.$exception_list
  const values = Array.isArray(list)
    ? list.map((entry) => (entry as { value?: unknown })?.value)
    : []
  return [...values, properties.$exception_message].filter(
    (value): value is string => typeof value === "string",
  )
}

export type ScrubbableEvent = {
  event: string
  properties?: Record<string, unknown>
  $set?: Record<string, unknown>
  $set_once?: Record<string, unknown>
}

/**
 * Scrub one event in place and return it, or `null` to drop it. Typed loosely
 * so both SDKs' `before_send` accept it.
 */
export function scrubEvent<T extends ScrubbableEvent>(event: T | null): T | null {
  if (!event) return null
  const properties = event.properties ?? {}
  if (event.event === "$exception" && exceptionMessages(properties).some(isFrameworkNoise)) {
    return null
  }
  event.properties = {
    ...(scrubValue(properties) as Record<string, unknown>),
    $ip: null,
    $geoip_disable: true,
  }
  if (event.$set) event.$set = scrubValue(event.$set) as Record<string, unknown>
  if (event.$set_once) event.$set_once = scrubValue(event.$set_once) as Record<string, unknown>
  return event
}
