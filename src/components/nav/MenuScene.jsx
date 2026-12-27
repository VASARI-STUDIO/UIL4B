// The picture side of the header's menus: one small, readable piece of each tool, drawn from that tool's own
// output. Decoration for the row beside it, so the whole stage is hidden from screen readers.
//
// Icon shapes are from Lucide (ISC), the same set the Icon Library credits.
import { useEffect, useState } from 'react'
import { prefersReducedMotion } from '../spectrum/reducedMotion'
import '../../styles/menu-scene.css'

const Svg = ({ d, size = 22 }) => <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round"><path d={d} /></svg>
const TICK = 'M20 6L9 17l-5-5'
const CROSS = 'M18 6L6 18M6 6l12 12'
const COPY = 'M20 9h-9a2 2 0 00-2 2v9a2 2 0 002 2h9a2 2 0 002-2v-9a2 2 0 00-2-2zM5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1'

// Names and ratios as Palette gives them for these five colours.
const PALETTE = [
  ['Muted Botanica', '#2F6F5E', '5.9:1', '#fff'], ['Sun-Baked Saffron', '#F2C14E', '12.5:1', '#0f0f10'],
  ['Sun-Bleached Pistachio', '#8FB8A8', '9.5:1', '#0f0f10'], ['Warm Alabaster', '#F4F1EA', '18.6:1', '#0f0f10'], ['Raw Terrazzo', '#1D2B27', '14.7:1', '#fff'],
]
const Palette = () => <div className="ms-bands">{PALETTE.map(([name, hex, ratio, ink]) => <div key={hex} style={{ background: hex, color: ink }}><b>{name}</b><code>{hex}</code><span>{ratio}</span></div>)}</div>

const STOPS = [['#12332B', 0], ['#2F6F5E', 45], ['#F2C14E', 100]]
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

// Tint's own steps for #2563EB: step, colour, lightness.
const TINT = [[50, '#F0F5FF', 97], [100, '#C6DAFF', 89], [200, '#9CBEFF', 80], [300, '#71A1FF', 72], [400, '#4681FE', 63], [500, '#2563EB', 55], [600, '#194FC8', 47], [700, '#0D3CA6', 40], [800, '#032A85', 33], [900, '#001865', 26], [950, '#000647', 19]]
const Tint = () => (
  <div className="ms-tint">{TINT.map(([step, hex, light]) => (
    <div key={step} data-yours={step === 500 || undefined} style={{ background: hex, color: step < 500 ? '#0f0f10' : '#fff' }}>
      <b>{step}</b><i style={{ top: `${100 - light * 0.86}%` }} />{step === 500 && <span>Yours<code>{hex}</code></span>}
    </div>
  ))}</div>
)

// Black on each, rounded down as the tool rounds.
const STATES = [['Error', '#EF4444', '5.5:1'], ['Warning', '#F59E0B', '9.7:1'], ['Success', '#22C55E', '9.2:1'], ['Information', '#3B82F6', '5.7:1']]
const Semantic = () => (
  <div className="ms-semantic">
    <div className="ms-states">{STATES.map(([name, hex, ratio]) => <div key={name} style={{ background: hex }}><b>{name}</b><span><code>{hex}</code>{ratio}</span></div>)}</div>
    <p data-tone="good"><Svg d={TICK} size={18} /><span><b>Your order is on its way</b>It should arrive on Wednesday.</span></p>
    <p data-tone="bad"><Svg d="M12 8v5M12 16.5h.01M12 2a10 10 0 100 20 10 10 0 000-20z" size={18} /><span><b>Your card was declined</b>Nothing was charged.</span></p>
  </div>
)

const ICONS = [
  'M3 9l9-7 9 7v11a2 2 0 01-2 2H5a2 2 0 01-2-2z', 'M11 3a8 8 0 100 16 8 8 0 000-16zM21 21l-4.35-4.35', 'M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2M12 3a4 4 0 100 8 4 4 0 000-8z', 'M19 4H5a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2V6a2 2 0 00-2-2zM16 2v4M8 2v4M3 10h18',
  'M19 21l-7-5-7 5V5a2 2 0 012-2h10a2 2 0 012 2z', 'M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2zM22 6l-10 7L2 6', 'M20.84 4.61a5.5 5.5 0 00-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 00-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 000-7.78z', 'M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0118 0zM12 7a3 3 0 100 6 3 3 0 000-6z',
  'M12 2a10 10 0 100 20 10 10 0 000-20zM12 6v6l4 2', 'M18 10h-1.26A8 8 0 109 20h9a5 5 0 000-10z', 'M20 12v10H4V12M2 7h20v5H2zM12 22V7M12 7H7.5a2.5 2.5 0 110-5C11 2 12 7 12 7zM12 7h4.5a2.5 2.5 0 000-5C13 2 12 7 12 7z', 'M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5',
  'M22 19a2 2 0 01-2 2H4a2 2 0 01-2-2V5a2 2 0 012-2h5l2 3h9a2 2 0 012 2z', 'M3 18v-6a9 9 0 0118 0v6M21 19a2 2 0 01-2 2h-1a2 2 0 01-2-2v-3a2 2 0 012-2h3zM3 19a2 2 0 002 2h1a2 2 0 002-2v-3a2 2 0 00-2-2H3z', 'M13 2L3 14h9l-1 8 10-12h-9l1-8z', 'M21 12.79A9 9 0 1111.21 3 7 7 0 0021 12.79z',
]
const Icons = () => (
  <div className="ms-pick">
    <div className="ms-search"><Svg d={ICONS[1]} size={16} />Search icons</div>
    <div className="ms-grid">{ICONS.map((d, i) => <i key={d} data-on={i === 6 || undefined}><Svg d={d} size={26} /></i>)}</div>
    <div className="ms-bar"><b>Heart</b><span><Svg d={COPY} size={14} />SVG</span><span><Svg d={COPY} size={14} />JSX</span></div>
  </div>
)

