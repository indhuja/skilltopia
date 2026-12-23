import path from 'node:path'

import { parse } from 'node-html-parser'

export const DEFAULT_LIMITS = { imageKb: 200, earlyKb: 300 }

const KB = 1024
const SCREENS = [
  { width: 390, density: 3 },
  { width: 820, density: 2 },
  { width: 1440, density: 2 },
]
const LARGEST_SCREEN_DENSITY = 3
const STEP_TO_NEXT_WIDTH = 4 / 3
const LARGEST_RATIO = LARGEST_SCREEN_DENSITY * STEP_TO_NEXT_WIDTH
const SMALL_FILE_BYTES = 10 * KB
const LARGEST_ICON_PX = 200
const ONE_DAY_SECONDS = 86_400
const EM_PX = 16
const STATE_SELECTOR = /:(?:hover|focus|active|target|checked)/
const CSS_VARIABLE = '--[\\w-]+'
const PSEUDO_ELEMENT = /::?(?:before|after|marker|placeholder|selection|backdrop)\b/g
const SHARE_IMAGE = 'meta[property="og:image"], meta[name="twitter:image"], meta[property="twitter:image"]'
const LOADS_AT_ONCE = {
  img: 'has no loading="lazy"',
  preload: 'is preloaded',
  'svg-image': 'is an <image> in an SVG, which loads at once',
  poster: 'is a video poster, which loads at once',
  background: 'is a CSS background, which loads at once',
}

const isData = url => /^(?:data|blob):/i.test(url)

function arithmetic(expression) {
  const text = expression.replace(/\bcalc\(/g, '(')
  if (!/^[\d\s.+\-*/(),]*$/.test(text.replace(/\b(?:min|max|clamp)\(/g, '('))) return null
  const clamp = (low, size, high) => Math.max(low, Math.min(size, high))
  try {
    const value = Function('min', 'max', 'clamp', `return (${text})`)(Math.min, Math.max, clamp)
    return Number.isFinite(value) ? value : null
  } catch {
    return null
  }
}

function lengthPx(length, screenWidth) {
  const pxPerUnit = unit => (unit === 'px' ? 1 : unit.endsWith('vw') ? screenWidth / 100 : EM_PX)
  return arithmetic(
    length.trim().replace(/(\d*\.?\d+)(px|[dsl]?vw|r?em)\b/g, (_, number, unit) => String(Number(number) * pxPerUnit(unit)))
  )
}

function splitTopLevel(text) {
  const parts = ['']
  let depth = 0
  for (const character of text) {
    if (character === '(') depth += 1
    if (character === ')') depth -= 1
    if (character === ',' && depth === 0) parts.push('')
    else parts[parts.length - 1] += character
  }
  return parts.map(part => part.trim()).filter(Boolean)
}

function mediaMatches(condition, screenWidth) {
  return [...condition.matchAll(/\(\s*(min|max)-width\s*:\s*([^)]+)\)/g)].every(([, bound, length]) => {
    const px = lengthPx(length, screenWidth)
    return bound === 'min' ? screenWidth >= px : screenWidth <= px
  })
}

export function sizesPx(sizes, screenWidth) {
  for (const entry of splitTopLevel(sizes)) {
    if (entry === 'auto') continue
    const media = entry.match(/^(\((?:min|max)-width[^)]*\)(?:\s+and\s+\((?:min|max)-width[^)]*\))*)\s+(.+)$/)
    if (!media) return lengthPx(entry, screenWidth)
    if (mediaMatches(media[1], screenWidth)) return lengthPx(media[2], screenWidth)
  }
  return null
}

export function parseSrcset(srcset) {
  return [...srcset.matchAll(/(\S*[^,\s])(?:\s+([\d.]+)([wx]))?\s*(?:,|$)/g)].map(([, url, size, unit]) => ({
    url,
    width: unit === 'w' ? Number(size) : null,
    density: unit === 'w' ? null : Number(size ?? 1),
  }))
}

