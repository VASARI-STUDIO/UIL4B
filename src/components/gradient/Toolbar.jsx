import { useCallback, useRef, useState } from 'react'
import { Icon } from './Icons.jsx'
import { Popover } from './Popover.jsx'
import { RandomMenu } from './RandomMenu.jsx'

// One row, never wrapping: title, Random with its settings caret, Undo and Redo
// (from 1100px down they sit in the More menu), and Export on the right. Export
// reuses the app's outlined pill, which draws the colour-band ring on hover.

// `save` is the Save or share trigger (and its menu), placed before Export.
export function Toolbar({ canUndo, canRedo, onUndo, onRedo, onRandom, onExport, random, save }) {
  const [open, setOpen] = useState(null)
  const caretRef = useRef(null)
  const moreRef = useRef(null)
  const close = useCallback(() => setOpen(null), [])
  const toggle = (name) => setOpen((cur) => (cur === name ? null : name))

  return <div className="gu-tl-toolbar">
    <h1 className="gu-tl-title">Gradient</h1>
    <div className="gu-tl-grp">
      <button type="button" className="gu-tl-btn gu-tl-btn--split" onClick={onRandom}><Icon name="shuffle" />Random</button>
      <button
        ref={caretRef}
        type="button"
        className="gu-tl-btn gu-tl-btn--caret"
        aria-haspopup="dialog"
        aria-expanded={open === 'random'}
        aria-label="Random settings"
        title="Random settings"
        onClick={() => toggle('random')}
      ><Icon name="caret" /></button>
    </div>
    <button type="button" className="gu-tl-btn gu-tl-btn--square gu-tl-wide" aria-label="Undo" title="Undo" disabled={!canUndo} onClick={onUndo}><Icon name="undo" /></button>
    <button type="button" className="gu-tl-btn gu-tl-btn--square gu-tl-wide" aria-label="Redo" title="Redo" disabled={!canRedo} onClick={onRedo}><Icon name="redo" /></button>
    <button
      ref={moreRef}
      type="button"
      className="gu-tl-btn gu-tl-btn--square gu-tl-narrow"
      aria-haspopup="dialog"
      aria-expanded={open === 'more'}
      aria-label="More"
      title="More"
      onClick={() => toggle('more')}
    ><Icon name="more" /></button>
    <div className="gu-tl-end">
      {save}
      <button type="button" className="ui-pill ui-pill-out gu-tl-export" onClick={onExport}>Export</button>
    </div>
    {open === 'random' && <RandomMenu anchorRef={caretRef} onClose={close} {...random} onRoll={() => { close(); onRandom() }} />}
    {open === 'more' && <Popover anchorRef={moreRef} label="More" className="gu-menu--list" onClose={close}>
      <button type="button" className="gu-mrow" disabled={!canUndo} onClick={() => { close(); onUndo() }}><Icon name="undo" />Undo</button>
      <button type="button" className="gu-mrow" disabled={!canRedo} onClick={() => { close(); onRedo() }}><Icon name="redo" />Redo</button>
    </Popover>}
  </div>
}
