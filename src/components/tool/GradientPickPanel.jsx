import { exportMade } from '../../utils/productEvents'
import { useEffect, useRef, useState } from 'react'
import MenuSelect from './MenuSelect'
import ToolIcon from './ToolIcon'
import { COLOR_FORMATS, formatColor, normalizeHex, parseColor, readNotation, writeNotation } from '../../utils/colorFormats'
import { addRecentColor, getRecentColors } from '../../utils/recentColors'
import '../../styles/pages/gradient-drill.css'

const unit = (n) => Math.min(1, Math.max(0, n))

function toHsv(hex) {
  const n = normalizeHex(hex) || '#000000'
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(n.slice(i, i + 2), 16) / 255)
  const v = Math.max(r, g, b)
  const d = v - Math.min(r, g, b)
  let h = 0
  if (d) h = v === r ? ((g - b) / d + 6) % 6 : v === g ? (b - r) / d + 2 : (r - g) / d + 4
  return { h: h * 60, s: v ? d / v : 0, v }
}

function toHex({ h, s, v }) {
  const part = (n) => {
    const k = (n + h / 60) % 6
    return Math.round(255 * (v - v * s * Math.max(0, Math.min(k, 4 - k, 1)))).toString(16).padStart(2, '0')
  }
  return `#${part(5)}${part(3)}${part(1)}`
}

const NOTATIONS = COLOR_FORMATS.map((f) => ({ value: f, label: f.toUpperCase() }))

