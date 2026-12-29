import { useState } from 'react'
import { contrastCards, onColour, readableOn, verdict } from './tools'

// One preview per tool, drawn live from the brand's own values (colours, heading face, type scale, status colours).
// Nothing here is a picture: each is markup and SVG, so it is sharp at any size and takes the brand's colours exactly.
// The brand is `brandOf(project)`, or the labelled example colours when there is no project.
//
// A preview that plays (the file converter's seam, the crop frame settling) plays once per visit; reduced motion turns
// it off (dashboard.css).

const played = new Set()
const firstPlay = (id) => {
  if (played.has(id)) return false
  played.add(id)
  return true
}

const ICON_PATHS = [
  'M12 5v14M5 12h14', 'M5 12.5l4.5 4.5L19 7', 'M5 12h14M13 6l6 6-6 6', 'M11 4a7 7 0 1 0 0 14a7 7 0 1 0 0-14zM16 16l4 4',
  'M4 11l8-7 8 7v9h-5v-6h-6v6H4z', 'M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 10c0 5.5-7 10-7 10z', 'M9 3.5h6l-1 6.5 3.5 3.5h-11L10 10zM12 13.5V21', 'M4 7h16M4 12h16M4 17h10',
  'M6 16v-5a6 6 0 0 1 12 0v5l1.5 2h-15zM10 20.5h4', 'M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.9-5.2-2.8-5.2 2.8 1-5.9-4.3-4.1 5.9-.8z', 'M4 6h16v12H4zM4 7l8 6 8-6', 'M12 4a4 4 0 1 0 0 8a4 4 0 1 0 0-8zM4.5 20c.8-3.6 3.9-5.5 7.5-5.5s6.7 1.9 7.5 5.5',
]
const RATIOS = [['16:9', 'Video', 1920, 1080], ['1:1', 'Square post', 1080, 1080], ['4:5', 'Feed post', 1080, 1350], ['9:16', 'Story', 1080, 1920]]
const fit = (s, base, width, k = 0.7) => Math.round(Math.min(base, width / (Math.max(1, s.length) * k)))
const face = (b) => (b.face ? { fontFamily: `'${b.face}', var(--font, system-ui), sans-serif`, fontWeight: b.weight } : { fontWeight: 600 })

// The brand's mark on a card: its accent block over its name, in its heading face.
function BrandCard({ b, ratio = '16 / 10', big }) {
  return (
    <div className="dc-card" style={{ background: b.paper, color: b.ink, aspectRatio: ratio, ...face(b) }}>
      <span className="blk" style={{ background: b.accent }} />
      <span className="nm" style={{ fontSize: `clamp(20px, ${big ? 6 : 5}cqi, ${fit(b.name, big ? 64 : 52, 520)}px)` }}>{b.name}</span>
    </div>
  )
}

function Contrast({ b }) {
  const cards = contrastCards(b)
  return (
    <div className="dc-demo dc-con" style={{ '--n': cards.length }}>
      {cards.map(({ bg, fg, r }) => {
        // The figure is the sample, so it may fail; the labels around it are always set to read at 4.5:1 or more.
        const lab = readableOn(bg, [b.ink, b.paper])
        return (
          <div key={bg + fg} style={{ background: bg, color: lab }}>
            <span className="mono">{bg} on {fg}</span>
            <b style={{ color: fg }}>{r.toFixed(1)}</b>
            <span>{verdict(r)}</span>
          </div>
        )
      })}
    </div>
  )
}

const Swatches = ({ b }) => (
  <div className="dc-demo dc-pal">
    {b.colours.slice(0, 6).map((c) => <div key={c} style={{ background: c, color: onColour(c, b.ink, b.paper) }}><small className="mono">{c}</small></div>)}
  </div>
)

const Tints = ({ b }) => (
  <div className="dc-demo dc-pal">
    {[100, 80, 60, 40, 20].map((o) => (
      <div key={o} style={{ background: `color-mix(in srgb, ${b.accent} ${o}%, ${b.paper})`, color: b.ink }}><span>{o}%</span><small className="mono">{b.accent}</small></div>
    ))}
  </div>
)

const Semantic = ({ b }) => (
  <div className="dc-demo dc-pal">
    {b.states.map(([n, c]) => <div key={n} style={{ background: c, color: onColour(c, '#16171A', '#FAFAF7') }}><span>{n}</span><small className="mono">{c}</small></div>)}
  </div>
)

// The gradient tool's own output, from the brand's colours.
const Gradient = ({ b }) => (
  <div className="dc-demo dc-grad" role="img" aria-label={`A gradient through ${b.name}'s colours`} style={{ background: `linear-gradient(120deg, ${b.colours.slice(0, 3).join(', ')})` }} />
)

function Type({ b, id }) {
  const sizes = b.scale.slice(0, 5)
  return (
    <div className="dc-demo dc-type" style={{ background: b.paper, color: b.ink, ...face(b) }}>
      {id === 'font-pair' ? (
        <>
          <span className="big">{b.name}</span>
          <span className="sub" style={{ fontFamily: 'var(--font, system-ui)', fontWeight: 400 }}>{b.face ? `${b.face}, ${b.weight}, over the body face` : 'Set a font pair and this shows yours.'}</span>
        </>
      ) : sizes.map((s) => (
        <span key={s} style={{ fontSize: `min(${s}px, 9cqi)`, lineHeight: 1.1 }}><small className="mono">{s}px</small>{b.name}</span>
      ))}
    </div>
  )
}

