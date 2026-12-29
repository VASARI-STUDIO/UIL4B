import { useEffect, useRef } from 'react'
import { IMAGES, fs } from './loopData'

// THE PARTS EVERY SIZE OF THE PANEL SHARES: the pause control, the chapter
// buttons, Next, the export rows and the pictures. A size passes `box`, the few
// style values (width, height, position) that differ; the rest is fixed here.

const FONT = "'Geist', system-ui, sans-serif"
const INK = 'var(--hl-ink)'
const EASE = 'cubic-bezier(.23,1,.32,1)'

/**
 * Marks the panel `data-big` while its text is drawn larger than its boxes allow for (a browser's or a tablet's own
 * text size, which no media query sees). A letter is measured against a box of its normal height; hero-loop.css then
 * makes room in the toolbar.
 */
export function TextRuler() {
  const letter = useRef(null)
  useEffect(() => {
    const el = letter.current
    const root = el?.closest('.lp-root')
    if (!root || typeof ResizeObserver === 'undefined') return undefined
    const watcher = new ResizeObserver(() => {
      root.toggleAttribute('data-big', el.offsetHeight > el.parentElement.offsetHeight * 1.1)
    })
    watcher.observe(el)
    return () => watcher.disconnect()
  }, [])
  return <span className="lp-ruler" aria-hidden="true"><i ref={letter}>M</i></span>
}

export function PauseButton({ loop, v, box }) {
  return (
    <button
      type="button"
      className="lp-pause"
      onClick={loop.toggle}
      aria-label={v.toggleLabel}
      style={{
        padding: '0 8px 0 4px', border: 0, borderRadius: 999, background: 'transparent', color: INK,
        display: v.showControl, alignItems: 'center', gap: 6, cursor: 'pointer', font: `500 ${fs(12)}/16px ${FONT}`, ...box,
      }}
    >
      <span
        style={{
          flex: 'none', width: 36, height: 36, boxSizing: 'border-box', borderRadius: 999, border: '1px solid rgba(var(--hl-ink-rgb),.2)',
          display: 'grid', placeItems: 'center', transition: `background-color 120ms ${EASE}`,
        }}
      >
        {v.showPause && (
          <svg aria-hidden="true" width="12" height="12" viewBox="0 0 24 24" fill="currentColor">
            <rect x="6" y="5" width="4" height="14" rx="1" />
            <rect x="14" y="5" width="4" height="14" rx="1" />
          </svg>
        )}
        {v.showPlay && (
          <svg aria-hidden="true" width="12" height="12" viewBox="0 0 24 24" fill="currentColor">
            <path d="M8 5l11 7-11 7z" />
          </svg>
        )}
        {v.showReplay && (
          <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <path d="M4 12a8 8 0 1 0 2.3-5.7M4 4v4h4" />
          </svg>
        )}
      </span>
      <span className="lp-pause-l" style={{ color: 'rgba(var(--hl-ink-rgb),.86)' }}>{v.toggleText}</span>
    </button>
  )
}

export function ChapterButtons({ loop, v, box }) {
  return v.chapters.map((ch) => (
    <button
      key={ch.i}
      type="button"
      className="lp-seg"
      onClick={() => loop.goChapter(ch.i)}
      aria-current={ch.cur}
      aria-label={ch.aria}
      style={{
        padding: 0, border: 0, background: 'transparent', display: 'flex', flexDirection: 'column', justifyContent: 'center',
        gap: 7, textAlign: 'left', cursor: 'pointer', font: `500 ${fs(12)}/16px ${FONT}`, ...box,
      }}
    >
      <span className="lp-seg-l" style={{ color: ch.c, transition: `color 160ms ${EASE}` }}>{ch.n}</span>
      <span style={{ display: 'block', height: 2, borderRadius: 999, overflow: 'hidden', background: 'rgba(var(--hl-ink-rgb),.14)' }}>
        <span
          style={{
            display: 'block', height: '100%', transformOrigin: '0 50%', transform: `scaleX(${ch.fill})`,
            background: ch.fillBg, transition: ch.tr,
          }}
        />
      </span>
    </button>
  ))
}

// After the last chapter Next scrolls the page past the panel (useLoop), and
// focus goes with it to the first heading below, so a keyboard user lands
// where the page now is.
function focusNextSection() {
  const heading = document.querySelector('#bookmarks h2')
  if (!heading) return
  if (!heading.hasAttribute('tabindex')) heading.setAttribute('tabindex', '-1')
  heading.focus({ preventScroll: true })
}

export function NextButton({ loop, v, box }) {
  const onClick = (e) => {
    const leaving = !loop.nextInfo
    loop.next(e)
    if (leaving) focusNextSection()
  }
  return (
    <button
      type="button"
      className="lp-next ui-pill-out"
      data-sim={v.nextSim}
      onClick={onClick}
      aria-label={v.nextAria}
      style={{
        '--hd': v.nextHd, padding: '0 12px 0 16px', border: '1px solid rgba(var(--hl-ink-rgb),.2)', borderRadius: 999, color: INK,
        display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, font: `500 ${fs(13)} ${FONT}`,
        whiteSpace: 'nowrap', cursor: 'pointer', ...box,
      }}
    >
      <span className="lp-next-l">{v.nextLabel}</span>
      <svg
        aria-hidden="true"
        className={`mi-nx ${v.nextDirCls}`}
        style={{ flex: 'none' }}
        width="14"
        height="14"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d={v.nextD} />
      </svg>
    </button>
  )
}

