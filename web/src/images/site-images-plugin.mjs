// @ts-check
import { readFile } from 'node:fs/promises'

import sharp from 'sharp'
import { imagetools } from 'vite-imagetools'

const WIDTHS = '64;128;256;320;384;512;640;768;1024;1280;1536;2048;2560'
const BLUR_WIDTH = 16
const RASTER = /\.(?:avif|jpe?g|png|webp)\?image$/i
const KEPT_AS_IS = /\.(?:svg|gif)\?image$/i

/** @param {Buffer} image */
async function blurOf(image) {
  if (!(await sharp(image).stats()).isOpaque) return null
  const blur = await sharp(image).resize(BLUR_WIDTH).webp({ quality: 40 }).toBuffer()
  return `data:image/webp;base64,${blur.toString('base64')}`
}

/** @type {import('vite-imagetools').OutputFormat} */
const siteImageFormat = () => async (outputs) => {
  const variants = outputs
    .map(({ src, image, info }) => ({ src, image, width: Number(info.width), height: Number(info.height) }))
    .sort((a, b) => a.width - b.width)
  const largest = variants[variants.length - 1]
  return {
    src: largest.src,
    srcset: variants.map(({ src, width }) => `${src} ${width}w`).join(', '),
    width: largest.width,
    height: largest.height,
    blur: await blurOf(await variants[0].image.toBuffer()),
  }
}

/** @returns {import('vite').Plugin} */
function keptImages() {
  return {
    name: 'site-kept-images',
    enforce: 'pre',
    /** @param {string} id */
    async load(id) {
      if (!KEPT_AS_IS.test(id)) return null
      const file = id.replace(/\?image$/, '')
      const image = await readFile(file)
      const { width, height, format } = await sharp(image).metadata()
      const isGif = format === 'gif'
      const blur = isGif ? await blurOf(image) : null
      const srcset = isGif ? `src + ' ${width}w'` : "''"
      return [
        `import src from ${JSON.stringify(`${file}?url`)}`,
        `export default { src, srcset: ${srcset}, width: ${width}, height: ${height}, blur: ${JSON.stringify(blur)} }`,
      ].join('\n')
    },
  }
}

export function siteImages() {
  return [
    imagetools({
      include: RASTER,
      exclude: [],
      defaultDirectives: new URLSearchParams({ w: WIDTHS, format: 'webp', quality: '85', as: 'siteImage' }),
      extendOutputFormats: (formats) => ({ ...formats, siteImage: siteImageFormat }),
    }),
    keptImages(),
  ]
}
