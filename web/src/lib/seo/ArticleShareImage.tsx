import { ImageResponse } from './image-response'

import type { Article } from '../articles'
import { SHARE_IMAGE } from './share-image'
import { MARK_SRC } from './ShareImage'

/*
 * A post's link preview: the default share image's layout, colours and mark
 * (lib/seo/ShareImage), with the post's category and title in place of the
 * site tagline.
 */
export function renderArticleShareImage(
  article: Pick<Article, 'title' | 'category'>
): ImageResponse {
  return new ImageResponse(
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        padding: '0 96px',
        background: '#09090B',
        color: '#FAFAFA',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 24 }}>
        {/* eslint-disable-next-line @next/next/no-img-element -- next/og draws <img>, not next/image */}
        <img alt="" width={112} height={112} src={MARK_SRC} />
        <div style={{ fontSize: 88, fontWeight: 600, letterSpacing: -2 }}>
          Skilltopia
        </div>
      </div>
      <div style={{ marginTop: 40, fontSize: 30, color: '#9F9FA9' }}>
        {article.category}
      </div>
      <div
        style={{
          marginTop: 20,
          fontSize: 60,
          lineHeight: 1.15,
          letterSpacing: -1,
          maxWidth: 1000,
        }}
      >
        {article.title}
      </div>
      <div
        style={{
          position: 'absolute',
          left: 0,
          bottom: 0,
          width: '100%',
          height: 12,
          background: '#5059FF',
        }}
      />
    </div>,
    { width: SHARE_IMAGE.width, height: SHARE_IMAGE.height }
  )
}
