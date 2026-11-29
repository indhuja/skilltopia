/**
 * IndexNow ping (#846): asks IndexNow search engines to recrawl pages after a
 * production deploy.
 *
 *   npm run seo:indexnow -- <base-url> [urls…] [--dry-run]
 *
 * With no URLs it sends every sitemap URL, built from the same registry and
 * loader as `sitemap.xml`. `--dry-run` prints the payload and sends nothing.
 * The key is `public/<key>.txt`, public by design: the engine fetches it from
 * the site to prove the ping came from its owner.
 */
import fs from 'node:fs'
import path from 'node:path'

import { getAllEntries } from '../src/lib/content.ts'
import { buildSitemap } from '../src/lib/seo/crawl.ts'
import { PAGES } from '../src/lib/seo/routes.ts'

const ENDPOINT = 'https://api.indexnow.org/indexnow'
const ROOT = path.resolve(import.meta.dirname, '..')

const args = process.argv.slice(2)
const dryRun = args.includes('--dry-run')
const [base, ...urls] = args
  .filter(arg => arg !== '--dry-run')
  .map(arg => arg.replace(/\/+$/, ''))

if (!base || !/^https?:\/\//.test(base)) {
  console.error('usage: npm run seo:indexnow -- <base-url> [urls…] [--dry-run]')
  process.exit(2)
}

const keyFile = fs
  .readdirSync(path.join(ROOT, 'public'))
  .find(
    name =>
      /^[0-9a-f]{32}\.txt$/.test(name) &&
      fs.readFileSync(path.join(ROOT, 'public', name), 'utf8').trim() ===
        name.slice(0, -4)
  )
if (!keyFile) {
  console.error('indexnow: no public/<key>.txt whose content is its own name')
  process.exit(1)
}

const key = keyFile.slice(0, -4)
const onBase = url => new URL(new URL(url, `${base}/`).pathname, `${base}/`).href
const urlList = (
  urls.length > 0
    ? urls
    : buildSitemap(
        PAGES,
        getAllEntries({
          root: path.join(ROOT, 'content'),
          articles: path.join(ROOT, 'articles'),
        })
      ).map(entry => entry.url)
).map(url => onBase(url).replace(/(.)\/$/, '$1'))

const payload = {
  host: new URL(base).host,
  key,
  keyLocation: `${base}/${keyFile}`,
  urlList,
}

if (dryRun) {
  console.log(JSON.stringify(payload, null, 2))
  console.log(`indexnow: dry run, ${urlList.length} URL(s), nothing sent`)
  process.exit(0)
}

const response = await fetch(ENDPOINT, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json; charset=utf-8' },
  body: JSON.stringify(payload),
})
console.log(`indexnow: ${response.status} for ${urlList.length} URL(s)`)
process.exit(response.ok ? 0 : 1)
