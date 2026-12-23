import { contentImage } from '../images/content-images'
import { SiteImage } from './SiteImage'

const CLASS = 'my-8 h-auto w-full rounded-lg border border-hairline/70'
const ARTICLE_COLUMN = '(max-width: 767px) calc(100vw - 32px), (max-width: 1023px) calc(100vw - 128px), 693px'
const BASE_PATH = import.meta.env.BASE_URL.replace(/\/+$/, '')

export function ContentImage({ src = '', alt = '', title }: { src?: string; alt?: string; title?: string }) {
  if (/^https?:\/\//.test(src)) return <img src={src} alt={alt} title={title} loading="lazy" className={CLASS} />
  return <SiteImage image={contentImage(src, BASE_PATH)} alt={alt} title={title} sizes={ARTICLE_COLUMN} className={CLASS} />
}