const Icons = ({ b }) => (
  <div className="dc-demo dc-icons" style={{ background: b.paper, color: b.ink }}>
    {ICON_PATHS.map((d, i) => (
      <span key={i} style={i === 0 ? { background: b.accent, color: onColour(b.accent, b.ink, b.paper) } : undefined}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d={d} /></svg>
      </span>
    ))}
  </div>
)

const EMOJI = ['🎨', '📐', '🖼️', '🔤', '📎', '✅', '☕', '🍞']

// A set of emoji on tiles in the brand's colours; the emoji keep their own colours.
const Emoji = ({ b }) => (
  <div className="dc-demo dc-emoji" style={{ background: b.paper, color: b.ink }}>
    <div className="grid" aria-hidden="true">
      {EMOJI.map((e, i) => {
        const bg = i % 4 === 0 ? b.accent : i % 4 === 2 ? `color-mix(in srgb, ${b.accent} 18%, ${b.paper})` : i % 4 === 1 ? b.paper : `color-mix(in srgb, ${b.ink} 8%, ${b.paper})`
        return <span key={e} style={{ background: bg }}>{e}</span>
      })}
    </div>
    <p>Copy one as text, or download it as an image. Emoji keep their own colours on any brand.</p>
  </div>
)

// The same brand card as a PNG on the left and a WebP on the right; the seam sweeps across once, then holds.
function Convert({ b }) {
  const play = useState(() => firstPlay('file-converter'))[0]
  return (
    <div className="dc-demo dc-stack">
      <div className={`dc-frame dc-cv${play ? ' play' : ''}`}>
        <BrandCard b={b} big ratio="2 / 1" />
        <span className="tag l">PNG</span><span className="tag r">WebP</span>
        <span className="seam" aria-hidden="true"><i /></span>
      </div>
      <p className="cap">A card in {b.name}'s colours: the picture stays the same either side of the seam. Your own file's sizes show when you drop it in.</p>
    </div>
  )
}

// A crop frame on a brand sign.
function Aspect({ b }) {
  const [r, setR] = useState('4:5')
  const play = useState(() => firstPlay('ratio'))[0]
  const cur = RATIOS.find((x) => x[0] === r)
  const wide = cur[2] > cur[3]
  return (
    <div className="dc-demo dc-stack">
      <div className={`dc-frame dc-asp${play ? ' play' : ''}`}>
        <BrandCard b={b} ratio="16 / 8" big />
        <div className={`crop${wide ? ' wide' : ''}`} key={r} style={{ aspectRatio: `${cur[2]} / ${cur[3]}` }} />
        <span className="badge">{cur[0]} at <span className="mono">{cur[2]} × {cur[3]}</span></span>
      </div>
      <div className="dc-ratios" role="group" aria-label="Crop the sample to">
        {RATIOS.map((x) => <button key={x[0]} type="button" aria-pressed={x[0] === r} onClick={() => setR(x[0])}>{x[0]} {x[1]}</button>)}
      </div>
    </div>
  )
}

// What Alt Text writes for one of the site's own photos.
const ALT_SAMPLE = 'A street lamp’s shadow on a white and blue wall with black shutters'
const Alt = () => (
  <div className="dc-demo dc-alt">
    <img
      src="/home-try/white-wall-640.webp" srcSet="/home-try/white-wall-640.webp 640w, /home-try/white-wall-1280.webp 1280w" sizes="(min-width: 1100px) 420px, 90vw"
      width="640" height="389" alt="" loading="lazy" decoding="async"
    />
    <div className="txt">
      <p className="cap">Alt Text writes, for this photo:</p>
      <p className="dc-code mono">alt="{ALT_SAMPLE}"</p>
    </div>
  </div>
)

// A sample cube, in the brand's colours, lit from the top left on a ground shadow.
const Cube = ({ b }) => {
  const lit = `color-mix(in srgb, ${b.accent} 55%, ${b.ink})`
  return (
    <div className="dc-demo dc-stack">
      <div className="dc-cube" style={{ background: b.paper }}>
        <svg viewBox="0 0 240 240" role="img" aria-label={`A sample cube in ${b.name}'s colours`}>
          <ellipse cx="120" cy="214" rx="78" ry="12" fill={b.ink} opacity=".16" />
          <path d="M120 28l78 45v94l-78 45-78-45V73z" fill={b.ink} />
          <path d="M42 73l78 45v94l-78-45z" fill={lit} />
          <path d="M120 28l78 45-78 45-78-45z" fill={b.accent} />
          <path d="M120 28l39 22.5-78 45L42 73z" fill={b.paper} opacity=".22" />
          <path d="M120 118v94M42 73l78 45 78-45" stroke={b.paper} strokeOpacity=".55" strokeWidth="1.5" fill="none" />
        </svg>
      </div>
      <p className="cap">A sample cube. Your own model's size and format show when you drop it in.</p>
    </div>
  )
}

const PREVIEWS = {
  contrast: Contrast, palette: Swatches, tint: Tints, semantic: Semantic, gradient: Gradient,
  'font-pair': Type, 'type-scale': Type, 'font-gallery': Type, icons: Icons, emoji: Emoji,
  'file-converter': Convert, ratio: Aspect, 'alt-text': Alt, '3d-converter': Cube,
}

/** The preview for a tool id, drawn on brand `b`. A tool with no preview of its own shows the brand's colours. */
export default function ToolPreview({ id, b }) {
  const Draw = PREVIEWS[id] || Swatches
  return <div className="dc-pv" data-tool={id}><Draw b={b} id={id} /></div>
}
