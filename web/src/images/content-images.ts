import type { SiteImageFile } from './site-image'

const FILES = import.meta.glob<SiteImageFile>(
  '/public/{images,blog}/**/*.{avif,gif,jpg,jpeg,png,webp,svg,AVIF,GIF,JPG,JPEG,PNG,WEBP,SVG}',
  { query: '?image', import: 'default', eager: true },
)

export function contentImage(src: string, basePath: string): SiteImageFile {
  const path = decodeURIComponent(src)
  const file = FILES[`/public${path.startsWith(`${basePath}/`) ? path.slice(basePath.length) : path}`]
  if (!file) {
    throw new Error(`No image for "${src}": put the file in public/images/ and write ${basePath}/images/<file>`)
  }
  return file
}
