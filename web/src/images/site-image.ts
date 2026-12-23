export interface SiteImageFile {
  src: string
  srcset: string
  width: number
  height: number
  blur: string | null
}

export type ShownSize = { width: number; sizes?: undefined } | { sizes: string; width?: undefined }

export type SiteImageOptions = ShownSize & { firstScreen?: boolean }

const LARGEST_ICON_PX = 200

export function imageAttributes(image: SiteImageFile, { width, sizes, firstScreen = false }: SiteImageOptions) {
  const isIcon = width !== undefined && width <= LARGEST_ICON_PX
  return {
    src: image.src,
    srcset: image.srcset || undefined,
    sizes: image.srcset ? (sizes ?? `${width}px`) : undefined,
    width: width ?? image.width,
    height: width === undefined ? image.height : Math.round((width * image.height) / image.width),
    loading: firstScreen ? ("eager" as const) : ("lazy" as const),
    fetchpriority: firstScreen ? ("high" as const) : undefined,
    decoding: "async" as const,
    blur: image.blur && !isIcon ? `url(${image.blur}) center / 100% 100% no-repeat` : undefined,
  }
}
