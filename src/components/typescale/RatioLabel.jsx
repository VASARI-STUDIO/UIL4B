import { useLayoutEffect, useRef, useState } from 'react'

// The ratio in the phone dock: its name and number where both fit, then the name alone, then the number alone,
// so neither is ever cut. What is put away stays laid out, out of sight, so it can be measured again.
export default function RatioLabel({ name, value }) {
  const box = useRef(null)
  const [show, setShow] = useState('both')
  const [big, setBig] = useState(false)
  useLayoutEffect(() => {
    const el = box.current
    const [nameEl, valueEl] = el.children
    const fit = () => {
      const room = el.clientWidth
      if (!room) return
      const wide = nameEl.scrollWidth
      // Large phone text: the bar gives the ratio more room (type-scale.css). Read from the text size, never
      // from the room, so the two cannot set each other off.
      setBig(parseFloat(getComputedStyle(nameEl).fontSize) >= 20)
      setShow(wide + 8 + valueEl.scrollWidth <= room ? 'both' : wide <= room ? 'name' : 'value')
    }
    fit()
    if (typeof ResizeObserver === 'undefined') return undefined
    const watch = new ResizeObserver(fit)
    for (const node of [el, nameEl, valueEl]) watch.observe(node)
    return () => watch.disconnect()
  }, [name, value])
  return <span ref={box} className="tsc-dock-ratio-t" data-show={show} data-big={big || undefined}><b>{name}</b><span className="tsc-dock-ratio-v">{value}</span></span>
}
