import { exports } from "cloudflare:workers"
import { describe, expect, it } from "vitest"

const SITE = "https://www.coduo.co"
const get = (path: string) => exports.default.fetch(new Request(`${SITE}${path}`, { redirect: "manual" }))
const text = async (path: string) => (await get(path)).text()

const POSTS = [
  "installing-skills-without-folder-juggling",
  "one-skill-many-agents",
  "project-scoped-skills",
  "reading-a-skill-before-you-trust-it",
  "why-agent-skills-need-a-home",
]
const PAGES = ["", "/blog", ...POSTS.map((s) => `/blog/${s}`), "/privacy"]

describe("pages", () => {
  it.each(PAGES)("/skilltopia%s: 200, title, own canonical, PostHog snippet", async (path) => {
    const response = await get(`/skilltopia${path}`)
    expect(response.status).toBe(200)
    const html = await response.text()
    expect(html).toMatch(/<title>[^<]+<\/title>/)
    expect(html).toContain(`<link rel="canonical" href="https://www.coduo.co/skilltopia${path}">`)
    const head = html.slice(0, html.indexOf("</head>"))
    expect(head).toMatch(/<script type="module" src="\/skilltopia\/_astro\/Analytics\.astro[^"]*\.js">/)
  })
})

describe("landing", () => {
  it("renders hero, marquee, features, FAQ and closing call to action", async () => {
    const html = await text("/skilltopia")
    expect(html).toContain("Explore, install &amp; manage skills")
    expect(html).toContain("find-skills")
    expect(html).toContain("One place for all your agent skills")
    expect(html).toContain("Frequently Asked Questions")
    expect(html).toContain("Still copying folders around?")
  })

  it("keeps the old site's title and meta description", async () => {
    const html = await text("/skilltopia")
    expect(html).toContain("<title>Skilltopia - Skills Manager</title>")
    expect(html).toContain(
      '<meta name="description" content="Skilltopia finds skills from across the open catalog and installs them into Claude Code, Codex, Cursor, Copilot, and 70+ other agents — per provider or per project.">'
    )
  })

  it("links Journal, Download and GitHub to the old site's targets", async () => {
    const html = await text("/skilltopia")
    expect(html).toContain('href="/skilltopia/blog"')
    expect(html).toContain('href="https://github.com/sahildave/skilltopia/releases"')
    expect(html).toContain('href="https://github.com/sahildave/skilltopia"')
  })

  it.each(["/skilltopia", `/skilltopia/blog/${POSTS[0]}`])("%s: assets live under the base path, none on vercel.app", async (path) => {
    const html = await text(path)
    const refs = [...html.matchAll(/<(?:img|script|link)\b[^>]*?\b(?:src|href)="(\/[^"]*)"/g)].map((m) => m[1])
    expect(refs.length).toBeGreaterThan(0)
    for (const ref of refs) expect(ref.startsWith("/skilltopia/"), ref).toBe(true)
    expect(html).not.toContain("vercel.app")
  })
})

describe("blog list", () => {
  it("links exactly five posts, newest first, with date, category and read time", async () => {
    const html = await text("/skilltopia/blog")
    const links = [...html.matchAll(/href="\/skilltopia\/blog\/([^"]+)"/g)].map((m) => m[1])
    expect(links).toHaveLength(5)
    expect(new Set(links)).toEqual(new Set(POSTS))
    const dates = [...html.matchAll(/<time dateTime="([\d-]+)"/gi)].map((m) => m[1])
    expect(dates).toHaveLength(5)
    expect(dates).toEqual([...dates].sort().reverse())
    expect(html.match(/min read/g)).toHaveLength(5)
    expect(html.match(/uppercase[^>]*>\s*<span[^>]*>[^<]+<\/span>\s*<time/g)).toHaveLength(5)
  })
})

describe("crawlers", () => {
  it("sitemap lists exactly the nine public pages", async () => {
    const xml = await text("/skilltopia/sitemap.xml")
    const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1])
    expect(locs.sort()).toEqual(
      [
        "https://www.coduo.co/skilltopia",
        "https://www.coduo.co/skilltopia/blog",
        ...POSTS.map((s) => `https://www.coduo.co/skilltopia/blog/${s}`),
        "https://www.coduo.co/skilltopia/privacy",
        "https://www.coduo.co/skilltopia/resources",
      ].sort(),
    )
  })

  it.each(["/skilltopia/llms.txt", "/skilltopia/rss.xml"])("%s lists the five posts", async (path) => {
    const body = await text(path)
    for (const slug of POSTS) expect(body, slug).toContain(`/skilltopia/blog/${slug}`)
  })
})

describe("worker layout", () => {
  it("serves rss.xml with the _headers content type", async () => {
    expect((await get("/skilltopia/rss.xml")).headers.get("content-type")).toBe("application/rss+xml; charset=utf-8")
  })

  it.each(["/wrangler.json", "/skilltopia/wrangler.json"])("%s is 404", async (path) => {
    expect((await get(path)).status).toBe(404)
  })
})

describe("removed routes", () => {
  it.each(["signin", "account", "checkout", "download", "terms", "licenses", "api/entitlement", "appcast.xml"])("/skilltopia/%s is 404", async (path) => {
    expect((await get(`/skilltopia/${path}`)).status).toBe(404)
  })
})

describe("privacy", () => {
  it("names PostHog and mentions no account, payment or Stripe", async () => {
    const html = await text("/skilltopia/privacy")
    expect(html).toContain("PostHog")
    expect(html.replace(/<(script|style)[\s\S]*?<\/\1>/g, "")).not.toMatch(/account|payment|stripe/i)
  })
})
