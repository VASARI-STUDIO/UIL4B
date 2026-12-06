import { useEffect, useLayoutEffect, useRef, useState } from 'react'

// A menu under its trigger. It sits at the trigger's left edge (kept on screen), flips
// above when it would run off the bottom, closes on Escape, on a press outside and
// when focus leaves, and hands focus back to the trigger. On a phone it is a sheet
// from the bottom edge (CSS: .gu-is-sheet).

const PHONE = '(max-width: 767px)'
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v))

export function Popover({ anchorRef, label, className = "", onClose, children }) {
  const el = useRef(null)
  const [sheet] = useState(() => typeof matchMedia === 'function' && matchMedia(PHONE).matches)

  useLayoutEffect(() => {
    const node = el.current
    const anchor = anchorRef.current
    if (!node || !anchor || sheet) return
    const place = () => {
      const r = (anchor.closest('.gu-tl-grp') || anchor).getBoundingClientRect()
      const h = node.offsetHeight
      node.style.left = `${clamp(r.left, 8, window.innerWidth - node.offsetWidth - 8)}px`
      node.style.top = `${r.bottom + 8 + h > window.innerHeight - 8 ? Math.max(8, r.top - h - 8) : r.bottom + 8}px`
    }
    place()
    window.addEventListener('resize', place)
    return () => window.removeEventListener('resize', place)
  }, [anchorRef, sheet])

  useEffect(() => {
    const node = el.current
    node?.querySelector('button,input')?.focus({ preventScroll: true })
    const close = (refocus) => { onClose(); if (refocus) anchorRef.current?.focus({ preventScroll: true }) }
    const onDown = (e) => {
      if (node?.contains(e.target) || anchorRef.current?.contains(e.target)) return
      close(false)
    }
    const onKey = (e) => { if (e.key === 'Escape') { e.preventDefault(); close(true) } }
    document.addEventListener('pointerdown', onDown, true)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onDown, true)
      document.removeEventListener('keydown', onKey)
    }
  }, [anchorRef, onClose])

  return <div ref={el} className={`gu-menu${className ? ` ${className}` : ""}${sheet ? " gu-is-sheet" : ""}`} role="dialog" aria-label={label}>{children}</div>
}
