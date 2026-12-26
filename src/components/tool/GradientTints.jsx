import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { tintRampForHex } from '../../utils/tintRamp'

// The eleven tints of a stop's colour, as one strip. Applying one is a Pro tool: a free
// account sees the strip, and a press raises the Pro pop-up without changing the stop.
// Its labels never carry a tint's code.

/** The ramp to show: the one the tint came from while the stop is still on it. */
function rampFor(color, base) {
  const cur = color.toUpperCase()
  const from = base && tintRampForHex(base, 11)
  return from && from.some((t) => t.hex.toUpperCase() === cur) ? from : tintRampForHex(color, 11)
}

export function TintsMore() {
  const navigate = useNavigate()
  return <button type="button" className="grd-tn-more" onClick={() => navigate('/plans')}>See what Pro adds</button>
}

export function TintStrip({ color, base, isPro, onApply, onGate }) {
  const tints = useMemo(() => rampFor(color, base), [color, base])
  const on = tints.findIndex((t) => t.hex.toUpperCase() === color.toUpperCase())
  const [focus, setFocus] = useState(null)
  const stop = focus ?? Math.max(0, on)
  const typed = useRef({ text: '', at: 0 })
  // Typing a tint's number (7, or 7 0 0) goes to it, as in the site's menus.
  const byNumber = (key) => {
    if (!/^\d$/.test(key)) return null
    const now = Date.now()
    const text = now - typed.current.at < 700 ? typed.current.text + key : key
    typed.current = { text, at: now }
    const hit = tints.findIndex((t) => String(t.label).startsWith(text))
    return hit < 0 ? null : hit
  }
  const keys = (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]
    const to = step ? (stop + step + tints.length) % tints.length : e.key === 'Home' ? 0 : e.key === 'End' ? tints.length - 1 : byNumber(e.key)
    if (to == null) return
    e.preventDefault()
    e.stopPropagation()
    setFocus(to)
    e.currentTarget.children[to]?.focus()
  }
  return (
    <>
      <div className="grd-tn" role="group" aria-label="Tints" onKeyDown={keys}>
        {tints.map((t, i) => (
          <button
            key={t.label}
            type="button"
            data-tint={t.label}
            className={i === on ? 'is-on' : ''}
            tabIndex={i === stop ? 0 : -1}
            style={{ background: t.hex }}
            title={isPro ? `${t.label}, ${t.hex.toUpperCase()}` : undefined}
            aria-label={`${isPro ? `Apply tint ${t.label}, ${t.hex.toUpperCase()}` : `Tint ${t.label} (Pro)`}${i === on ? ', in use' : ''}`}
            onFocus={() => setFocus(i)}
            onClick={() => { if (isPro) onApply(t.hex.toUpperCase(), t.label, tints[5].hex); else onGate() }}
          />
        ))}
      </div>
      <div className="grd-tnl" aria-hidden="true">{tints.map((t) => <span key={t.label}>{t.label}</span>)}</div>
    </>
  )
}

/**
 * The strip as a small menu at a stop: by the pointer (x, y), or hung off the control that
 * opened it (`anchor`). Escape or a press outside closes it and focus goes back.
 */
export function TintPop({ title, x, y, anchor = null, focusFirst, returnTo, ignoreDownOn, onClose, onApply, onGate, ...strip }) {
  const box = useRef(null)
  useLayoutEffect(() => {
    const el = box.current
    const a = anchor?.getBoundingClientRect()
    const left = a ? a.left : x
    let top = a ? a.bottom + 6 : y
    if (top + el.offsetHeight > window.innerHeight - 8) top = (a ? a.top : y) - el.offsetHeight - 6
    el.style.left = `${Math.max(8, Math.min(window.innerWidth - el.offsetWidth - 8, left))}px`
    el.style.top = `${Math.max(8, top)}px`
  }, [x, y, anchor])
  useEffect(() => {
    if (focusFirst) box.current.querySelector('.grd-tn [tabindex="0"]')?.focus()
  }, [focusFirst])
  useEffect(() => {
    const back = () => { if (returnTo?.isConnected) returnTo.focus() }
    const down = (e) => { if (!box.current.contains(e.target) && !ignoreDownOn?.contains(e.target)) onClose() }
    const key = (e) => {
      if (e.key !== 'Escape' && e.key !== 'Tab') return
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation() }
      onClose()
      back()
    }
    window.addEventListener('pointerdown', down, true)
    window.addEventListener('keydown', key, true)
    window.addEventListener('resize', onClose)
    return () => {
      window.removeEventListener('pointerdown', down, true)
      window.removeEventListener('keydown', key, true)
      window.removeEventListener('resize', onClose)
    }
  }, [onClose, returnTo, ignoreDownOn])
  const apply = (...args) => {
    onApply(...args)
    onClose()
    if (returnTo?.isConnected) returnTo.focus()
  }
  const gate = () => { onClose(); onGate() }
  return (
    <div ref={box} className="grd-tintpop" role="dialog" aria-label={title} onContextMenu={(e) => e.preventDefault()}>
      <div className="grd-tintpop-t">{title}</div>
      <div className="grd-tintpop-b"><TintStrip {...strip} onApply={apply} onGate={gate} />{!strip.isPro && <TintsMore />}</div>
    </div>
  )
}
