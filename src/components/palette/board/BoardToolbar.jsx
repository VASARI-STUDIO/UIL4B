import { useLayoutEffect, useRef, useState } from 'react'
import BoardIcon from './BoardIcon'

// The order things give up their place when the row runs out of room.
const STEPS = ['vision', 'back-icon', 'add-icon', 'system', 'preview-icon', 'explore', 'add', 'back']

// `parts` holds each control's node; `menuFor[id]` the More row that stands in
// for it once it has left the row. `measureKey` changes when a label does.
export default function BoardToolbar({ parts, menuFor, onMore, moreOpen, measureKey, phone, min = 0 }) {
  const barRef = useRef(null)
  const [width, setWidth] = useState(0)
  const [fit, setFit] = useState({ key: '', step: 0 })
  const [large, setLarge] = useState(false)

  // A phone set to much larger text: Explore goes to More, so the row stays one line.
  useLayoutEffect(() => {
    const root = document.documentElement
    const read = () => setLarge(root.hasAttribute('data-large-text'))
    const watch = new MutationObserver(read)
    watch.observe(root, { attributes: true, attributeFilter: ['data-large-text'] })
    read()
    return () => watch.disconnect()
  }, [])

  useLayoutEffect(() => {
    const bar = barRef.current
    const observer = new ResizeObserver(() => setWidth(bar.clientWidth))
    observer.observe(bar)
    // The row is measured again once the real letters are in: they are narrower.
    const again = () => setFit({ key: '', step: 0 })
    document.fonts?.ready.then(again)
    document.fonts?.addEventListener?.('loadingdone', again)
    return () => { observer.disconnect(); document.fonts?.removeEventListener?.('loadingdone', again) }
  }, [])

  const key = `${width}|${measureKey}`
  const step = Math.max(min, fit.key === key ? fit.step : 0)
  useLayoutEffect(() => {
    if (phone) return
    const bar = barRef.current
    const full = bar.scrollWidth > bar.clientWidth
    // Measuring needs a render of the row first, then one step at a time.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (fit.key !== key) setFit({ key, step: 0 })
    else if (full && step < STEPS.length) setFit({ key, step: step + 1 })
  }, [key, fit, phone, step])

  // A phone has a set row: the rest is in More, and the bottom buttons hold the main actions.
  const gone = new Set(phone ? ['back', 'system', 'vision', 'add-icon', ...(large ? ['explore'] : [])] : STEPS.slice(0, step))
  const show = (id) => (gone.has(id) ? null : parts[id]?.(gone.has(`${id}-icon`)))
  const folded = () => ['back', 'system', 'vision', 'add', 'explore'].filter((id) => gone.has(id) && menuFor[id]).map((id) => menuFor[id])

  return (
    <div className={gone.has('preview-icon') ? 'pal-bar is-words' : 'pal-bar'} role="toolbar" aria-label="Palette tools" ref={barRef}>
      {show('back')}{show('seed')}{show('system')}{show('add')}
      <span className="pal-bar-pair">{parts.undo()}{parts.redo()}</span>
      {!phone && parts.roll()}
      <span className="pal-bar-gap" />
      {show('explore')}{show('vision')}
      <button type="button" className={moreOpen ? 'pal-b pal-b--icon pal-b--more is-on' : 'pal-b pal-b--icon pal-b--more'} aria-label="More tools" title="More tools" aria-haspopup="menu" aria-expanded={moreOpen}
        onClick={(e) => onMore(e.currentTarget, folded())}>
        <BoardIcon name="dots-three-wide" size={22} />
      </button>
      {!phone && parts.preview()}{!phone && parts.save()}
    </div>
  )
}
