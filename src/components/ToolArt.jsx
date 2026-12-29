// A tool's picture on a small tile: one real piece of what the tool gives, drawn to fill the tile.
// The same samples as the header's menus. A smaller tile shows fewer things, never smaller ones (tool-art.css).
// Decoration for the name beside it, so it is hidden from screen readers.
import { useId } from 'react'
import NavIcon from './NavIcon'
import { clay, EMOJI, FILLS, ICONS, PALETTE, PHOTO_KB, SETS, STATES, STOPS, TICK, TINT, VASE } from './nav/toolSamples'
import '../styles/tool-faces.css'
import '../styles/tool-art.css'

const Svg = ({ d }) => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round"><path d={d} /></svg>
const Photo = ({ src, sharp }) => <img src={src} srcSet={sharp && `${src} 1x, ${sharp} 2x`} width="440" height="293" alt="" decoding="async" draggable="false" />
const COAST = '/samples/menu/coast-440.webp'
const at = (stop, from, to) => from + ((to - from) * stop) / 100
// The line runs corner to corner, as on the tool, and the colours are laid along that same line.
const LINE = [[48, 34], [132, 70]]

function Gradient() {
  const id = useId()
  return (
    <span className="ta-fill"><svg viewBox="0 0 180 104" preserveAspectRatio="xMidYMid slice">
      <linearGradient id={id} gradientUnits="userSpaceOnUse" x1={LINE[0][0]} y1={LINE[0][1]} x2={LINE[1][0]} y2={LINE[1][1]}>{STOPS.map(([c, stop]) => <stop key={c} offset={`${stop}%`} stopColor={c} />)}</linearGradient>
      <rect width="180" height="104" fill={`url(#${id})`} />
      <path d={`M${LINE[0]}L${LINE[1]}`} stroke="#fff" strokeWidth="1.5" />
      {STOPS.map(([c, stop]) => <circle key={c} cx={at(stop, LINE[0][0], LINE[1][0])} cy={at(stop, LINE[0][1], LINE[1][1])} r="7" fill={c} stroke="#fff" strokeWidth="2.5" />)}
    </svg></span>
  )
}

const PICTURES = {
  palette: () => <span className="ta-bands">{PALETTE.map(([, hex]) => <i key={hex} style={{ background: hex }} />)}</span>,
  contrast: () => <span className="ta-ratio"><b>5.2<small>:1</small></b><span className="ta-more">Easy to read<span className="ta-long"> at a glance?</span></span></span>,
  'font-pair': () => <span className="ta-pair"><b>Bread<span className="ta-more"> worth getting up early for</span></b><span>Open at seven</span></span>,
  icons: () => <span className="ta-grid">{[0, 6, 1, 7, 12, 11, 8, 10].map((n) => <i key={n} data-on={n === 6 || undefined}><Svg d={ICONS[n]} /></i>)}</span>,
  'type-scale': () => <span className="ta-scale">{[4, 2, 0].map((step) => <span key={step} style={{ '--n': 1.25 ** step }}><span className="ta-more">{Math.round(16 * 1.25 ** step)}</span><b>Build</b></span>)}</span>,
  'file-converter': () => <span className="ta-photo"><Photo src="/home-bookmarks/white-wall-322.webp" sharp="/home-bookmarks/white-wall-644.webp" /><span className="ta-tag"><span className="ta-more">JPG {PHOTO_KB.JPG} KB</span><b>WebP<span className="ta-more"> {PHOTO_KB.WebP} KB</span></b></span></span>,
  gradient: () => <Gradient />,
  semantic: () => <span className="ta-states">{STATES.map(([name, hex], i) => <i key={name} style={{ background: hex }}><Svg d={['M12 6v7M12 18h.01', 'M12 3L2 20h20zM12 10v4M12 17h.01', TICK, 'M12 11v7M12 6h.01'][i]} /></i>)}</span>,
  tint: () => <span className="ta-tint">{TINT.map(([step, hex, light]) => <i key={step} data-yours={step === 500 || undefined} style={{ background: hex, color: step < 500 ? '#0f0f10' : '#fff' }}><u style={{ top: `${100 - light * 0.86}%` }} /></i>)}</span>,
  emoji: () => <span className="ta-grid ta-emoji">{[0, 10, 1, 8, 12, 11, 4, 13].map((n) => <i key={n}>{EMOJI[n]}</i>)}</span>,
  'font-gallery': () => <span className="ta-faces"><b>Young Serif</b><b>Big Shoulders</b><b>Outfit</b></span>,
  ratio: () => <span className="ta-photo ta-crop"><Photo src={COAST} /><i><b>16:9</b></i></span>,
  '3d-converter': () => <span className="ta-model"><svg viewBox="22 4 156 200">{VASE.map(({ d, lit }, i) => <path key={i} d={d} fill={clay(lit)} stroke={clay(lit + 0.1)} strokeWidth=".5" />)}</svg></span>,
  'alt-text': () => <span className="ta-photo ta-alt"><Photo src="/samples/menu/interior-440.webp" /><span className="ta-more">A blue door and a bench</span><span className="ta-tag"><b>Alt</b></span></span>,
  all: () => (
    <span className="ta-all">
      <i style={{ background: PALETTE[0][1] }} /><i className="ta-quiet"><b>Aa</b></i><i style={{ background: PALETTE[1][1] }} /><i><Photo src={COAST} /></i>
      <i className="ta-quiet"><Svg d={ICONS[6]} /></i><i style={{ background: clay(1) }} /><i style={{ background: `linear-gradient(135deg, ${STOPS.map(([c, stop]) => `${c} ${stop}%`).join(', ')})` }} /><i className="ta-quiet"><Svg d={ICONS[1]} /></i>
    </span>
  ),
  'palette-library': () => <span className="ta-sets">{SETS.map(([name, ...colours]) => <span key={name}>{colours.map((c) => <i key={c} style={{ background: c }} />)}</span>)}</span>,
  'gradient-gallery': () => <span className="ta-sets">{FILLS.map(([name, css]) => <span key={name} style={{ background: `linear-gradient(${css})` }} />)}</span>,
  inspiration: () => <span className="ta-photo"><Photo src="/home-exports/v2/uil4b-foundry/p23-m.webp" /></span>,
}
PICTURES['icon-library'] = PICTURES.icons

export default function ToolArt({ id }) {
  const Picture = PICTURES[id]
  return <span className="tool-art" data-art={id} aria-hidden="true">{Picture ? <Picture /> : <NavIcon id={id} />}</span>
}
