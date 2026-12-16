// The Type Scale preview's three scenes: UI L4B's Learn article, its Brand kits screen with a
// book cover, and a table of every step. Each block is set at its step's size at the previewed
// width, with a margin label (step, px and line height) that "Show steps" reveals; `data-role`
// names the step so a legend chip can ring every block that uses it. Steps under 12 px show in
// the error colour. Headings report how many lines they take, so the stage can flag a phone
// heading over two lines. A scene is a picture: no focusable elements.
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

export function ArticleScene({ theme, fonts, steps, text, width, ratio, ratioLabel, onLines }) {
  const root = useRef(null)
  const p = pickSteps(steps, steps[0]?.exp ?? 0)
  const layout = layoutOf(width)
  useLines(root, onLines, [steps, text, width, fonts.heading.stack, fonts.body.stack])
  return (
    <Frame theme={theme} fonts={fonts} name="Article" innerRef={root}>
      <div className={`tv tv-ts is-${layout}`}>
        <div>
          <Blk s={p.head} as="div">{text || 'Modular type scales'}</Blk>
          <Blk s={p.lede} className="tv-gap-s">{text || 'How a modular type scale works: size = base x ratio^step, which ratio suits which interface, and why a ratio compounds.'}</Blk>
          <Blk s={p.stat} as="div" className="tv-gap">The formula</Blk>
          <Blk s={p.base}>A modular scale is two numbers and one operation. You pick a base size and a ratio. Every other size is the base multiplied by the ratio, raised to the power of its distance from the base.</Blk>
          <Blk s={p.base}>Every size traces back to a decision someone made, not to a value someone liked. Changing the ratio moves the whole ladder at once.</Blk>
          <Blk s={p.stat} as="div" className="tv-gap">Choosing a ratio</Blk>
          <div className="tv-blk" data-role={p.base.name} style={{ fontSize: p.base.previewPx, lineHeight: p.base.lead }}>
            <table>
              <tbody>{RATIO_ROWS.map(([r, n, u]) => <tr key={r}><td>{r}</td><td>{n}</td><td>{u}</td></tr>)}</tbody>
            </table>
          </div>
        </div>
        <div className="tv-rule">
          <Blk s={p.eta} as="p" className="tv-hf">{String(ratio)}</Blk>
          <Blk s={p.caption}>{ratioLabel}, the scale on this page</Blk>
        </div>
      </div>
    </Frame>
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
        <main>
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
        </main>
      </div>
    </Frame>
  )
}

const USES = { 4: 'Display figures', 3: 'Page titles', 2: 'Section headings', 1: 'Lead paragraphs', 0: 'Body text', '-1': 'Captions and labels' }
const usedFor = (exp) => USES[exp] || (exp > 4 ? 'Display figures' : 'Small print')

export function StepsScene({ theme, fonts, steps, text, width }) {
  const layout = width >= 700 ? 'wide' : 'narrow'
  const sample = text || 'Use it everywhere.'
  return (
    <Frame theme={theme} fonts={fonts} name="Steps">
      <div className={`tv tv-stp is-${layout}`}>
        <table>
          <thead><tr><th>Step</th><th>Size / line height</th><th>rem</th><th>Used for</th><th>At true size</th></tr></thead>
          <tbody>
            {steps.map((s) => {
              const heading = s.role === 'heading'
              return (
                <tr key={s.name} className={s.previewPx < MIN_TEXT_PX ? 'is-small' : undefined} data-role={s.name}>
                  <td>{s.name}</td>
                  <td className="tv-px">{trim(s.previewPx)} px / {lead(s.lead)}</td>
                  <td>{trim(s.rem)}</td>
                  <td className="tv-use">{usedFor(s.exp)}</td>
                  <td>
                    <span className="tv-sample" style={{ fontSize: s.previewPx, lineHeight: s.lead, letterSpacing: `${s.track}em`, fontFamily: heading ? 'var(--sf)' : 'var(--sb)', fontWeight: heading ? 'var(--sfw)' : 'var(--sbw)' }}>{sample}</span>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </Frame>
  )
}

export const TYPE_SCALE_SCENES = [
  { id: 'article', name: 'Article', Scene: ArticleScene },
  { id: 'app', name: 'App screen', Scene: AppScene },
  { id: 'steps', name: 'Steps', Scene: StepsScene },
]
