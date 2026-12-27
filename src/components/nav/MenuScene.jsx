// The picture side of the header's menus: one small, readable piece of each tool, drawn from that tool's own
// output. Decoration for the row beside it, so the whole stage is hidden from screen readers.
// The samples are shared with the dashboard's pictures (toolSamples.js).
import { useEffect, useState } from 'react'
import { prefersReducedMotion } from '../spectrum/reducedMotion'
import { clay, EMOJI, FILLS, ICONS, PALETTE, PHOTO_KB, SETS, STATES, STOPS, TICK, TINT, VASE } from './toolSamples'
import '../../styles/tool-faces.css'
import '../../styles/menu-scene.css'

const Svg = ({ d, size = 22 }) => <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round"><path d={d} /></svg>
const CROSS = 'M18 6L6 18M6 6l12 12'
const COPY = 'M20 9h-9a2 2 0 00-2 2v9a2 2 0 002 2h9a2 2 0 002-2v-9a2 2 0 00-2-2zM5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1'

const Palette = () => <div className="ms-bands">{PALETTE.map(([name, hex, ratio, ink]) => <div key={hex} style={{ background: hex, color: ink }}><b>{name}</b><code>{hex}</code><span>{ratio}</span></div>)}</div>

const Gradient = () => (
  <div className="ms-card ms-gradient">
    <div className="ms-fill" style={{ background: `linear-gradient(135deg, ${STOPS.map(([c, at]) => `${c} ${at}%`).join(', ')})` }} />
    <div className="ms-track" style={{ background: `linear-gradient(90deg, ${STOPS.map(([c, at]) => `${c} ${at}%`).join(', ')})` }}>{STOPS.map(([c, at]) => <i key={c} style={{ left: `${at}%`, background: c }} />)}</div>
    <ul>{STOPS.map(([c, at]) => <li key={c}><i style={{ background: c }} /><code>{c}</code><span>{at}%</span></li>)}</ul>
  </div>
)

const Contrast = () => (
  <div className="ms-card ms-contrast">
    <div><strong>5.2<small>:1</small></strong><p>Easy to read at a glance?</p></div>
    <ul>{[['Normal text, AA', '4.5:1', true], ['Large text, AA', '3:1', true], ['Normal text, AAA', '7:1', false]].map(([what, needs, ok]) => <li key={what}><b>{what}</b><span>{needs}</span><em data-ok={ok || undefined}><Svg d={ok ? TICK : CROSS} size={14} />{ok ? 'Pass' : 'Fail'}</em></li>)}</ul>
  </div>
)

const Tint = () => (
  <div className="ms-tint">{TINT.map(([step, hex, light]) => (
    <div key={step} data-yours={step === 500 || undefined} style={{ background: hex, color: step < 500 ? '#0f0f10' : '#fff' }}>
      <b>{step}</b><i style={{ top: `${100 - light * 0.86}%` }} />{step === 500 && <span>Yours<code>{hex}</code></span>}
    </div>
  ))}</div>
)

const Semantic = () => (
  <div className="ms-semantic">
    <div className="ms-states">{STATES.map(([name, hex, ratio]) => <div key={name} style={{ background: hex }}><b>{name}</b><span><code>{hex}</code>{ratio}</span></div>)}</div>
    <p data-tone="good"><Svg d={TICK} size={18} /><span><b>Your order is on its way</b>It should arrive on Wednesday.</span></p>
    <p data-tone="bad"><Svg d="M12 8v5M12 16.5h.01M12 2a10 10 0 100 20 10 10 0 000-20z" size={18} /><span><b>Your card was declined</b>Nothing was charged.</span></p>
  </div>
)

const Icons = () => (
  <div className="ms-pick">
    <div className="ms-search"><Svg d={ICONS[1]} size={16} />Search icons</div>
    <div className="ms-grid">{ICONS.map((d, i) => <i key={d} data-on={i === 6 || undefined}><Svg d={d} size={26} /></i>)}</div>
    <div className="ms-bar"><b>Heart</b><span><Svg d={COPY} size={14} />SVG</span><span><Svg d={COPY} size={14} />JSX</span></div>
  </div>
)

const Emoji = () => (
  <div className="ms-pick ms-emoji">
    <div className="ms-search"><Svg d={ICONS[1]} size={16} />Search emoji</div>
    <div className="ms-grid">{EMOJI.map((e, i) => <i key={e} data-on={i === 9 || undefined}>{e}</i>)}</div>
    <div className="ms-bar"><b>Sparkles</b><code>U+2728</code><span><Svg d={COPY} size={14} />Copy</span></div>
  </div>
)

const FACES = [['Fraunces', 'Serif', 600], ['Outfit', 'Sans serif', 600], ['Big Shoulders', 'Display', 800], ['Young Serif', 'Serif', 400], ['Manrope', 'Sans serif', 700]]
const FontGallery = () => <ul className="ms-faces">{FACES.map(([name, kind, weight]) => <li key={name}><b style={{ fontFamily: `'MS ${name}'`, fontWeight: weight }}>{name}</b><span>{kind}</span></li>)}</ul>

const FontPair = () => (
  <div className="ms-card ms-pair">
    <h4>Bread worth getting up early for</h4>
    <p>We start the ovens at four and open the door at seven. Come early for the rye, or later for whatever is still warm.</p>
    <dl><div><dt>Heading</dt><dd style={{ fontFamily: "'MS Fraunces'", fontWeight: 600 }}>Fraunces</dd></div><div><dt>Body</dt><dd style={{ fontFamily: "'MS Manrope'", fontWeight: 500 }}>Manrope</dd></div></dl>
  </div>
)