const EMOJI = ['😀', '😍', '😎', '🤔', '👋', '👍', '🙌', '👀', '🔥', '✨', '🎉', '🚀', '🌱', '☕', '🎨', '📌']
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
const FILES = [['JPG', 99, 100], ['WebP', 59, 59], ['AVIF', 36, 36]]
const Converter = () => (
  <div className="ms-card ms-files">
    <img src="/home-bookmarks/white-wall-644.webp" width="644" height="392" alt="" decoding="async" />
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

// A turned vase, worked out as a small mesh and shaded by which way each face looks.
const VASE = (() => {
  const line = [[0, 0.5], [0.05, 0.62], [0.2, 0.86], [0.38, 0.98], [0.55, 0.86], [0.7, 0.56], [0.8, 0.4], [0.9, 0.42], [1, 0.56]]
  const around = 22
  const tilt = 0.34
  const at = (row, k) => {
    const [h, r] = line[row]
    const a = (k / around) * Math.PI * 2
    const x = r * Math.cos(a) * 0.62
    const z = r * Math.sin(a) * 0.62
    const y = h * 1.9 - 0.95
    return [x, y * Math.cos(tilt) - z * Math.sin(tilt), y * Math.sin(tilt) + z * Math.cos(tilt)]
  }
  const faces = []
  for (let row = 0; row < line.length - 1; row += 1) {
    for (let k = 0; k < around; k += 1) {
      const p = [at(row, k), at(row, k + 1), at(row + 1, k + 1), at(row + 1, k)]
      const u = p[1].map((v, i) => v - p[0][i])
      const w = p[3].map((v, i) => v - p[0][i])
      const n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]].map((v) => -v)
      const long = Math.hypot(...n)
      const [nx, ny, nz] = n.map((v) => v / long)
      const lit = Math.max(0, nx * -0.45 + ny * 0.55 + nz * 0.7)
      faces.push({ deep: p.reduce((sum, v) => sum + v[2], 0) / 4, lit: nz > 0 ? 0.3 + lit * 0.68 : 0.24, d: `M${p.map(([x, y]) => `${(100 + x * 92).toFixed(1)} ${(104 - y * 92).toFixed(1)}`).join('L')}Z` })
    }
  }
  return faces.sort((a, b) => a.deep - b.deep)
})()
const Model = () => (
  <div className="ms-model">
    <svg viewBox="0 0 200 208" role="presentation">{VASE.map(({ d, lit }, i) => { const c = `rgb(${[232, 146, 104].map((v) => Math.round(v * lit)).join(' ')})`; return <path key={i} d={d} fill={c} stroke={`rgb(${[232, 146, 104].map((v) => Math.round(v * Math.min(1, lit + 0.1))).join(' ')})`} strokeWidth=".5" strokeLinejoin="round" /> })}</svg>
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

const SETS = [['Midnight Teal', '#222831', '#393E46', '#00ADB5', '#EEEEEE'], ['Terracotta Dusk', '#264653', '#2A9D8F', '#E9C46A', '#E76F51'], ['Forest Floor', '#1A4D2E', '#4F6F52', '#E8DFCA', '#F5EFE6'], ['Ocean Deep', '#0B2447', '#19376D', '#576CBC', '#A5D7E8']]
const PaletteLibrary = () => <div className="ms-sets">{SETS.map(([name, ...colours]) => <figure key={name}><div>{colours.map((c) => <i key={c} style={{ background: c }} />)}</div><figcaption>{name}</figcaption></figure>)}</div>

const FILLS = [['Sunset Blaze', '135deg, #FF512F 0%, #F09819 100%'], ['Golden Hour', '120deg, #FF5F6D 0%, #FFC371 100%'], ['Mango Pulp', '90deg, #F09819 0%, #EDDE5D 100%'], ['Sand Dune', '100deg, #D1913C 0%, #FFD194 100%']]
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
