import { useCallback, useId, useRef, useState } from 'react'
import { inspectorFor } from '../../utils/gradientUseModel.js'
import { Icon } from './Icons.jsx'
import { Foot, ShapeGroup, StartFrom, StopGroup } from './Panel.jsx'
import { PaletteStrip } from './PaletteStrip.jsx'
import { RandomMenu } from './RandomMenu.jsx'

// The phone's controls: a bottom sheet resting at a 120px peek (the handle and the tabs)
// and opening to min(48dvh, 400px). It draws the same sections as the side panel:
// Colours (palette, Random settings, the stop, Start from), Shape, and Export.

const TABS = [['colours', 'Colours'], ['shape', 'Shape'], ['export', 'Export']]
const DRAG_PX = 10

export function Sheet({ use, state, actions, tiles, hasPalette, guard, toast, onMore, writeCode, isPro, onTints, tintOpen, strip, paints, onPaint, random, onRandom, open, onOpenChange }) {
  const { caps } = inspectorFor(state, use)
  const count = state.type === 'mesh' ? state.points.length : state.stops.length
  const [tab, setTab] = useState('colours')
  const [menu, setMenu] = useState(false)
  const menuRef = useRef(null)
  const drag = useRef(null)
  const base = useId()
  const closeMenu = useCallback(() => setMenu(false), [])

  const pick = (id) => { setTab(id); onOpenChange(true) }
  const onTabKey = (e) => {
    const at = TABS.findIndex(([id]) => id === tab)
    const to = e.key === 'ArrowRight' ? at + 1 : e.key === 'ArrowLeft' ? at - 1 : e.key === 'Home' ? 0 : e.key === 'End' ? TABS.length - 1 : null
    if (to === null) return
    e.preventDefault()
    const next = TABS[(to + TABS.length) % TABS.length][0]
    setTab(next)
    document.getElementById(`${base}-tab-${next}`)?.focus()
  }

  // A tap on the handle opens or closes the sheet; a drag up opens it and a drag down closes it.
  const onGrabUp = (e) => {
    const d = drag.current
    if (!d) return
    d.moved = Math.abs(e.clientY - d.y) > DRAG_PX
    if (d.moved) onOpenChange(e.clientY < d.y)
  }

  return <>
  <aside className="gu-sheet" data-open={open ? '1' : '0'} aria-label="Controls">
    <button
      type="button"
      className="gu-grab"
      aria-label={open ? 'Collapse the controls' : 'Expand the controls'}
      aria-expanded={open}
      onPointerDown={(e) => {
        drag.current = { y: e.clientY, moved: false }
        try { e.currentTarget.setPointerCapture(e.pointerId) } catch { /* pointer already gone */ }
      }}
      onPointerUp={onGrabUp}
      onPointerCancel={() => { drag.current = null }}
      onClick={() => {
        if (drag.current?.moved) { drag.current = null; return }
        onOpenChange(!open)
      }}
    />
    <div className="gu-sheet-tabs" role="tablist" aria-label="Controls" onKeyDown={onTabKey}>
      {TABS.map(([id, text]) => <button
        key={id}
        id={`${base}-tab-${id}`}
        type="button"
        role="tab"
        aria-selected={tab === id}
        aria-controls={`${base}-panel`}
        tabIndex={tab === id ? 0 : -1}
        onClick={() => pick(id)}
      >{text}</button>)}
    </div>
    <div className="gu-sheet-body" id={`${base}-panel`} role="tabpanel" aria-labelledby={`${base}-tab-${tab}`} inert={!open}>
      {tab === 'colours' && <>
        <div className="gu-sheet-sec">
          <PaletteStrip paints={paints} strip={strip} onPaint={onPaint} />
          <button
            ref={menuRef}
            type="button"
            className="gu-tl-btn"
            aria-haspopup="dialog"
            aria-expanded={menu}
            onClick={() => setMenu((m) => !m)}
          ><Icon name="sliders" />Random settings</button>
        </div>
        <StopGroup state={state} use={use} actions={actions} nextCount={count} isPro={isPro} onTints={onTints} tintOpen={tintOpen} />
        <StartFrom tiles={tiles} state={state} hasPalette={hasPalette} actions={actions} />
      </>}
      {tab === 'shape' && <ShapeGroup state={state} caps={caps} actions={actions} isPro={isPro} />}
      {tab === 'export' && <Foot use={use} state={state} caps={caps} guard={guard} toast={toast} onMore={onMore} writeCode={writeCode} />}
    </div>
  </aside>
  {/* Outside the sheet: its transform would otherwise become the menu's frame of reference. */}
  {menu && <RandomMenu anchorRef={menuRef} onClose={closeMenu} {...random} onRoll={() => { closeMenu(); onRandom() }} />}
  </>
}
