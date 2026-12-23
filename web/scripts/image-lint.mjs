import fs from 'node:fs'
import path from 'node:path'
import { parseArgs } from 'node:util'

import sharp from 'sharp'

import { applyExceptions, DEFAULT_LIMITS, lintPage, pagePath, parseHeaders } from './image-lint-rules.mjs'

const USAGE = `usage: image-lint.mjs <build folder> [options]
  --site <origin>          the site's own origin, so its absolute image URLs are checked as files
  --base </slug>           the base path, for a build folder that does not hold it as a folder
  --worker <wrangler.json> the built Worker's config, to read pages rendered on demand
  --route </path>          a page rendered on demand, base path included (repeat)
  --var <NAME=value>       a variable that Worker needs to answer (repeat)
  --exceptions <file>      JSON list of { name, rule, image, page?, reason }
  --max-kb <n>             largest image, default ${DEFAULT_LIMITS.imageKb}
  --budget-kb <n>          largest total loaded at once per page, default ${DEFAULT_LIMITS.earlyKb}
  --hashed <folder>        the hashed assets folder, default _astro`

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    site: { type: 'string', default: 'http://localhost' },
    base: { type: 'string', default: '' },
    worker: { type: 'string' },
    route: { type: 'string', multiple: true, default: [] },
    var: { type: 'string', multiple: true, default: [] },
    exceptions: { type: 'string' },
    'max-kb': { type: 'string', default: String(DEFAULT_LIMITS.imageKb) },
    'budget-kb': { type: 'string', default: String(DEFAULT_LIMITS.earlyKb) },
    hashed: { type: 'string', default: '_astro' },
  },
})
const limits = { imageKb: Number(values['max-kb']), earlyKb: Number(values['budget-kb']) }
const [folder] = positionals
if (positionals.length !== 1 || !Object.values(limits).every(limit => limit > 0) || values.route.length > 0 !== Boolean(values.worker)) {
  console.error(USAGE)
  process.exit(2)
}

const origin = new URL(values.site).origin
const base = values.base.replace(/\/+$/, '')
const assets = new Map()

function decoded(pathname) {
  try {
    return decodeURIComponent(pathname)
  } catch {
    return pathname
  }
}

function builtFile(pathname) {
  const file = path.join(folder, decoded(base && pathname.startsWith(`${base}/`) ? pathname.slice(base.length) : pathname))
  return fs.statSync(file, { throwIfNoEntry: false })?.isFile() ? file : null
}

async function measure(file) {
  const image = sharp(file)
  try {
    const { width, format } = await image.metadata()
    const isVector = format === 'svg'
    return { bytes: fs.statSync(file).size, width, isVector, isOpaque: !isVector && (await image.stats()).isOpaque }
  } catch {
    return { isUnreadable: true }
  }
}

const localPath = url => (new URL(url).origin === origin ? new URL(url).pathname : null)
const headersFile = path.join(folder, '_headers')
let worker = null
const site = {
  limits,
  hashedFolder: values.hashed,
  headers: fs.existsSync(headersFile) ? parseHeaders(fs.readFileSync(headersFile, 'utf8')) : [],
  localPath,
  readText(url) {
    const pathname = localPath(url)
    const file = pathname && builtFile(pathname)
    return file ? fs.readFileSync(file, 'utf8') : null
  },
  asset(pathname) {
    if (!assets.has(pathname)) {
      const file = builtFile(pathname)
      assets.set(pathname, file ? measure(file) : null)
    }
    return assets.get(pathname)
  },
  async answersImage(pathname) {
    if (builtFile(pathname)) return true
    const response = await worker?.fetch(`${origin}${pathname}`)
    return Boolean(response?.ok && response.headers.get('content-type')?.startsWith('image/'))
  },
}

const problems = []
const htmlFiles = fs.existsSync(folder) ? fs.readdirSync(folder, { recursive: true }).filter(file => file.endsWith('.html')).sort() : []
const pages = htmlFiles.map(file => ({
  page: `${base}${pagePath(file)}`,
  html: fs.readFileSync(path.join(folder, file), 'utf8'),
}))

if (values.worker) {
  const { unstable_startWorker } = await import('wrangler')
  worker = await unstable_startWorker({
    config: values.worker,
    bindings: Object.fromEntries(
      values.var.map(pair => [pair.slice(0, pair.indexOf('=')), { type: 'plain_text', value: pair.slice(pair.indexOf('=') + 1) }])
    ),
    dev: { server: { port: 0 }, inspector: false, logLevel: 'none' },
  })
  for (const route of values.route) {
    const response = await worker.fetch(`${origin}${route}`)
    if (response.ok) pages.push({ page: route, html: await response.text() })
    else problems.push(`the built Worker answered ${response.status} for ${route}`)
  }
}
if (pages.length === 0) problems.push(`no pages in ${folder}; build the site first`)

const findings = []
const remote = new Set()
const unmatched = new Set()
let images = 0
let heaviest = { page: '', bytes: 0 }
for (const { page, html } of pages) {
  const result = await lintPage(html, { pageUrl: `${origin}${page}`, site })
  findings.push(...result.findings.map(finding => ({ page, ...finding })))
  result.remote.forEach(url => remote.add(url))
  result.unmatchedSelectors.forEach(selector => unmatched.add(selector))
  images += result.images
  if (result.earlyBytes > heaviest.bytes) heaviest = { page, bytes: result.earlyBytes }
}
await worker?.dispose()

const exceptions = values.exceptions ? JSON.parse(fs.readFileSync(values.exceptions, 'utf8')) : []
const { failures, excused, problems: exceptionProblems } = applyExceptions(findings, exceptions)
problems.push(...exceptionProblems)

for (const { page, image, rule, actual, fix } of failures) {
  console.error(`FAIL  ${page}  ${image}\n      ${rule}: ${actual}. Fix: ${fix}.`)
}
for (const problem of problems) console.error(`FAIL  ${problem}`)

const failed = failures.length + problems.length
console.log(`image-lint: ${pages.length} page(s), ${images} image(s), ${failed} failure(s), ${excused} excused`)
console.log(
  `image-lint: most loaded at once: ${Math.round(heaviest.bytes / 1024)} KB${heaviest.page && ` on ${heaviest.page}`}, budget ${limits.earlyKb} KB`
)
const notChecked = [
  'images that scripts add in the browser, client:only islands included',
  'whether sizes and width match what the stylesheet draws, and whether a first-screen mark is true',
  values.worker
    ? 'pages rendered on demand, other than the --route pages, which are read signed out'
    : 'pages rendered on demand: pass --worker and --route to read them',
]
if (remote.size > 0) notChecked.push(`weight, size, blur and caching of ${remote.size} remote image(s): ${[...remote].slice(0, 5).join(', ')}`)
if (unmatched.size > 0) notChecked.push(`CSS backgrounds it cannot match to an element: ${[...unmatched].join(', ')}`)
console.log(`image-lint: not checked:\n${notChecked.map(line => `  - ${line}`).join('\n')}`)
process.exit(failed > 0 ? 1 : 0)
