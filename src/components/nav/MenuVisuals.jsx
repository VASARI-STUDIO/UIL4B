import { GLYPHS, GLYPHS_ROW } from './menuGlyphs'
import { MOMENT_OF } from './menuMoments'
import { formatRatio } from './menuBrand'

export function MenuGlyph({ row, animated = false }) {
  const key = row.id === 'icon-library' ? 'icons' : row.id === 'principles' || row.id.startsWith('learn-') ? 'guide' : row.id
  const markup = (animated ? GLYPHS_ROW[key] : null) || GLYPHS[key] || GLYPHS.soon
  return <span className="mx-gl" aria-hidden="true"><svg viewBox="0 0 20 20" dangerouslySetInnerHTML={{ __html: markup }} /></span>
}

export function MenuName({ row }) {
  const moment = MOMENT_OF[row.id]
  if (moment === 'font-pair') return <span className="mx-nm">{row.label.split(' ').map((word, i) => <span key={word}>{i > 0 && ' '}<span className="mx-w"><span className="mx-a">{word}</span><span className="mx-b" aria-hidden="true" style={{ fontFamily: i ? '"Big Shoulders Display"' : 'Literata', fontWeight: i ? 700 : 600 }}>{word}</span></span></span>)}</span>
  if (moment === 'font-gallery') return <span className="mx-nm mx-w"><span className="mx-a">{row.label}</span>{['Big Shoulders Display', 'Instrument Sans', 'Literata'].map((font, i) => <span key={font} className={`mx-f${i + 1}`} aria-hidden="true" style={{ fontFamily: `"${font}"`, fontWeight: i ? 500 : 700 }}>{row.label}</span>)}</span>
  if (moment === 'contrast') return <span className="mx-nm"><span className="mx-w1">Contrast</span> Checker</span>
  if (moment === 'tint' || moment === 'palette') return <span className="mx-nm">{[...row.label].map((letter, i) => <span className="mx-lt" key={i} style={{ '--mx-letter': i }}>{letter}</span>)}</span>
  return <span className="mx-nm">{row.label}</span>
}

export function MenuStill({ row, brand }) {
  if (!brand.showOutput || row.soon) return null
  const id = row.id
  let output
  if (['palette', 'palette-library', 'semantic', 'tint'].includes(id)) {
    const colors = id === 'tint' ? brand.ramp : brand.colors.slice(0, 5)
    output = colors.map((hex, i) => <i key={i} style={{ background: hex, ...(id === 'semantic' ? { width: 10, height: 10, borderRadius: '50%' } : null) }} />)
  } else if (id === 'gradient' || id === 'gradient-gallery') output = <span className="mx-bar" style={{ background: `linear-gradient(90deg in oklab,${brand.accent},${brand.second})` }} />
  else if (id === 'contrast') output = formatRatio(brand.ratio)
  else if (id === 'font-pair' || id === 'font-gallery') output = <><span className="mx-aa" style={{ fontFamily: `"${brand.heading}"` }}>Aa</span><span className="mx-aa" style={{ fontFamily: `"${brand.body}"` }}>Aa</span></>
  else if (id === 'type-scale') output = `${brand.scale[0]} → ${brand.scale.at(-1)}`
  else if (id === 'file-converter') output = 'PNG → WebP'
  else if (id === 'ratio') output = '16:9'
  else return null
  return <span className="mx-chip" aria-hidden="true">{output}</span>
}
