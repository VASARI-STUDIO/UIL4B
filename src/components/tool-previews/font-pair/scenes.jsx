// The Font Pair preview's three scenes: UI L4B's Learn article, its Type scale screen and an A3
// poster, set in the user's two families. A scene is a picture (no focusable elements). Each text
// block carries `data-role`, so
// a legend chip can ring every block set in that face. Every number printed is worked out from
// the pair and the scale; the article reports its own body line length.
import { useLayoutEffect, useRef } from 'react'
import { ARTICLE_P1, ARTICLE_P2, CONTENTS, RATIO_ROWS, paintVars } from './tokens.js'
import { measureLineChars } from './measure.js'
import '../../../styles/tool-previews/type-scenes.css'

function Root({ theme, fonts, className, name, children }) {
  return (
    <div className={`tv ${className || ''}`} style={paintVars(theme, fonts)} role="img" aria-label={`${name} preview in your two fonts, ${theme} theme`}>
      {children}
    </div>
  )
}

/** Re-measure the body line whenever the faces, words, width or text size change, and once fonts arrive. */
function useLineLength(ref, onMeasure, deps) {
  useLayoutEffect(() => {
    const el = ref.current
    if (!el || !onMeasure) return undefined
    const run = () => onMeasure(measureLineChars(el))
    run()
    const fonts = document.fonts
    fonts?.ready?.then(run)
    fonts?.addEventListener?.('loadingdone', run)
    // Turning the phone, or a larger text size, changes the paragraph and nothing in `deps`.
    const size = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(run)
    size?.observe(el)
    return () => {
      fonts?.removeEventListener?.('loadingdone', run)
      size?.disconnect()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)
}

/** Set a headline at its own size, or smaller when the longest word would break: a wide face keeps whole words. */
function useWholeWords(ref, deps) {
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return undefined
    const fit = () => {
      el.style.fontSize = ''
      el.style.overflowWrap = 'normal'
      const room = el.clientWidth
      const need = el.scrollWidth
      if (room && need > room) el.style.fontSize = `${Math.floor(parseFloat(getComputedStyle(el).fontSize) * Math.max(0.4, room / (need + 2)))}px`
      el.style.overflowWrap = ''
    }
    fit()
    const fonts = document.fonts
    fonts?.ready?.then(fit)
    fonts?.addEventListener?.('loadingdone', fit)
    const watch = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(fit)
    watch?.observe(el.parentElement)
    return () => { fonts?.removeEventListener?.('loadingdone', fit); watch?.disconnect() }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)
}

const repeat = (text, n) => Array.from({ length: n }, () => text).join(' ')

export function ArticleScene({ theme, fonts, faces, text, phone, onMeasure }) {
  const bodyRef = useRef(null)
  const headRef = useRef(null)
  const title = text || 'Modular type scales'
  const lead = text || 'How a modular type scale works: size = base x ratio^step, which ratio suits which interface, why a ratio compounds, and how clamp() joins two scales.'
  const p1 = text ? repeat(text, 3) : ARTICLE_P1
  const p2 = text ? repeat(text, 2) : ARTICLE_P2
  const quote = text || 'Two numbers is the whole appeal.'
  useLineLength(bodyRef, onMeasure, [bodyRef, onMeasure, faces.h.name, faces.b.name, faces.h.weight, faces.b.weight, text, phone, theme])
  useWholeWords(headRef, [headRef, title, faces.h.name, faces.h.weight, phone])
  if (phone) {
    return (
      <Root theme={theme} fonts={fonts} className="tv-art tv-ph" name="Article">
        <header>
          <small>Learn, type</small>
          <div className="tv-h1" data-role="heading" ref={headRef}>{title}</div>
          <p className="tv-lead" data-role="body">{lead}</p>
        </header>
        <div className="tv-bw">
          <div className="tv-h2" data-role="heading">The formula</div>
          <p className="tv-b" data-role="body line" ref={bodyRef}>{p1}</p>
          <blockquote data-role="heading">{quote}</blockquote>
          <p className="tv-b" data-role="body">{p2}</p>
        </div>
      </Root>
    )
  }
  return (
    <Root theme={theme} fonts={fonts} className="tv-art" name="Article">
      <nav>
        <b data-role="heading">UI L4B Learn</b>
        <span>Colour</span><span className="tv-on">Type</span><span>Icons</span>
      </nav>
      <header>
        <small>Learn, type</small>
        <div className="tv-h1" data-role="heading" ref={headRef}>{title}</div>
        <p className="tv-lead" data-role="body">{lead}</p>
      </header>
      <div className="tv-cols">
        <div>
          <div className="tv-h2" data-role="heading">The formula</div>
          <p className="tv-b" data-role="body line" ref={bodyRef}>{p1}</p>
          <blockquote data-role="heading">{quote}</blockquote>
          <p className="tv-b" data-role="body">{p2}</p>
          <div className="tv-h2 tv-h2b" data-role="heading">Choosing a ratio</div>
          <table data-role="body">
            <thead><tr><th>Ratio</th><th>Name</th><th>Suits</th></tr></thead>
            <tbody>{RATIO_ROWS.map(([r, n, s]) => <tr key={r}><td>{r}</td><td>{n}</td><td>{s}</td></tr>)}</tbody>
          </table>
        </div>
        {/* Sample page content, so it is not announced as a landmark of this site. */}
        <aside role="presentation">
          <div className="tv-h3" data-role="heading">On this page</div>
          {CONTENTS.map((c, i) => <span key={c} className={i === 0 ? 'tv-a tv-on' : 'tv-a'} data-role="body">{c}</span>)}
          <div className="tv-try">
            <div className="tv-h3" data-role="heading">Try it</div>
            <p>Set a base and a ratio and copy the CSS.</p>
            <span className="tv-btn">Open Type Scale</span>
          </div>
        </aside>
      </div>
    </Root>
  )
}

/** The body face at UI sizes (`scale`: base, ratioLabel, hint and the step list): labels, inputs, a table and a badge, on UI L4B's Type scale screen. */
export function AppScene({ theme, fonts, text, phone, scale }) {
  return (
    <Root theme={theme} fonts={fonts} className={phone ? 'tv-ui tv-ui--ph' : 'tv-ui'} name="App screen">
      {!phone && (
        <aside>
          <b data-role="heading">UI L4B</b>
          <span className="tv-nav">Dashboard</span><span className="tv-nav tv-on" data-role="strong">Type scale</span>
          <span className="tv-nav">Font pair</span><span className="tv-nav">Brand kits</span><span className="tv-nav">Settings</span>
        </aside>
      )}
      <div className="tv-main">
        <div className="tv-hd">
          <div className="tv-h1" data-role="heading">{text || 'Type scale'}</div>
          <p data-role="body">Set a base and a ratio. Every step is worked out for you.</p>
        </div>
        <div>
          <div className="tv-h2" data-role="heading">Scale</div>
          <label data-role="strong">Base size</label>
          <div className="tv-in" data-role="body">{scale.base} px</div>
          <label data-role="strong">Ratio</label>
          <div className="tv-in" data-role="body">{scale.ratioLabel}</div>
          <p className="tv-help" data-role="body">{scale.hint}</p>
          <div className="tv-btns"><span className="tv-btn" data-role="strong">Copy CSS</span><span className="tv-btn tv-sec" data-role="strong">Save to project</span></div>
        </div>
        <div>
          <div className="tv-h2" data-role="heading">Steps</div>
          <table data-role="body">
            <thead><tr><th>Step</th><th>Size</th><th>Line height</th><th /></tr></thead>
            <tbody>
              {scale.list.map((r) => (
                <tr key={r.name}>
                  <td>{r.name}</td><td>{r.px} px</td><td>{r.lead}</td>
                  <td>{r.px < 12 ? <span className="tv-bd">Under 12 px</span> : null}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </Root>
  )
}

/** An A3 poster (842 by 1191): the heading face at 132 px over the body face at 24. */
export function PosterScene({ theme, fonts, faces, text, phone }) {
  const headRef = useRef(null)
  const head = text || 'Two numbers and one operation.'
  const para = text ? repeat(text, 3) : ARTICLE_P1
  useWholeWords(headRef, [headRef, head, faces?.h.name, faces?.h.weight, phone])
  return (
    <Root theme={theme} fonts={fonts} className={phone ? 'tv-pos tv-pos--ph' : 'tv-pos'} name="Poster">
      <span className="tv-k" data-role="body">UI L4B Learn</span>
      <div className="tv-h1" data-role="heading" ref={headRef}>{head}</div>
      <p data-role="body">{para}</p>
      <div className="tv-ft" data-role="strong"><span>Modular type scales</span><span>uil4b.com/learn</span></div>
    </Root>
  )
}

export const FONT_PAIR_SCENES = [
  { id: 'article', name: 'Article', short: 'Article', hint: '1280', width: 1280, height: 800, fill: true, Scene: ArticleScene },
  { id: 'app', name: 'App screen', short: 'App', hint: '1280', width: 1280, height: 800, fill: true, Scene: AppScene },
  { id: 'poster', name: 'Poster', short: 'Poster', hint: 'A3', width: 842, height: 1191, fill: false, Scene: PosterScene },
]
