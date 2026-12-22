// Margins Books: a 1080 by 1350 social post for a book launch, painted with the user's palette. A picture:
// nothing focusable. Secondary is the post's field, Primary the book cover (and the link in the foot strip,
// as text), Accent the year drawn as a horizon with twelve month ticks and July as a dot. The stage scales
// the post; this draws it at post size, with a 1 px edge that stays 1 px on screen.
import { useRef } from 'react'
import { marginsVars } from './marginsVars.js'
import { useSheetFonts, useSheetEdge } from '../lowtide/sheetEdge.js'
import '../../../../styles/scenes/tidemark-fonts.css'
import '../lowtide/lowtide.css'
import './margins.css'

const FONT_FILES = ['/fonts/newsreader/Newsreader-var.latin.woff2', '/fonts/newsreader/Newsreader-Italic-var.latin.woff2', '/fonts/instrument-sans-latin.woff2']
const FONTS = ['400 16px "Newsreader"', 'italic 400 16px "Newsreader"', '400 16px "Instrument Sans"']

// Twelve ticks across 464 px: x = i * 464 / 11. July (i = 6) is the dot at 253.1, so it gets no tick.
const TICKS = Array.from({ length: 12 }, (_, i) => i).filter((i) => i !== 6).map((i) => +((i * 464) / 11).toFixed(1))
const MONTHS = ['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D']

/**
 * @param {object} props
 * @param {object} props.roles from derivePaletteRoles
 * @param {string[]} [props.extras] palette colours beyond the five slots
 * @param {'light'|'dark'} [props.theme] the app theme; a post does not change with it
 */
export default function MarginsPost({ roles, extras = [], theme = 'light' }) {
  const ref = useRef(null)
  useSheetEdge(ref)
  useSheetFonts(ref, FONT_FILES, FONTS)
  return (
    <div ref={ref} className="pps mg" style={marginsVars(roles, extras)} role="img" aria-label={`Margins Books social post preview using your palette, ${theme} theme`}>
      <div className="mg-mast"><b>Margins</b><span>Books, Fitzroy</span></div>

      <div className="mg-cover" data-role="primary">
        <small>Mara Quill</small>
        <h2>The<br />Salt<br />Year</h2>
        <svg width="464" height="20" viewBox="0 -14 464 20" aria-hidden="true" focusable="false" data-role="accent">
          <line x1="0" y1="0" x2="464" y2="0" stroke="var(--mg-horizon)" strokeWidth="2" />
          <g stroke="var(--mg-horizon)" strokeWidth="2">
            {TICKS.map((x) => <line key={x} x1={x} x2={x} y1="0" y2="-10" />)}
          </g>
          <circle cx="253.1" cy="0" r="8" fill="var(--pv-accent)" stroke="var(--mg-horizon)" strokeWidth="2.5" />
        </svg>
        <div className="mg-months" aria-hidden="true">{MONTHS.map((m, i) => <span key={i}>{m}</span>)}</div>
        <span className="mg-press">Harbour Line Press</span>
      </div>

      <div className="mg-event">
        <h1>Launch<br />night</h1>
        <p className="mg-when">Thursday<br />18 March<br />6.30 pm</p>
        <p className="mg-who"><b>Mara Quill</b> reads from her first novel, then signs copies at the counter.</p>
        <p className="mg-where">212 Brunswick Street, Fitzroy</p>
      </div>

      <div className="mg-strip">
        <div><p className="mg-seats">60 seats, free to book.</p><p className="mg-bio">Link in our bio, or at the counter.</p></div>
        <span className="mg-link">marginsbooks.example/events</span>
      </div>
    </div>
  )
}
