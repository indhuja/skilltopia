import { assert, test } from "vitest"

import { type ScrubbableEvent, scrubEvent } from "../src/lib/posthog-scrub"

const scrub = (event: ScrubbableEvent) => scrubEvent(event)

const KEY = "phc_FakeKeyForTests0000000000000000000000000000"

test("keeps the project token, redacts secrets and emails elsewhere", () => {
  const event = scrub({
    event: "$exception",
    properties: {
      token: KEY,
      $exception_message: `failed for a@b.co with ${KEY} and sb_secret_abcdefghijklmnop1234`,
    },
  })
  assert.strictEqual(event?.properties?.token, KEY)
  assert.strictEqual(
    event?.properties?.$exception_message,
    "failed for [redacted-email] with [redacted-token] and [redacted-token]",
  )
  assert.strictEqual(event?.properties?.$ip, null)
})

test("cuts every URL at its query, including inside $set", () => {
  const event = scrub({
    event: "$pageview",
    properties: {
      $current_url: "https://coduo.co/managed-agents/auth/callback?code=abc&next=/x",
      $search_engine_ph_keyword: "secret search",
    },
    $set_once: { $initial_current_url: "https://coduo.co/a#frag" },
  })
  assert.strictEqual(event?.properties?.$current_url, "https://coduo.co/managed-agents/auth/callback")
  assert.strictEqual("$search_engine_ph_keyword" in (event?.properties ?? {}), false)
  assert.strictEqual(event?.$set_once?.$initial_current_url, "https://coduo.co/a")
})

test("drops browser noise exceptions, keeps real ones", () => {
  const redirect = scrub({
    event: "$exception",
    properties: {
      $exception_list: [{ type: "Error", value: "ResizeObserver loop completed with undelivered notifications." }],
    },
  })
  assert.strictEqual(redirect, null)
  const real = scrub({
    event: "$exception",
    properties: {
      $exception_list: [{ type: "TypeError", value: "x is undefined" }],
    },
  })
  assert.notStrictEqual(real, null)
})

test("leaves pnpm package paths in stack frames alone", () => {
  const frame =
    "at x (/app/node_modules/.pnpm/next@16.3.8_react-dom@19.3.1_x/node_modules/next/dist/x.js:1:2)"
  const event = scrub({
    event: "$exception",
    properties: { $exception_message: frame },
  })
  assert.strictEqual(event?.properties?.$exception_message, frame)
})

test("cuts the query off a URL inside a longer message", () => {
  const event = scrub({
    event: "$exception",
    properties: {
      $exception_message: "Failed at https://x.co/cb?code=abc&next=/y then http://a.io/p#t ok",
    },
  })
  assert.strictEqual(
    event?.properties?.$exception_message,
    "Failed at https://x.co/cb then http://a.io/p ok",
  )
})
