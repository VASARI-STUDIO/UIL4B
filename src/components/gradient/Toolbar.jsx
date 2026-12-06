import { useCallback, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { requestFeedbackDialog } from '../../utils/errorReport'
import { Icon } from './Icons.jsx'
import { Popover } from './Popover.jsx'
import { RandomMenu } from './RandomMenu.jsx'

// One row, never wrapping: title, Random with its settings caret, Undo and Redo
// (from 1100px down they sit in the More menu), and Export on the right. Export
// reuses the app's outlined pill, which draws the colour-band ring on hover.
// On a phone (`narrow`) it is a back arrow and the use's name, Random with no caret
// (its settings open from the sheet's Colours tab) and no Export (the sheet has it).

// `save` is the Save or share trigger (and its menu), placed before Export.
export function Toolbar({ canUndo, canRedo, onUndo, onRedo, onRandom, onExport, random, save, narrow = false, title = 'Gradient', onBack, backRef }) {
  const [open, setOpen] = useState(null)
  const navigate = useNavigate()
  const caretRef = useRef(null)
  const moreRef = useRef(null)
  const close = useCallback(() => setOpen(null), [])
  const toggle = (name) => setOpen((cur) => (cur === name ? null : name))

  return <div className="gu-tl-toolbar">
    {narrow && <button ref={backRef} type="button" className="gu-tl-btn gu-tl-btn--square gu-tl-btn--back gu-tl-back" aria-label="Back to the uses" title="Back to the uses" onClick={onBack}><Icon name="back" /></button>}
    <h1 className="gu-tl-title">{narrow ? title : 'Gradient'}</h1>
    {narrow
      ? <button type="button" className="gu-tl-btn gu-tl-random" aria-label="Random" onClick={onRandom}><Icon name="shuffle" /><span className="gu-tl-word" aria-hidden="true">Random</span></button>
      : <div className="gu-tl-grp">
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
      </div>}
    <button type="button" className="gu-tl-btn gu-tl-btn--square gu-tl-wide" aria-label="Undo" title="Undo" disabled={!canUndo} onClick={onUndo}><Icon name="undo" /></button>
    <button type="button" className="gu-tl-btn gu-tl-btn--square gu-tl-wide" aria-label="Redo" title="Redo" disabled={!canRedo} onClick={onRedo}><Icon name="redo" /></button>
    <button
      ref={moreRef}
      type="button"
      className="gu-tl-btn gu-tl-btn--square"
      aria-haspopup="dialog"
      aria-expanded={open === 'more'}
      aria-label="More"
      title="More"
      onClick={() => toggle('more')}
    ><Icon name="more" /></button>
    <div className="gu-tl-end">
      {save}
      {!narrow && <button type="button" className="ui-pill ui-pill-out gu-tl-export" onClick={onExport}>Export</button>}
    </div>
    {open === 'random' && !narrow && <RandomMenu anchorRef={caretRef} onClose={close} {...random} onRoll={() => { close(); onRandom() }} />}
    {open === 'more' && <Popover anchorRef={moreRef} label="More" className="gu-menu--list" onClose={close}>
      <button type="button" className="gu-mrow gu-mrow-narrow" disabled={!canUndo} onClick={() => { close(); onUndo() }}><Icon name="undo" />Undo</button>
      <button type="button" className="gu-mrow gu-mrow-narrow" disabled={!canRedo} onClick={() => { close(); onRedo() }}><Icon name="redo" />Redo</button>
      <span className="gu-mdiv gu-mrow-narrow" aria-hidden="true" />
      {/* Every tool's More menu ends with Send feedback; the app's dialog fills in the page and tool. */}
      <button type="button" className="gu-mrow" data-tl-menu-item="feedback" onClick={() => { close(); moreRef.current?.focus(); if (requestFeedbackDialog()) navigate('/feedback') }}><Icon name="feedback" />Send feedback</button>
    </Popover>}
  </div>
}