function chosen(candidates, slot, screen) {
  const measure = candidates[0].width === null ? 'density' : 'width'
  const needed = measure === 'width' ? slot * screen.density : screen.density
  const ascending = candidates.toSorted((a, b) => a[measure] - b[measure])
  return ascending.find(candidate => candidate[measure] >= needed) ?? ascending.at(-1)
}

function isMarked(element) {
  for (let at = element; at; at = at.parentNode) {
    if (at.getAttribute?.('data-first-screen') !== undefined) return true
  }
  return element.getAttribute('fetchpriority')?.toLowerCase() === 'high'
}

function backgroundUrls(css, property = 'background(?:-image)?') {
  const setsIt = new RegExp(`(?:^|[;{\\s])(?:${property})\\s*:[^;]*$`)
  return [...css.matchAll(/url\(\s*(?:"([^"]*)"|'([^']*)'|([^)]*))\s*\)/g)]
    .filter(({ index }) => setsIt.test(css.slice(0, index).replace(/url\([^)]*\)/g, '')))
    .map(([, double, single, bare]) => (double ?? single ?? bare).trim())
    .filter(url => url && !isData(url))
}

function stylesheetBackgrounds(css, root) {
  const shown = []
  for (const [, prelude, body] of css.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{};]+)\{([^{}]*)\}/g)) {
    if (backgroundUrls(body, CSS_VARIABLE).length > 0) shown.push({ unmatched: prelude.trim() })
    const urls = backgroundUrls(body)
    if (urls.length === 0 || prelude.trim().startsWith('@')) continue
    for (const selector of splitTopLevel(prelude)) {
      if (STATE_SELECTOR.test(selector)) continue
      let elements
      try {
        elements = root.querySelectorAll(selector.replace(PSEUDO_ELEMENT, '') || '*')
      } catch {
        shown.push({ unmatched: selector })
        continue
      }
      if (elements.length > 0) shown.push(...urls.map(url => ({ url, firstScreen: elements.every(isMarked) })))
    }
  }
  return shown
}

