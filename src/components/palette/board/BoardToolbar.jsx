import { useLayoutEffect, useRef, useState } from 'react'
import Menu from '../../menu/Menu'
import { ToolIcon } from '../../tool/ToolLayout'

// The order things give up their place when the row runs out of room.
const STEPS = ['vision', 'back-icon', 'add-icon', 'system', 'explore', 'add', 'back']

// `parts` holds each control's node; `menuFor[id]` the More rows that stand in
// for it once it has left the row. `measureKey` changes when a label does.
export default function BoardToolbar({ parts, menuFor, extra, measureKey }) {
  const barRef = useRef(null)
  const [width, setWidth] = useState(0)
  const [fit, setFit] = useState({ key: '', step: 0 })
  const [more, setMore] = useState(null) // { keyboard, anchor } while open

  useLayoutEffect(() => {
    const bar = barRef.current
    const observer = new ResizeObserver(() => setWidth(bar.clientWidth))
    observer.observe(bar)
    document.fonts?.ready.then(() => setFit({ key: '', step: 0 }))
    return () => observer.disconnect()
  }, [])

  const key = `${width}|${measureKey}`
  const step = fit.key === key ? fit.step : 0
  useLayoutEffect(() => {
    const bar = barRef.current
    const full = bar.scrollWidth > bar.clientWidth
    // Measuring needs a render of the row first, then one step at a time.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (fit.key !== key) setFit({ key, step: 0 })
    else if (full && fit.step < STEPS.length) setFit({ key, step: fit.step + 1 })
  }, [key, fit])

  const gone = new Set(STEPS.slice(0, step))
  const items = [
    ...STEPS.filter((id) => gone.has(id) && menuFor[id]).flatMap((id) => menuFor[id]),
    ...extra,
  ]
  const show = (id) => (gone.has(id) ? null : parts[id]?.(gone.has(`${id}-icon`)))

  return (
    <div className="pal-bar" role="toolbar" aria-label="Palette tools" ref={barRef}>
      {show('back')}{show('seed')}{show('system')}{show('add')}
      {parts.undo()}{parts.redo()}{parts.roll()}
      <span className="pal-bar-gap" />
      {show('explore')}{show('vision')}
      <span className="pal-bar-item">
        <button
          type="button"
          className={more ? 'tl-btn pal-b pal-b--icon is-on' : 'tl-btn pal-b pal-b--icon'}
          aria-label="More tools"
          title="More tools"
          aria-haspopup="menu"
          aria-expanded={!!more}
          onClick={(e) => { const next = { keyboard: e.detail === 0, anchor: e.currentTarget }; setMore((cur) => (cur ? null : next)) }}
        >
          <ToolIcon name="dots-three" size={18} />
        </button>
      </span>
      {parts.preview()}{parts.save()}
      {more && (
        <Menu open onClose={() => setMore(null)} anchor={more.anchor} viaKeyboard={more.keyboard} label="More tools" items={items} />
      )}
    </div>
  )
}
