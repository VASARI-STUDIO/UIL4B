import { useLayoutEffect, useRef, useState } from 'react'
import ColorPickerPop from '../ColorPickerPop'
import useMediaQuery from '../../hooks/useMediaQuery'
import { useCloseOnBack } from '../../hooks/useCloseOnBack'

export default function ColourPicker({ value, onChange, label, className, children, result, swatches, swatchNames, hueOnly = false }) {
  const ref = useRef(null)
  const [open, setOpen] = useState(false)
  const phone = useMediaQuery('(max-width: 767px)')
  // The panel rests just above the strip it belongs to, whatever sits under the strip.
  useLayoutEffect(() => {
    if (!open || phone || !hueOnly) return undefined
    const root = document.documentElement
    const place = () => {
      const strip = ref.current?.closest('.sc-bottom')
      if (strip) root.style.setProperty('--sc-picker-bottom', `${Math.round(window.innerHeight - strip.getBoundingClientRect().top + 8)}px`)
    }
    place()
    window.addEventListener('resize', place)
    return () => { window.removeEventListener('resize', place); root.style.removeProperty('--sc-picker-bottom') }
  }, [open, phone, hueOnly])
  // The slider's handle shows the colour it is choosing.
  useLayoutEffect(() => {
    if (!open) return undefined
    document.documentElement.style.setProperty('--sc-picker-colour', value)
    return () => document.documentElement.style.removeProperty('--sc-picker-colour')
  }, [open, value])
  const close = () => {
    const notation = document.querySelector('.sc-picker-sheet .menu-select-trigger[aria-expanded="true"]')
    if (notation) {
      notation.click()
      notation.focus({ preventScroll: true })
      return false
    }
    const trigger = ref.current?.querySelector('.cpk-trigger')
    if (trigger?.getAttribute('aria-expanded') === 'true') trigger.click()
    setOpen(false)
    trigger?.focus({ preventScroll: true })
  }
  useCloseOnBack(open && !phone, close)
  return <span ref={ref} className="sc-picker-wrap" onClickCapture={(e) => {
    const trigger = e.target.closest('.cpk-trigger')
    if (trigger) setOpen(trigger.getAttribute('aria-expanded') !== 'true')
  }}>
    <ColorPickerPop value={value} onChange={onChange} ariaLabel={label} portal swatches={swatches} swatchNames={swatchNames}
      triggerClassName={className} triggerChildren={children} popClassName={`sc-picker-sheet${hueOnly ? ' sc-picker-sheet--hue' : ''}`}
      headNote={result} onClose={() => {
        setOpen(false)
        requestAnimationFrame(() => {
          if (document.activeElement === document.body) ref.current?.querySelector('.cpk-trigger')?.focus({ preventScroll: true })
        })
      }} />
  </span>
}