/** The colour picker inside the side panel. Every change applies at once. */
export default function GradientPickPanel({ title, value, groups, onChange, onClose }) {
  const hex = normalizeHex(value) || '#000000'
  const root = useRef(null)
  const square = useRef(null)
  const [format, setFormat] = useState(readNotation)
  // The hue and saturation are kept while they still make this colour: a grey has no hue of its own.
  const [own, setOwn] = useState(() => toHsv(hex))
  const hsv = toHex(own).toLowerCase() === hex.toLowerCase() ? own : toHsv(hex)
  const [typed, setTyped] = useState(null)
  const [bad, setBad] = useState(false)
  const [copied, setCopied] = useState(null)
  const [recents, setRecents] = useState(getRecentColors)
  const shown = typed ?? (format === 'hex' ? hex.toUpperCase() : formatColor(hex, format))

  useEffect(() => { square.current?.focus({ preventScroll: true }) }, [])

  const set = (next) => {
    setOwn(next)
    setTyped(null)
    setBad(false)
    setCopied(null)
    onChange(toHex(next).toUpperCase())
  }
  const remember = (colour) => setRecents(addRecentColor(colour))
  const pick = (colour) => { set(toHsv(colour)); remember(colour) }

  const fromSquare = (e) => {
    const box = square.current.getBoundingClientRect()
    set({ h: hsv.h, s: unit((e.clientX - box.left) / box.width), v: 1 - unit((e.clientY - box.top) / box.height) })
  }
  const squareKeys = (e) => {
    const step = e.shiftKey ? 0.1 : 0.01
    const move = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, step], ArrowDown: [0, -step] }[e.key]
    if (!move) return
    e.preventDefault()
    e.stopPropagation()
    set({ h: hsv.h, s: unit(hsv.s + move[0]), v: unit(hsv.v + move[1]) })
  }

  const applyTyped = () => {
    if (typed == null) return
    const parsed = parseColor(typed)
    if (!parsed) { setBad(true); return }
    pick(parsed.hex)
  }

  const sample = async () => {
    try {
      const { sRGBHex } = await new window.EyeDropper().open()
      if (normalizeHex(sRGBHex)) pick(normalizeHex(sRGBHex))
    } catch { /* closed without picking */ }
  }
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(shown)
      exportMade('copy')
      setCopied(hex)
    } catch {
      setCopied('failed')
    }
  }

  return (
    <div className="grd-drill" role="group" aria-label={title} ref={root}>
      <div className="grd-dh">
        <h2>{title}</h2>
        <button type="button" className="grd-textbtn" onClick={onClose}>Done</button>
      </div>
      <div className="grd-drill-body grd-pk">
        <div>
          <div ref={square} className="grd-sv" tabIndex={0} role="application" aria-label="Colour square, arrow keys to change"
            style={{ '--hue': `hsl(${hsv.h} 100% 50%)` }} onKeyDown={squareKeys} onKeyUp={() => remember(hex)}
            onPointerDown={(e) => { e.preventDefault(); e.currentTarget.focus({ preventScroll: true }); e.currentTarget.setPointerCapture(e.pointerId); fromSquare(e) }}
            onPointerMove={(e) => { if (e.currentTarget.hasPointerCapture(e.pointerId)) fromSquare(e) }}
            onPointerUp={() => remember(toHex(own))}>
            <i style={{ left: `${hsv.s * 100}%`, top: `${(1 - hsv.v) * 100}%`, background: hex }} />
          </div>
        </div>
        <div>
          <input className="grd-hue" type="range" min="0" max="359" step="1" value={Math.round(hsv.h) % 360} aria-label="Hue"
            style={{ '--hue': `hsl(${hsv.h} 100% 50%)` }} onChange={(e) => set({ h: Number(e.target.value), s: hsv.s, v: hsv.v })}
            onPointerUp={() => remember(hex)} onKeyUp={() => remember(hex)} />
          <div className="grd-vals">
            <input className={`grd-val${bad ? ' is-err' : ''}`} aria-label="Colour value" aria-invalid={bad || undefined} spellCheck="false" value={shown}
              onChange={(e) => { setTyped(e.target.value); setBad(false) }} onBlur={applyTyped}
              onKeyDown={(e) => { if (e.key === 'Enter') applyTyped() }} />
            <MenuSelect className="grd-nota" ariaLabel="Colour format" value={format} options={NOTATIONS}
              onChange={(f) => { writeNotation(f); setFormat(f); setTyped(null); setBad(false) }} />
            {typeof window !== 'undefined' && 'EyeDropper' in window && (
              <button type="button" className="grd-pkbtn" onClick={sample} aria-label="Pick from the screen" title="Pick from the screen"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><path d="m12.75 8.25 3 3M4.5 19.5l1-3.6 8.2-8.2 2.7 2.7-8.2 8.2zM13.5 7.5l2.6-2.6a2 2 0 0 1 2.9 2.9l-2.6 2.6" /></svg></button>
            )}
            <button type="button" className="grd-pkbtn" onClick={copy} aria-label={copied === hex ? 'Copied' : `Copy ${shown}`} title={copied === hex ? 'Copied' : 'Copy'}>
              <ToolIcon name={copied === hex ? 'check' : 'copy'} size={18} />
            </button>
          </div>
          {bad && <p className="grd-help" role="alert">Couldn’t read that. Try #1A2B3C, rgb(), hsl() or oklch().</p>}
          {copied === 'failed' && <p className="grd-help" role="alert">Couldn’t copy. Select the code and copy it yourself.</p>}
          {[...groups, { label: 'Recent', items: recents.map((c) => ({ hex: c, label: `Use ${c.toUpperCase()}` })) }]
            .filter((g) => g.items.length > 0).sort((a, b) => (a.order || 2) - (b.order || 2)).map((g) => (
              <section key={g.label} aria-label={g.label}>
                <h3>{g.label}</h3>
                <div className="grd-sw9">
                  {g.items.map((c, i) => (
                    <button key={`${c.hex}-${i}`} type="button" style={{ background: c.hex }} aria-label={c.label} title={c.hex.toUpperCase()}
                      aria-pressed={c.hex.toLowerCase() === hex.toLowerCase()} onClick={() => pick(c.hex)} />
                  ))}
                </div>
              </section>
            ))}
        </div>
      </div>
    </div>
  )
}