export function pageImages(html, { pageUrl, readText = () => null }) {
  const root = parse(html, { comment: false })
  const baseUrl = new URL(root.querySelector('base[href]')?.getAttribute('href') ?? '', pageUrl)
  const resolve = (url, from = baseUrl) => (isData(url) ? url : new URL(url, from).href)
  const candidatesOf = srcset => parseSrcset(srcset).map(candidate => ({ ...candidate, url: resolve(candidate.url) }))
  const images = []
  const unmatchedSelectors = []

  for (const element of root.querySelectorAll('img')) {
    const attribute = name => element.getAttribute(name) ?? ''
    const sources = element.parentNode.rawTagName?.toLowerCase() === 'picture' ? element.parentNode.querySelectorAll('source[srcset]') : []
    const preferred = sources.find(source => !source.getAttribute('media'))
    const srcset = preferred?.getAttribute('srcset') || attribute('srcset')
    const src = attribute('src')
    if (!src && !srcset) continue
    const candidates = srcset ? candidatesOf(srcset) : [{ url: resolve(src), width: null, density: 1 }]
    const style = attribute('style')
    const width = Number.parseFloat(attribute('width')) || null
    const styleWidth = style.match(/(?:^|;)\s*width\s*:\s*([\d.]+)px/)?.[1]
    const alternatives = sources.filter(source => source.getAttribute('media'))
    const sharedByAlternatives = {
      kind: 'img',
      name: src || candidates[0].url,
      others: [
        ...(src ? [resolve(src)] : []),
        ...[...sources.map(source => source.getAttribute('srcset')), attribute('srcset')].flatMap(set => candidatesOf(set).map(({ url }) => url)),
      ].filter(url => !isData(url)),
      early: attribute('loading').toLowerCase() !== 'lazy',
      firstScreen: isMarked(element),
      sizes: preferred?.getAttribute('sizes') || attribute('sizes'),
      styleWidth: styleWidth ? Number(styleWidth) : null,
      width,
      hasSpace: (width > 0 && Number.parseFloat(attribute('height')) > 0) || /(?:^|;)\s*aspect-ratio\s*:/.test(style),
      hasBlur: [style, element.parentNode.getAttribute?.('style') ?? ''].some(css =>
        /background(?:-image)?\s*:[^;]*(?:url\(["']?data:|gradient\()/.test(css)
      ),
      slot: alternatives.length > 0 ? `picture ${images.length}` : null,
    }
    const replacesImg = (source, screenWidth) =>
      !source.getAttribute('media').replace(/\((?:min|max)-width[^)]*\)|\band\b/g, '').trim() &&
      mediaMatches(source.getAttribute('media'), screenWidth)
    images.push({
      ...sharedByAlternatives,
      candidates,
      isShownOn: screenWidth => !alternatives.some(source => replacesImg(source, screenWidth)),
    })
    for (const source of alternatives) {
      images.push({
        ...sharedByAlternatives,
        candidates: candidatesOf(source.getAttribute('srcset')),
        sizes: source.getAttribute('sizes') || attribute('sizes'),
        isShownOn: screenWidth => mediaMatches(source.getAttribute('media'), screenWidth),
      })
    }
  }

  const addPlain = (kind, url, firstScreen, from = baseUrl) => {
    if (!url || isData(url) || url.startsWith('#')) return
    const candidates = [{ url: resolve(url, from), width: null, density: 1 }]
    images.push({ kind, name: url, candidates, others: [], early: true, firstScreen })
  }
  for (const element of root.querySelectorAll('image')) {
    addPlain('svg-image', element.getAttribute('href') ?? element.getAttribute('xlink:href'), isMarked(element))
  }
  for (const element of root.querySelectorAll('video[poster]')) {
    addPlain('poster', element.getAttribute('poster'), isMarked(element))
  }
  for (const element of root.querySelectorAll('link[rel="preload"][as="image"]')) {
    const srcset = element.getAttribute('imagesrcset')
    const href = element.getAttribute('href')
    if (!srcset) {
      addPlain('preload', href, isMarked(element))
      continue
    }
    const candidates = candidatesOf(srcset)
    images.push({
      kind: 'preload',
      name: href || candidates[0].url,
      candidates,
      others: href ? [resolve(href)] : [],
      early: true,
      firstScreen: isMarked(element),
      sizes: element.getAttribute('imagesizes') ?? '',
    })
  }
  for (const element of root.querySelectorAll('[style]')) {
    for (const url of backgroundUrls(element.getAttribute('style'), `background(?:-image)?|${CSS_VARIABLE}`)) addPlain('background', url, isMarked(element))
  }
  const sheets = root.querySelectorAll('style').map(element => ({ css: element.textContent, from: baseUrl }))
  for (const element of root.querySelectorAll('link[rel="stylesheet"][href]')) {
    const from = resolve(element.getAttribute('href'))
    const css = readText(from)
    if (css !== null) sheets.push({ css, from })
  }
  for (const { css, from } of sheets) {
    for (const { url, firstScreen, unmatched } of stylesheetBackgrounds(css, root)) {
      if (unmatched) unmatchedSelectors.push(unmatched)
      else addPlain('background', url, firstScreen, from)
    }
  }
  const headUrls = [
    ...root.querySelectorAll('link[rel~="icon"], link[rel="apple-touch-icon"]').map(element => element.getAttribute('href')),
    ...root.querySelectorAll(SHARE_IMAGE).map(element => element.getAttribute('content')),
  ]
  for (const url of headUrls) {
    if (url && !isData(url)) images.push({ kind: 'metadata', name: url, candidates: [], others: [resolve(url)], early: false })
  }
  return { images, unmatchedSelectors }
}

export function wouldRedirect(pathname) {
  return pathname.split('/').some(segment => {
    try {
      return encodeURIComponent(decodeURIComponent(segment)) !== segment
    } catch {
      return true
    }
  })
}

export function parseHeaders(text) {
  const rules = []
  for (const line of text.split('\n')) {
    if (!line.trim() || line.trim().startsWith('#')) continue
    if (!/^\s/.test(line)) {
      const pattern = line
        .trim()
        .replace(/^https?:\/\/[^/]+/, '')
        .replace(/[.+?^${}()|[\]\\]/g, '\\$&')
        .replaceAll('*', '.*')
        .replace(/:[a-zA-Z]\w*/g, '[^/]+')
      rules.push({ matches: new RegExp(`^${pattern}$`), cacheControl: '' })
    } else if (/^\s*cache-control\s*:/i.test(line) && rules.length > 0) {
      rules.at(-1).cacheControl = line.slice(line.indexOf(':') + 1).trim().toLowerCase()
    }
  }
  return rules
}

export function isCached(pathname, headers) {
  return headers.some(
    ({ matches, cacheControl }) =>
      matches.test(pathname) &&
      !/no-store|no-cache/.test(cacheControl) &&
      Number(cacheControl.match(/max-age=(\d+)/)?.[1] ?? 0) >= ONE_DAY_SECONDS
  )
}

function cachingFix(pathname, hashedFolder) {
  const [before, after] = pathname.split(`/${hashedFolder}/`)
  return after === undefined
    ? `import it, so the build puts it under ${hashedFolder}/, or add a Cache-Control rule of a day or more to public/_headers`
    : `add "${before}/${hashedFolder}/*" with "Cache-Control: public, max-age=31536000, immutable" to public/_headers`
}

const kb = bytes => `${Math.round(bytes / KB)} KB`

export async function lintPage(html, { pageUrl, site }) {
  const { images, unmatchedSelectors } = pageImages(html, { pageUrl, readText: site.readText })
  const findings = []
  const remote = new Set()
  const earlyBytes = SCREENS.map(() => new Map())
  const { imageKb, earlyKb } = { ...DEFAULT_LIMITS, ...site.limits }

  for (const image of images) {
    const fail = (rule, actual, fix) => {
      if (!findings.some(finding => finding.rule === rule && finding.image === image.name)) {
        findings.push({ rule, image: image.name, actual, fix })
      }
    }
    if (image.kind === 'img' && !image.hasSpace) {
      fail('no-dimensions', 'no width and height, so the page moves when it loads', 'set width and height, or use SiteImage')
    }
    if (image.candidates.length > 0 && image.candidates.every(({ url }) => isData(url))) continue
    if (image.early && !image.firstScreen) {
      const canBeLazy = image.kind === 'img' || image.kind === 'preload'
      fail(
        'loaded-early',
        `${LOADS_AT_ONCE[image.kind]} and is not marked first-screen`,
        canBeLazy
          ? 'load it lazily, or mark it firstScreen (fetchpriority="high") if a visitor sees it before scrolling'
          : 'use a lazy <img>, or put data-first-screen on it if a visitor sees it before scrolling'
      )
    }

    const local = new Map()
    for (const url of new Set([...image.candidates.map(candidate => candidate.url), ...image.others])) {
      const pathname = site.localPath(url)
      if (pathname === null) {
        remote.add(url)
        continue
      }
      if (wouldRedirect(pathname)) {
        fail('redirects', `${pathname} answers a redirect first, because Cloudflare re-encodes a character in it`, 'rename the file with letters, digits, "-", "_" and "."')
      }
      if (image.kind === 'metadata') {
        if (!(await site.answersImage(pathname))) {
          fail('missing', `${pathname} is not in the build`, 'fix the path, add the file, or pass --worker if the Worker makes it')
        }
        continue
      }
      const asset = await site.asset(pathname)
      if (!asset) {
        fail('missing', `${pathname} is not in the build`, 'fix the path, or add the file')
        continue
      }
      if (asset.isUnreadable) {
        fail('missing', `${pathname} cannot be read as an image`, 'export it again as WebP, PNG, JPEG or SVG')
        continue
      }
      local.set(url, asset)
      if (!isCached(pathname, site.headers)) {
        fail('not-cached', `${pathname} is served with no browser caching`, cachingFix(pathname, site.hashedFolder))
      }
    }
    if (image.kind === 'metadata') continue

    const shownWidths = []
    for (const [index, screen] of SCREENS.entries()) {
      if (image.isShownOn && !image.isShownOn(screen.width)) continue
      const slot = image.sizes ? sizesPx(image.sizes, screen.width) : null
      if (image.sizes && slot === null && image.sizes.trim() !== 'auto') {
        fail('size-unknown', `sizes="${image.sizes}" cannot be read`, 'write sizes as (min-width: …) and (max-width: …) lengths in px, vw or calc()')
      }
      const candidate = chosen(image.candidates, slot ?? screen.width, screen)
      const asset = local.get(candidate.url)
      if (!asset) continue
      if (image.early) {
        const slotKey = image.slot ?? candidate.url
        const known = earlyBytes[index].get(slotKey)
        if (!known || asset.bytes > known.bytes) earlyBytes[index].set(slotKey, { url: candidate.url, bytes: asset.bytes })
      }
      if (asset.bytes > imageKb * KB) {
        fail('too-heavy', `${kb(asset.bytes)} on a ${screen.width}px screen, over the ${imageKb} KB limit`, 'export it smaller, or use SiteImage, which makes WebP files at every width')
      }
      if (image.kind !== 'img') continue
      const saysOnlyItsFileSize = image.width === null || image.width >= asset.width
      const shown = image.styleWidth ?? slot ?? (saysOnlyItsFileSize ? null : image.width)
      shownWidths.push(shown ?? asset.width)
      if (asset.isVector || asset.bytes <= SMALL_FILE_BYTES) continue
      if (shown === null) {
        fail('size-unknown', `${asset.width}px wide, with nothing that says how large it is shown`, 'set sizes, or a width attribute equal to the shown width')
      } else if (asset.width > shown * LARGEST_RATIO) {
        fail('too-large', `${asset.width}px wide, shown at ${Math.round(shown)}px on a ${screen.width}px screen`, `serve at most ${Math.round(shown * LARGEST_SCREEN_DENSITY)}px, or use SiteImage with its shown size`)
      }
    }
    const isPhoto = [...local.values()].some(asset => asset.isOpaque) && Math.max(...shownWidths) > LARGEST_ICON_PX
    if (image.kind === 'img' && isPhoto && !image.hasBlur) {
      fail('no-blur', 'a photo or screenshot with no blur placeholder', 'use SiteImage, or put a tiny data: image behind it as its background')
    }
  }

  const totals = earlyBytes.map(files => [...files.values()].reduce((sum, { bytes }) => sum + bytes, 0))
  const worst = Math.max(...totals)
  if (worst > earlyKb * KB) {
    const files = [...earlyBytes[totals.indexOf(worst)].values()].toSorted((a, b) => b.bytes - a.bytes)
    findings.push({
      rule: 'early-budget',
      image: site.localPath(files[0].url),
      actual: `${files.length} image(s) loaded at once weigh ${kb(worst)}, over the ${earlyKb} KB page budget; this is the largest`,
      fix: 'load images below the first screen lazily, and shrink the rest',
    })
  }
  return { findings, images: images.length, earlyBytes: worst, remote: [...remote], unmatchedSelectors }
}

const wildcard = pattern => new RegExp(`^${pattern.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replaceAll('*', '.*')}$`)

export function applyExceptions(findings, exceptions) {
  const isComplete = ({ name, reason, rule, image }) =>
    [name, reason, rule, image].every(value => typeof value === 'string' && value.trim())
  const incomplete = exceptions.filter(exception => !isComplete(exception))
  const used = new Set()
  const failures = findings.filter(finding => {
    const match = exceptions.find(
      exception =>
        isComplete(exception) &&
        exception.rule === finding.rule &&
        wildcard(exception.image).test(finding.image) &&
        wildcard(exception.page ?? '*').test(finding.page)
    )
    if (match) used.add(match)
    return !match
  })
  const unused = exceptions.filter(exception => isComplete(exception) && !used.has(exception))
  return {
    failures,
    excused: findings.length - failures.length,
    problems: [
      ...incomplete.map(exception => `an exception needs a name, a rule, an image and a reason: ${JSON.stringify(exception)}`),
      ...unused.map(({ name }) => `exception "${name}" matches nothing; delete it`),
    ],
  }
}

export function pagePath(file) {
  const url = `/${file.split(path.sep).join('/')}`
  return url.replace(/\/index\.html$/, '').replace(/\.html$/, '') || '/'
}