// 16px and a ratio of 1.25, each step rounded for the label only.
const SCALE = [4, 3, 2, 1, 0, -1].map((step) => 16 * 1.25 ** step)
const TypeScale = () => (
  <div className="ms-scale">
    <p><b>Major third</b><span>1.25</span></p>
    <ul>{SCALE.map((px) => <li key={px}><code>{Number(px.toFixed(1))}</code><b style={{ fontSize: `${px}px` }}>Every size</b></li>)}</ul>
  </div>
)

// The sizes of the three files this site serves for the same photo.
const FILES = [['JPG', PHOTO_KB.JPG, 100], ['WebP', PHOTO_KB.WebP, 60], ['AVIF', 52, 50]]
const Converter = () => (
  <div className="ms-card ms-files">
    <img src="/home-bookmarks/riders-644.webp" width="644" height="392" alt="" decoding="async" />
    <ul>{FILES.map(([kind, kb, share]) => <li key={kind}><b>{kind}</b><i><u style={{ width: `${share}%` }} /></i><span>{kb} KB</span></li>)}</ul>
  </div>
)

const photo = (name) => ({ src: `/samples/menu/${name}-440.webp`, srcSet: `/samples/menu/${name}-440.webp 1x, /samples/menu/${name}-880.webp 2x`, alt: '', decoding: 'async' })
const Ratio = () => (
  <div className="ms-ratio">
    <div className="ms-crop"><img {...photo('coast')} width="440" height="293" /><i /></div>
    <p><strong>1920 × 1080</strong><span>16:9</span></p>
    <ul>{[['1:1', 1], ['4:5', 0.8], ['3:2', 1.5], ['16:9', 1.778], ['9:16', 0.5625]].map(([name, r]) => <li key={name} data-on={name === '16:9' || undefined}><i style={r >= 1 ? { width: 26, height: 26 / r } : { height: 26, width: 26 * r }} />{name}</li>)}</ul>
  </div>
)

const Model = () => (
  <div className="ms-model">
    <svg viewBox="0 0 200 208" role="presentation">{VASE.map(({ d, lit }, i) => <path key={i} d={d} fill={clay(lit)} stroke={clay(lit + 0.1)} strokeWidth=".5" strokeLinejoin="round" />)}</svg>
    <p><b>vase.obj</b><span>Convert to</span></p>
    <ul>{['GLB', 'STL', 'PLY', 'USDZ'].map((f, i) => <li key={f} data-on={i === 0 || undefined}>{f}</li>)}</ul>
  </div>
)

const ALT = 'Sunlit entry with a blue door, a wooden bench and an olive tree in a clay pot'
const AltText = () => (
  <div className="ms-card ms-alt">
    <img {...photo('interior')} width="440" height="293" />
    <div><b>Alt text</b><p>{ALT}</p><span>{ALT.length} characters</span></div>
  </div>
)

const PaletteLibrary = () => <div className="ms-sets">{SETS.map(([name, ...colours]) => <figure key={name}><div>{colours.map((c) => <i key={c} style={{ background: c }} />)}</div><figcaption>{name}</figcaption></figure>)}</div>

const GradientLibrary = () => <div className="ms-sets">{FILLS.map(([name, css]) => <figure key={name}><div style={{ background: `linear-gradient(${css})` }} /><figcaption>{name}</figcaption></figure>)}</div>

const Community = () => <div className="ms-sets ms-made">{[['Brand guide cover', 1], ['Typefaces', 14], ['Device page', 19]].map(([name, n]) => <figure key={name}><img src={`/home-exports/v2/uil4b-foundry/p${String(n).padStart(2, '0')}-m.webp`} width="480" height="270" alt="" decoding="async" /><figcaption>{name}</figcaption></figure>)}</div>

const SCENES = {
  palette: Palette, gradient: Gradient, contrast: Contrast, tint: Tint, semantic: Semantic, icons: Icons, 'icon-library': Icons, emoji: Emoji,
  'font-gallery': FontGallery, 'font-pair': FontPair, 'type-scale': TypeScale, 'file-converter': Converter, ratio: Ratio, '3d-converter': Model,
  'alt-text': AltText, 'palette-library': PaletteLibrary, 'gradient-gallery': GradientLibrary, inspiration: Community,
}

/** The fade in menu-scene.css, and a frame over. */
const FADE_MS = 170

/**
 * Every row's picture, one on top of the other. A picture fades in over the last one, and that fade always finishes.
 * Then the stage goes to the row pointed at by now, passing over any between: so nothing half-faded is dropped, no
 * older picture comes back, and there is always one whole picture.
 */
export default function MenuScenes({ ids, on }) {
  const [{ now, under }, setStage] = useState({ now: on, under: null })
  if (!under && now !== on) setStage({ now: on, under: now })
  useEffect(() => {
    if (!under) return undefined
    const timer = setTimeout(() => setStage({ now, under: null }), prefersReducedMotion() ? 0 : FADE_MS)
    return () => clearTimeout(timer)
  }, [now, under])
  return ids.map((id) => {
    const Scene = SCENES[id]
    if (!Scene) return null
    return <div key={id} className="ms" data-scene={id} data-on={id === now || undefined} data-fading={(id === now && Boolean(under)) || undefined} data-under={id === under || undefined}><Scene /></div>
  })
}
