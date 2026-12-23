import type { ComponentProps } from "react"

import { imageAttributes, type ShownSize, type SiteImageFile } from "../images/site-image"

type Props = ShownSize & { image: SiteImageFile; alt: string; firstScreen?: boolean } & Pick<
    ComponentProps<"img">,
    "className" | "style" | "title"
  >

export function SiteImage({ image, alt, width, sizes, firstScreen, style, ...rest }: Props) {
  const shown = width === undefined ? { sizes } : { width }
  const { blur, srcset, fetchpriority, ...attributes } = imageAttributes(image, { ...shown, firstScreen })
  return (
    <img
      {...rest}
      {...attributes}
      srcSet={srcset}
      fetchPriority={fetchpriority}
      alt={alt}
      style={blur ? { background: blur, ...style } : style}
    />
  )
}
