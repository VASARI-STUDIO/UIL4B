// The brand kits screen with a book cover, set in one font: Font Gallery's "In use" sample.
// Each block is set at its step's size at the previewed width, with a margin label (step, px and
// line height). A scene is a picture: no focusable elements.
import { useLayoutEffect, useRef } from 'react'
import { pickSteps } from '../../typescale/sampleSteps.js'
import { lineCount, MIN_TEXT_PX } from './flags.js'
import { RATIO_ROWS, paintVars } from '../font-pair/tokens.js'
import '../../../styles/tool-previews/type-scenes.css'

const trim = (n) => String(+(+n).toFixed(2))
const lead = (n) => String(+(+n).toFixed(3))

/** One block at a step: size, line height and tracking from the scale, plus its margin label. */
function Blk({ s, as: As = 'p', className = '', children }) {
  const heading = s.role === 'heading'
  return (
    <As
      className={`tv-blk ${heading ? 'tv-hf' : 'tv-bf'} ${className}`}
      data-role={s.name}
      style={{ fontSize: s.previewPx, lineHeight: s.lead, letterSpacing: `${s.track}em`, fontWeight: heading ? 'var(--sfw)' : 'var(--sbw)', fontFamily: heading ? 'var(--sf)' : 'var(--sb)' }}
    >
      <span className={s.previewPx < MIN_TEXT_PX ? 'tv-m is-small' : 'tv-m'} aria-hidden="true">{s.name}<br />{trim(s.previewPx)} / {lead(s.lead)}</span>
      <span className="tv-t" data-step={heading ? s.name : undefined} data-lh={s.previewPx * s.lead}>{children}</span>
    </As>
  )
}

const layoutOf = (width) => (width >= 1000 ? 'wide' : width >= 700 ? 'mid' : 'narrow')

/** Report how many lines each heading takes (measured from layout, so the scale does not matter). */
function useLines(ref, onLines, deps) {
  useLayoutEffect(() => {
    const root = ref.current
    if (!root || !onLines) return undefined
    const run = () => {
      const out = {}
      root.querySelectorAll('[data-step]').forEach((el) => { out[el.dataset.step] = lineCount(el.offsetHeight, Number(el.dataset.lh)) })
      onLines(out)
    }
    run()
    const fonts = document.fonts
    fonts?.ready?.then(run)
    fonts?.addEventListener?.('loadingdone', run)
    return () => fonts?.removeEventListener?.('loadingdone', run)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)
}

function Frame({ theme, fonts, name, children, innerRef }) {
  return (
    <div ref={innerRef} className="tv-root" style={paintVars(theme, fonts)} role="img" aria-label={`${name} preview set on your scale, ${theme} theme`}>
      {children}
    </div>
  )
}

const KITS = ['Toolbook', 'Foundry', 'Fieldwork', 'Daybook']

export function AppScene({ theme, fonts, steps, text, width, onLines }) {
  const root = useRef(null)
  const p = pickSteps(steps, steps[0]?.exp ?? 0)
  const layout = layoutOf(width)
  useLines(root, onLines, [steps, text, width, fonts.heading.stack, fonts.body.stack])
  return (
    <Frame theme={theme} fonts={fonts} name="App screen" innerRef={root}>
      <div className={`tv tv-tsa is-${layout}`}>
        {layout !== 'narrow' && (
          <aside>
            <b>UI L4B</b>
            <span className="tv-nav">Dashboard</span><span className="tv-nav">Type scale</span>
            <span className="tv-nav">Font pair</span><span className="tv-nav tv-on">Brand kits</span><span className="tv-nav">Settings</span>
          </aside>
        )}
        <div className="tv-main">
          <Blk s={p.head} as="div">{text || 'Brand kits'}</Blk>
          <Blk s={p.lede}>Every kit keeps its palette, type and icons together.</Blk>
          <div className="tv-gap">
            {KITS.map((k) => <div className="tv-kit" key={k}><Blk s={p.base}>{k}</Blk></div>)}
          </div>
          <Blk s={p.caption} className="tv-gap-s">Palette, type and icons in each kit.</Blk>
          <div className="tv-cover">
            <Blk s={p.eta} className="tv-hf">Toolbook</Blk>
            <Blk s={p.lede}>Brand and UI kits.</Blk>
          </div>
        </div>
      </div>
    </Frame>
  )
}
