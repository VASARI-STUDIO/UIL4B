import { useEffect, useRef } from 'react'

/** Random settings inside the side panel. The settings themselves are the page's. */
export default function GradientRandomPanel({ children, onClose }) {
  const root = useRef(null)
  useEffect(() => { root.current?.querySelector('[aria-checked="true"]')?.focus({ preventScroll: true }) }, [])
  return (
    <div className="grd-drill grd-rs" id="grd-random-settings" role="group" aria-label="Random settings" ref={root}>
      <div className="grd-dh">
        <h2>Random settings</h2>
        <button type="button" className="grd-textbtn" onClick={onClose}>Done</button>
      </div>
      <div className="grd-drill-body">{children}</div>
    </div>
  )
}
