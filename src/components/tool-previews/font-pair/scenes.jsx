// The Font Pair preview's three scenes: UI L4B's Learn article, its Type scale screen and an A3
// poster, set in the user's two families. A scene is a picture (no focusable elements). Each text
// block carries a face tag ("Archivo 800, 64 px") that "Show faces" reveals, and `data-role` so
// a legend chip can ring every block set in that face. Every number printed is worked out from
// the pair and the scale; the article reports its own body line length.
import { useLayoutEffect, useRef } from 'react'
import { ARTICLE_P1, ARTICLE_P2, CONTENTS, RATIO_ROWS, paintVars } from './tokens.js'
import { measureLineChars } from './measure.js'
import '../../../styles/tool-previews/type-scenes.css'

/** A face tag: family, weight and size of the block it sits in. Hidden until "Show faces". */
function Tag({ face, px }) {
  return <i className="tv-tag" aria-hidden="true">{face.name} {face.weight}, {px} px</i>
}

function Root({ theme, fonts, className, name, children }) {
  return (
    <div className={`tv ${className || ''}`} style={paintVars(theme, fonts)} role="img" aria-label={`${name} preview in your two fonts, ${theme} theme`}>
      {children}
    </div>
  )
}

/** Re-measure the body line whenever the faces, words or width change, and once fonts arrive. */
function useLineLength(ref, onMeasure, deps) {
  useLayoutEffect(() => {
    const el = ref.current
    if (!el || !onMeasure) return undefined
    const run = () => onMeasure(measureLineChars(el))
    run()
    const fonts = document.fonts
    fonts?.ready?.then(run)
    fonts?.addEventListener?.('loadingdone', run)
    return () => fonts?.removeEventListener?.('loadingdone', run)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)
}

const repeat = (text, n) => Array.from({ length: n }, () => text).join(' ')

export function ArticleScene({ theme, fonts, faces, text, phone, onMeasure }) {
  const bodyRef = useRef(null)
  const { h, b } = faces
  const title = text || 'Modular type scales'
  const lead = text || 'How a modular type scale works: size = base x ratio^step, which ratio suits which interface, why a ratio compounds, and how clamp() joins two scales.'
  const p1 = text ? repeat(text, 3) : ARTICLE_P1
  const p2 = text ? repeat(text, 2) : ARTICLE_P2
  const quote = text || 'Two numbers is the whole appeal.'
  useLineLength(bodyRef, onMeasure, [bodyRef, onMeasure, h.name, b.name, h.weight, b.weight, text, phone, theme])
  if (phone) {
    return (
      <Root theme={theme} fonts={fonts} className="tv-art tv-ph" name="Article">
        <header>
          <small>Learn, type</small>
          <h1 data-role="heading">{title}<Tag face={h} px={40} /></h1>
          <p className="tv-lead" data-role="body">{lead}<Tag face={b} px={18} /></p>
        </header>
        <div className="tv-bw">
          <h2 data-role="heading">The formula<Tag face={h} px={24} /></h2>
          <p className="tv-b" data-role="body line" ref={bodyRef}>{p1}<Tag face={b} px={17} /></p>
          <blockquote data-role="heading">{quote}<Tag face={h} px={26} /></blockquote>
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
        <h1 data-role="heading">{title}<Tag face={h} px={64} /></h1>
        <p className="tv-lead" data-role="body">{lead}<Tag face={b} px={21} /></p>
      </header>
      <div className="tv-cols">
        <div>
          <h2 data-role="heading">The formula<Tag face={h} px={30} /></h2>
          <p className="tv-b" data-role="body line" ref={bodyRef}>{p1}<Tag face={b} px={18} /></p>
          <blockquote data-role="heading">{quote}<Tag face={h} px={32} /></blockquote>
          <p className="tv-b" data-role="body">{p2}</p>
          <h2 className="tv-h2b" data-role="heading">Choosing a ratio</h2>
          <table data-role="body">
            <thead><tr><th>Ratio</th><th>Name</th><th>Suits</th></tr></thead>
            <tbody>{RATIO_ROWS.map(([r, n, s]) => <tr key={r}><td>{r}</td><td>{n}</td><td>{s}</td></tr>)}</tbody>
          </table>
        </div>
        <aside>
          <h3 data-role="heading">On this page<Tag face={h} px={16} /></h3>
          {CONTENTS.map((c, i) => <span key={c} className={i === 0 ? 'tv-a tv-on' : 'tv-a'} data-role="body">{c}{i === 0 && <Tag face={b} px={15} />}</span>)}
          <div className="tv-try">
            <h3 data-role="heading">Try it</h3>
            <p>Set a base and a ratio and copy the CSS.</p>
            <span className="tv-btn">Open Type Scale</span>
          </div>
        </aside>
      </div>
    </Root>
  )
}

/** The body face at UI sizes (`scale`: base, ratioLabel, hint and the step list): labels, inputs, a table and a badge, on UI L4B's Type scale screen. */
export function AppScene({ theme, fonts, faces, text, phone, scale }) {
  const { h, b, s } = faces
  return (
    <Root theme={theme} fonts={fonts} className={phone ? 'tv-ui tv-ui--ph' : 'tv-ui'} name="App screen">
      {!phone && (
        <aside>
          <b data-role="heading">UI L4B</b>
          <span className="tv-nav">Dashboard</span><span className="tv-nav tv-on" data-role="strong">Type scale<Tag face={s} px={15} /></span>
          <span className="tv-nav">Font pair</span><span className="tv-nav">Brand kits</span><span className="tv-nav">Settings</span>
        </aside>
      )}
      <main>
        <div className="tv-hd">
          <h1 data-role="heading">{text || 'Type scale'}<Tag face={h} px={30} /></h1>
          <p data-role="body">Set a base and a ratio. Every step is worked out for you.<Tag face={b} px={15} /></p>
        </div>
        <div>
          <h2 data-role="heading">Scale<Tag face={h} px={18} /></h2>
          <label data-role="strong">Base size<Tag face={s} px={14} /></label>
          <div className="tv-in" data-role="body">{scale.base} px<Tag face={b} px={15} /></div>
          <label data-role="strong">Ratio</label>
          <div className="tv-in" data-role="body">{scale.ratioLabel}</div>
          <p className="tv-help" data-role="body">{scale.hint}<Tag face={b} px={13} /></p>
          <div className="tv-btns"><span className="tv-btn" data-role="strong">Copy CSS</span><span className="tv-btn tv-sec" data-role="strong">Save to project</span></div>
        </div>
        <div>
          <h2 data-role="heading">Steps</h2>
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
      </main>
    </Root>
  )
}

/** An A3 poster (842 by 1191): the heading face at 132 px over the body face at 24. */
export function PosterScene({ theme, fonts, faces, text, phone }) {
  const { h, b, s } = faces
  const head = text || 'Two numbers and one operation.'
  const para = text ? repeat(text, 3) : ARTICLE_P1
  return (
    <Root theme={theme} fonts={fonts} className={phone ? 'tv-pos tv-pos--ph' : 'tv-pos'} name="Poster">
      <span className="tv-k" data-role="body">UI L4B Learn</span>
      <h1 data-role="heading">{head}<Tag face={h} px={phone ? 60 : 132} /></h1>
      <p data-role="body">{para}<Tag face={b} px={phone ? 17 : 24} /></p>
      <div className="tv-ft" data-role="strong"><span>Modular type scales</span><span>uil4b.com/learn</span><Tag face={s} px={phone ? 14 : 18} /></div>
    </Root>
  )
}

export const FONT_PAIR_SCENES = [
  { id: 'article', name: 'Article', hint: '1280', width: 1280, height: 800, fill: true, Scene: ArticleScene },
  { id: 'app', name: 'App screen', hint: '1280', width: 1280, height: 800, fill: true, Scene: AppScene },
  { id: 'poster', name: 'Poster', hint: 'A3', width: 842, height: 1191, fill: false, Scene: PosterScene },
]
