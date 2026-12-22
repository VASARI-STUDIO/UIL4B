// Low Tide Sessions: an A2 gig poster (1190 by 1684), painted with the user's palette. A picture: nothing
// focusable. Secondary is the sky behind the title, Primary the sun and its broken reflection, Deep the sea,
// Accent the tide line that dips under the three day columns. The stage scales the sheet; this draws it at
// print size, with a 1 px edge that stays 1 px on screen (sheetEdge.js).
import { useRef } from 'react'
import { lowTideVars } from './lowtideVars.js'
import { useSheetFonts, useSheetEdge } from './sheetEdge.js'
import '../../../../styles/scenes/preview-fonts.css'
import '../../../../styles/scenes/tidemark-fonts.css'
import './lowtide.css'

// The sun's reflection: nine rows, Primary only, round caps. Row width tapers 500 to 150 px, stroke 12 to 5 px,
// and each row is broken into two or three pieces with uneven gaps. Seeded, so it draws the same every time.
function reflection() {
  let seed = 11
  const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 }
  const lines = []
  for (let i = 0; i < 9; i += 1) {
    const t = i / 8
    const w = 500 - 350 * t
    const sw = 12 - 7 * t
    const y = 1036 + i * 24
    const parts = 2 + Math.floor(rand() * 2)
    const gaps = Array.from({ length: parts - 1 }, () => 14 + rand() * 34)
    const free = w - gaps.reduce((a, b) => a + b, 0)
    const weights = Array.from({ length: parts }, () => 0.6 + rand())
    const sum = weights.reduce((a, b) => a + b, 0)
    let x = 595 - w / 2 + (rand() - 0.5) * 24
    weights.forEach((k, p) => {
      const len = (free * k) / sum
      lines.push({ key: `${i}-${p}`, x1: +(x + sw / 2).toFixed(1), x2: +(x + len - sw / 2).toFixed(1), y, sw: +sw.toFixed(1) })
      x += len + (gaps[p] || 0)
    })
  }
  return lines
}

// The tide line: one sine across the sea, its troughs under the three day columns (x 72, 442, 812), each marked by a dot.
const TROUGHS = [72, 442, 812]
const MID = 1284
const AMP = 16
function tidePath() {
  let d = ''
  for (let x = -4; x <= 1194; x += 5) d += `${d ? 'L' : 'M'}${x} ${(MID + AMP * Math.cos((2 * Math.PI * (x - 72)) / 370)).toFixed(1)}`
  return d
}
const FONT_FILES = ['/fonts/barlow-condensed/BarlowCondensed-700.latin.woff2', '/fonts/barlow-condensed/BarlowCondensed-600.latin.woff2', '/fonts/instrument-sans-latin.woff2']
const FONTS = ['700 16px "Barlow Condensed"', '600 16px "Barlow Condensed"', '400 16px "Instrument Sans"']
const LINES = reflection()
const TIDE = tidePath()

const DAYS = [
  ['Friday 6 March', 'Low tide 6.42 pm', ['Late Ferry', 'Paper Harbour', 'The Long Swell']],
  ['Saturday 7 March', 'Low tide 7.31 pm', ['Saltwater Choir', 'Jetty Static', 'Gale Watch', 'Sandspit Radio']],
  ['Sunday 8 March', 'Low tide 8.17 pm', ['Kelp Forest Orchestra', 'Mudflat', 'Slack Water, closing set']],
]

/**
 * @param {object} props
 * @param {object} props.roles from derivePaletteRoles
 * @param {string[]} [props.extras] palette colours beyond the five slots
 * @param {'light'|'dark'} [props.theme] the app theme; a printed sheet does not change with it
 */
export default function LowTidePoster({ roles, extras = [], theme = 'light' }) {
  const ref = useRef(null)
  useSheetEdge(ref)
  useSheetFonts(ref, FONT_FILES, FONTS)
  return (
    <div ref={ref} className="pps lt" style={lowTideVars(roles, extras)} role="img" aria-label={`Low Tide Sessions poster preview using your palette, ${theme} theme`}>
      <svg className="lt-device" width="1190" height="1684" viewBox="0 0 1190 1684" aria-hidden="true" focusable="false">
        <defs><clipPath id="lt-above"><rect x="0" y="0" width="1190" height="1010" /></clipPath></defs>
        <rect x="0" y="0" width="1190" height="1010" fill="var(--lt-sky)" data-role="secondary" />
        <circle cx="595" cy="1010" r="250" fill="var(--pv-primary)" clipPath="url(#lt-above)" data-role="primary" />
        <rect x="0" y="1010" width="1190" height="674" fill="var(--lt-sea)" data-role="deep" />
        <g stroke="var(--pv-primary)" strokeLinecap="round" data-role="primary">
          {LINES.map((l) => <line key={l.key} x1={l.x1} x2={l.x2} y1={l.y} y2={l.y} strokeWidth={l.sw} />)}
        </g>
        <path d={TIDE} fill="none" stroke="var(--lt-tide)" strokeWidth="4" strokeLinecap="round" data-role="accent" />
        <g fill="var(--lt-tide)" stroke="var(--lt-sea)" strokeWidth="3">
          {TROUGHS.map((x) => <circle key={x} cx={x} cy={MID + AMP} r="7.5" />)}
        </g>
      </svg>

      <div className="lt-top"><span>Three nights of music on the Williamstown waterfront</span><b>6, 7 and 8 March 2027</b></div>
      <h1 className="lt-title">Low tide<br />sessions</h1>
      <p className="lt-tag">Every set starts at low tide.</p>

      <div className="lt-lineup">
        {DAYS.map(([day, tide, acts]) => (
          <section key={day}>
            <h2>{day}</h2>
            <p className="lt-tide">{tide}</p>
            <ul>{acts.map((a) => <li key={a}>{a}</li>)}</ul>
          </section>
        ))}
      </div>
      <div className="lt-foot"><span>Nelson Place, Williamstown</span><span>Tickets from $45. Under-18s free with an adult.</span><span>lowtidesessions.example</span></div>
    </div>
  )
}
