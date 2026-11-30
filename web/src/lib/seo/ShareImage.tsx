import { ImageResponse } from './image-response'

import { SHARE_IMAGE } from './share-image'

/*
 * The default link preview for every page. Colours are the site's own:
 * `--color-dark-bg` (#09090B), `--color-light-text` (#FAFAFA),
 * `--color-feature-desc` (#9F9FA9) and `--brand` (#5059FF). next/og renders in
 * Inter (image-response.ts). The mark is the app's, flattened
 * to a data URI because the renderer cannot resolve a gradient by id.
 */
/** The app mark, white on black. Replace with the product's own SVG. */
const MARK = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 500 500"><circle cx="250" cy="250" r="200" fill="#000"/><circle cx="250" cy="250" r="90" fill="#fff"/></svg>`

export const MARK_SRC = `data:image/svg+xml;base64,${Buffer.from(MARK).toString('base64')}`

export function renderShareImage(): ImageResponse {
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
      <div
        style={{
          marginTop: 40,
          fontSize: 52,
          lineHeight: 1.15,
          letterSpacing: -1,
          maxWidth: 900,
        }}
      >
        Skilltopia finds skills from the open catalog and installs them into Claude Code, Codex, Cursor and 70+ other agents.
      </div>
      <div style={{ marginTop: 28, fontSize: 30, color: '#9F9FA9' }}>
        coduo.co/skilltopia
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
