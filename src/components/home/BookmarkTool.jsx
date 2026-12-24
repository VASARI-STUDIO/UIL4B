import { ALT_TEXT, CONTRAST_PAIR, CONTRAST_TEXT, EMOJI, PALETTE, PASSES_AA, TYPE_SCALE } from './bookmarksData.js'
import { JACKET, RIDERS } from './bookmarkPhotos.js'
import { ICON_SET, SEMANTIC, TINT } from './bookmarksSample.jsx'
import { SAMPLE_PAGE, TYPE } from './uil4bKit.js'

// WHAT EACH TOOL MAKES, at the size of the app in the middle of the bookmarks section, by the tool's
// `key`. All of it is the UI L4B sample kit. Decorative: the tool's name and job are the text beside
// it, so the whole picture is hidden from assistive tech. The small phone pictures are BookmarkSample.jsx.

const Photo = ({ of, w, h, className }) => <img {...of} width={w} height={h} alt="" decoding="async" className={className} />

const Icon = ({ k, size }) => <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">{ICON_SET[k]}</svg>
const [blue, ink, ivory] = PALETTE

const DRAW = {
  palette: () => (
    <span className="bt bt-cols">
      {PALETTE.map((c) => <span key={c.hex} style={{ background: c.hex, color: c.ink }}><b>{c.name}</b><code>{c.hex}</code></span>)}
    </span>
  ),
  semantic: () => (
    <span className="bt bt-rows">
      {SEMANTIC.map(([name, ramp]) => <span key={name} style={{ background: ramp[0], color: ramp[8] }}><b>{name}</b><span>{ramp.slice(2, 9).map((c) => <i key={c} style={{ background: c }} />)}</span></span>)}
    </span>
  ),
  tint: () => (
    <span className="bt bt-cols bt-tint">
      {TINT.map((c, k) => <span key={c} style={{ background: c }}>{k === 5 && <b>500</b>}</span>)}
    </span>
  ),
  gradient: () => (
    <span className="bt bt-grad" style={{ background: `linear-gradient(115deg, ${ink.hex} 4%, ${blue.hex} 52%, ${ivory.hex})` }}>
      <span style={{ background: `linear-gradient(90deg, ${ink.hex}, ${blue.hex} 52%, ${ivory.hex})` }}>
        {[[ink.hex, 0], [blue.hex, 52], [ivory.hex, 100]].map(([c, x]) => <i key={c} style={{ left: `${x}%`, background: c }} />)}
      </span>
    </span>
  ),
  contrast: () => (
    <span className="bt bt-contrast" style={{ background: CONTRAST_PAIR.bg, color: CONTRAST_PAIR.fg }}>
      <b>{CONTRAST_TEXT}<small>:1</small></b>
      <span>{CONTRAST_PAIR.label}</span>
      {PASSES_AA && <em>Passes AA</em>}
    </span>
  ),
  gallery: () => (
    <span className="bt bt-paper bt-faces">
      <span style={{ fontFamily: TYPE.stack, fontWeight: TYPE.headingWeight, letterSpacing: '-.03em' }}>{TYPE.family}</span>
      <span style={{ fontFamily: TYPE.monoStack }}>{TYPE.mono}</span>
    </span>
  ),
  pair: () => (
    <span className="bt bt-paper bt-pair" style={{ fontFamily: TYPE.stack }}>
      <b>{SAMPLE_PAGE.tagline}</b>
      <span>{SAMPLE_PAGE.lead}</span>
    </span>
  ),
  scale: () => (
    <span className="bt bt-paper bt-scale" style={{ fontFamily: TYPE.stack }}>
      {[...TYPE_SCALE].reverse().map((s) => <span key={s}><b style={{ fontSize: `${s / 4}cqw` }}>Aa</b><code>{s}</code></span>)}
    </span>
  ),
  icons: () => (
    <span className="bt bt-paper bt-icons">
      {ICON_SET.map((_, k) => <span key={k} data-on={k === 0 || undefined}><Icon k={k} size="54%" /></span>)}
    </span>
  ),
  emoji: () => <span className="bt bt-paper bt-emoji">{EMOJI.map((e) => <span key={e}>{e}</span>)}</span>,
  convert: () => (
    <span className="bt bt-convert">
      <Photo of={RIDERS} w={322} h={196} />
      <span><b>JPG</b><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14M13 6l6 6-6 6" /></svg><b>WebP</b></span>
    </span>
  ),
  ratio: () => (
    <span className="bt bt-paper bt-ratio">
      <Photo of={JACKET} w={224} h={280} />
      <span><b>4:5</b><span>1080 &times; 1350</span></span>
    </span>
  ),
  alt: () => (
    <span className="bt bt-alt">
      <Photo of={RIDERS} w={322} h={196} />
      <span>{ALT_TEXT}</span>
    </span>
  ),
}

export default function BookmarkTool({ name }) {
  const Draw = DRAW[name]
  return <Draw />
}
