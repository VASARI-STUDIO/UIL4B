import { useRef, useState } from 'react'
import ColorPickerPop from '../ColorPickerPop'
import useMediaQuery from '../../hooks/useMediaQuery'
import { useCloseOnBack } from '../../hooks/useCloseOnBack'

export default function ColourPicker({ value, onChange, label, className, children, result, swatches, swatchNames, hueOnly = false }) {
  const ref = useRef(null)
  const [open, setOpen] = useState(false)
  const phone = useMediaQuery('(max-width: 767px)')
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
