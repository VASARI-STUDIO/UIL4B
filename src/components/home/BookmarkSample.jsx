import { CONTRAST_PAIR, CONTRAST_TEXT, PALETTE } from './bookmarksData.js'
import { ICON_SET, SEMANTIC, TINT } from './bookmarksSample.jsx'
import { TYPE } from './uil4bKit.js'

// WHAT EACH BOOKMARK'S TOOL MAKES, as one small picture, by the tool's `key` (bookmarkMarks.js).
// Decorative: the name beside it says what it is. It fills the box it is given.

const fill = { display: 'flex', width: '100%', height: '100%' }
const paper = { ...fill, alignItems: 'center', justifyContent: 'center', gap: 6, background: '#F5F5F2', color: '#0F0F10', fontFamily: 'var(--hm-font)', lineHeight: 1 }
const Bars = ({ list }) => <span style={fill}>{list.map((c) => <i key={c} style={{ flex: 1, background: c }} />)}</span>
const Icon = ({ k }) => <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">{ICON_SET[k]}</svg>

const DRAW = {
  palette: () => <Bars list={PALETTE.map((c) => c.hex)} />,
  semantic: () => <Bars list={SEMANTIC.map(([, ramp]) => ramp[5])} />,
  tint: () => <Bars list={TINT.slice(0, 9)} />,
  gradient: () => <span style={{ ...fill, background: `linear-gradient(120deg, ${PALETTE[1].hex}, ${PALETTE[0].hex} 55%, ${PALETTE[2].hex})` }} />,
  contrast: () => <span style={{ ...paper, background: CONTRAST_PAIR.bg, color: CONTRAST_PAIR.fg, fontSize: 18, fontWeight: 600 }}>{CONTRAST_TEXT}:1</span>,
  gallery: () => <span style={{ ...paper, fontSize: 28 }}><b style={{ fontWeight: 600 }}>A</b><b style={{ fontWeight: 500, fontFamily: `"${TYPE.mono}", monospace` }}>A</b></span>,
  pair: () => <span style={{ ...paper, flexDirection: 'column', alignItems: 'flex-start', paddingLeft: 10, gap: 5 }}><b style={{ fontSize: 17, fontWeight: 600 }}>Heading</b><span style={{ fontSize: 12 }}>Body text</span></span>,
  scale: () => <span style={{ ...paper, alignItems: 'baseline', gap: 4, paddingTop: 16, fontWeight: 600 }}>{[11, 17, 24].map((s) => <span key={s} style={{ fontSize: s }}>Aa</span>)}</span>,
  icons: () => <span style={paper}><Icon k={0} /><Icon k={2} /></span>,
  emoji: () => <span style={{ ...paper, fontSize: 24 }}>🎨✨</span>,
  convert: () => <span style={{ ...paper, flexDirection: 'column', gap: 4, fontSize: 13, fontWeight: 600 }}><span>PNG</span><span style={{ color: '#2A60E8' }}>→ WebP</span></span>,
  ratio: () => <span style={paper}><i style={{ width: 28, height: 35, border: '2px solid #2A60E8', borderRadius: 3 }} /><b style={{ fontSize: 14, fontWeight: 600 }}>4:5</b></span>,
  alt: () => <img src="/home-bookmarks/white-wall-322.webp" width="322" height="196" alt="" loading="lazy" decoding="async" style={{ ...fill, objectFit: 'cover' }} />,
}

export default function BookmarkSample({ name }) {
  const Draw = DRAW[name]
  return Draw ? <Draw /> : null
}