/**
 * The export list. `m` is the size's metrics: row width and height, text
 * sizes, the radio dot and the Pro tag.
 */
export function ExportRows({ rows, m }) {
  return rows.map((f) => (
    <div
      key={f.n}
      style={{
        position: 'absolute', left: 0, top: 0, width: m.width,
        transform: `translate(${f.x}px, ${f.y}px)`, transition: `transform 220ms ${EASE}`,
      }}
    >
      <span
        style={{
          height: m.height, padding: `0 ${m.padX}px`, borderRadius: 999, display: 'flex', alignItems: 'center', gap: m.gap,
          fontSize: m.font, background: f.bg, transform: `scale(${f.sc})`, transition: `background 150ms ease, transform 120ms ${EASE}`,
        }}
      >
        <span
          style={{
            width: m.dot, height: m.dot, boxSizing: 'border-box', borderRadius: 999, border: `1.5px solid ${f.dot}`,
            display: 'grid', placeItems: 'center',
          }}
        >
          <span style={{ width: m.dotIn, height: m.dotIn, borderRadius: 999, background: INK, opacity: f.on, transition: 'opacity 150ms ease' }} />
        </span>
        <span style={{ flex: 1, color: f.c }}>{f.n}</span>
        <span
          style={{
            height: m.tagH, padding: `0 ${m.tagPadX}px`, borderRadius: 999, background: f.tierBg, fontSize: m.tagFont,
            color: 'rgba(var(--hl-ink-rgb),.72)', display: 'grid', placeItems: 'center',
          }}
        >
          {f.tier}
        </span>
      </span>
    </div>
  ))
}

/**
 * A panel picture: AVIF with a WebP fallback, in the widths the asset set
 * holds. The browser picks from `sizes`, the width the panel draws it at:
 * `drawn` when given, else the style's pixel width, else the image's own.
 */
export function LoopImage({ name, width, height, drawn: drawnWidth, style, ...rest }) {
  const img = IMAGES[name]
  const drawn = drawnWidth ?? (typeof style?.width === 'number' ? style.width : width)
  const set = (ext) => img.widths.map((w) => `${img.path}-${w}.${ext} ${w}w`).join(', ')
  return (
    <picture style={{ display: 'contents' }}>
      <source type="image/avif" srcSet={set('avif')} sizes={`${drawn}px`} />
      <img
        src={`${img.path}-${img.widths[img.widths.length - 1]}.webp`}
        srcSet={set('webp')}
        sizes={`${drawn}px`}
        alt=""
        width={width}
        height={height}
        decoding="async"
        draggable={false}
        style={style}
        {...rest}
      />
    </picture>
  )
}

/**
 * The chosen kit in its 16:9 shape: its cover, then the saved book opened from
 * the file chip, one page large and two beside it. `m` is the size's metrics:
 * the cover's width and top, the large page's width, the gap and the top.
 */
export function ExportBook({ v, m }) {
  const tall = (w) => (w * 9) / 16
  const side = ((tall(m.page) - m.gap) / 2) * (16 / 9)
  const page = (name, width, delay, place) => (
    <div style={place}>
      <LoopImage
        name={name} width="1120" height="630"
        style={{
          display: 'block', width, height: tall(width), background: '#FFFFFF', boxShadow: '0 1px 7px rgba(16,16,20,.12)',
          opacity: v.gOp, transform: `translateY(${v.gY})`, transition: `opacity 300ms ${EASE} ${delay}, transform 420ms ${EASE} ${delay}`,
        }}
      />
    </div>
  )
  return (
    <>
      <div style={{ position: 'absolute', inset: 0, opacity: v.sgOp, transition: v.sgTr }}>
        <LoopImage
          name="book-cover" width="1120" height="630"
          style={{
            position: 'absolute', left: '50%', top: m.coverTop, width: m.cover, height: tall(m.cover), marginLeft: -m.cover / 2,
            display: 'block', background: '#FFFFFF', boxShadow: '0 8px 24px rgba(0,0,0,.35)',
            transform: `translateY(${v.sgY})`, transition: `transform 420ms ${EASE} 100ms`,
          }}
        />
      </div>
      <div
        style={{
          position: 'absolute', inset: 0, background: '#F4F4F6', opacity: v.guideOp,
          transform: `scale(${v.guideSc})`, transformOrigin: '84% 8%', transition: v.guideTr,
        }}
      >
        <div
          style={{
            position: 'absolute', left: 0, right: 0, top: m.top, display: 'grid', justifyContent: 'center',
            gridTemplateColumns: `${m.page}px ${side}px`, gap: m.gap,
          }}
        >
          {page('book-colours', m.page, v.gD0, { gridRow: 'span 2' })}
          {page('book-cover', side, v.gD1)}
          {page('book-type', side, v.gD2)}
        </div>
      </div>
    </>
  )
}
