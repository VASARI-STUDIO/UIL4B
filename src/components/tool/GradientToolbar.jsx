import { useEffect, useRef, useState, Fragment } from 'react'
import { useNavigate } from 'react-router-dom'
import { ToolBack, ToolButton } from './ToolLayout'
import ToolIcon from './ToolIcon'
import GradientMenuIcon from './GradientMenuIcons'
import { useCloseOnBack } from '../../hooks/useCloseOnBack'
import { requestFeedbackDialog } from '../../utils/errorReport'

// A small drop-down of actions or ticks, for More and Keep on Random.
export function GradientMenu({ label, tip, buttonClass, button, items, align = 'end', cancel = false }) {
  const [open, setOpen] = useState(false)
  const rootRef = useRef(null)
  const btnRef = useRef(null)
  useEffect(() => {
    if (!open) return undefined
    rootRef.current?.querySelector('[role^="menuitem"]')?.focus()
    const away = (e) => { if (!rootRef.current?.contains(e.target)) setOpen(false) }
    document.addEventListener('pointerdown', away, true)
    return () => document.removeEventListener('pointerdown', away, true)
  }, [open])
  const close = () => { setOpen(false); btnRef.current?.focus() }
  // On a phone the menu is a sheet, so Back closes it.
  useCloseOnBack(open && cancel, close)
  const onKeyDown = (e) => {
    if (!open) return
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); return }
    if (e.key === 'Tab') { setOpen(false); return }
    const all = [...rootRef.current.querySelectorAll('[role^="menuitem"]')]
    const at = all.indexOf(document.activeElement)
    const to = { ArrowDown: at + 1, ArrowUp: at - 1, Home: 0, End: all.length - 1 }[e.key]
    if (to == null) return
    e.preventDefault()
    all[(to + all.length) % all.length]?.focus()
  }
  const list = open && (
    <span className={`grd-menu-pop grd-menu-pop--${align}`} role="menu" aria-label={label}>
      {items.map((it) => (
        <Fragment key={it.label}>
          {it.line && <span className="grd-menu-line" role="separator" />}
          <button type="button" tabIndex={-1} className="grd-menu-item"
            role={it.checked == null ? 'menuitem' : 'menuitemcheckbox'} aria-checked={it.checked ?? undefined} aria-keyshortcuts={it.keys}
            onClick={() => { if (it.checked == null) close(); it.onSelect() }}>
            {it.glyph ? <GradientMenuIcon name={it.glyph} /> : it.icon && <ToolIcon name={it.icon} size={16} />}
            <span>{it.label}</span>
          </button>
        </Fragment>
      ))}
    </span>
  )
  return (
    <span className="grd-menu" ref={rootRef} onKeyDown={onKeyDown}>
      <button ref={btnRef} type="button" className={buttonClass} aria-label={label} title={tip || label}
        aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((o) => !o)}>{button}</button>
      {open && (cancel ? (
        <>
          <span className="grd-menu-over" aria-hidden="true" onClick={close} />
          <span className="grd-menu-sheet">
            {list}
            <button type="button" className="grd-menu-cancel" onClick={close}>Cancel</button>
          </span>
        </>
      ) : list)}
    </span>
  )
}

/** The toolbar from 768 up. Phones keep the shared one. */
export default function GradientToolbar({
  tablet, randomTitle, narrowed, onRandom, tuneOpen, tuneRef, onTune, presetsOpen, onPresets, onReverse,
  canBack, canForward, onBack, onForward, saveRef, saveOpen, onSave, onReset, handlesHidden, onToggleHandles,
  previewOpen, previewProps, onPreview, copied, copyLabel, onCopy, onCopyKey,
}) {
  const navigate = useNavigate()
  const more = [
    ...(tablet ? [{ label: 'Reverse', glyph: 'flip', onSelect: onReverse }] : []),
    { label: handlesHidden ? 'Show handles' : 'Hide handles', glyph: handlesHidden ? 'handles' : 'handlesoff', keys: 'H', onSelect: onToggleHandles },
    { label: 'Reset to the start', glyph: 'reset', onSelect: onReset },
    // No dialog mounted to answer means the feedback page takes over.
    { label: 'Send feedback', glyph: 'chat', line: true, onSelect: () => { if (requestFeedbackDialog()) navigate('/feedback') } },
  ]
  const dot = narrowed && <i className="grd-bar-dot" aria-hidden="true" />
  return (
    <div className="grd-bar" role="toolbar" aria-label="Gradient">
      <span className="grd-bar-back"><ToolBack text={tablet ? 'Gradient' : 'All tools'} label="All tools" /></span>
      <h1 id="grd-title" className={tablet ? 'sr-only' : 'grd-bar-name'}>Gradient</h1>
      <span className="grd-bar-duo">
        <ToolButton icon="shuffle" className="grd-random" onClick={onRandom} title={randomTitle}>Random</ToolButton>
        <button ref={tuneRef} type="button" className="tl-btn tl-btn--quiet grd-bar-tune" onClick={onTune}
          data-opens="random" aria-label={`Random settings${narrowed ? ', on' : ''}`} title="Random settings"
          aria-expanded={tuneOpen} aria-controls={tuneOpen ? 'grd-random-settings' : undefined}>
          <ToolIcon name={tablet ? 'caret-down' : 'sliders-horizontal'} size={15} className="tl-btn-ico" />
          {!tablet && <span className="grd-bar-long">Random settings</span>}
          {!tablet && <span className="grd-bar-short">Settings</span>}
          {dot}
        </button>
      </span>
      <ToolButton className="grd-bar-presets" data-opens="presets" aria-expanded={presetsOpen} onClick={onPresets}>Presets</ToolButton>
      {!tablet && <ToolButton onClick={onReverse} title="Flip the stops">Reverse</ToolButton>}
      <span className="grd-bar-history">
        <ToolButton variant="square" icon="arrow-u-up-left" className="grd-back" onClick={canBack ? onBack : undefined}
          aria-disabled={!canBack || undefined} aria-label="Undo" title={canBack ? 'Undo' : 'Nothing to go back to yet'} />
        <ToolButton variant="square" icon="arrow-u-up-right" className="grd-redo" onClick={canForward ? onForward : undefined}
          aria-disabled={!canForward || undefined} aria-label="Redo" title={canForward ? 'Redo' : 'Nothing to redo yet'} />
      </span>
      <span className="grd-bar-gap" />
      <ToolButton ref={saveRef} data-sav-opener="" className="grd-bar-save" aria-haspopup="dialog" aria-expanded={saveOpen} onClick={onSave}>Save<span className="grd-bar-rest"> or share</span></ToolButton>
      <GradientMenu label="More" buttonClass="tl-btn tl-btn--square grd-bar-more" button={<ToolIcon name="dots-three" size={18} />} items={more} />
      <button type="button" className="tl-btn grd-bar-preview ui-ring" {...previewProps} onClick={onPreview}
        aria-haspopup="dialog" aria-expanded={previewOpen}>Preview</button>
      <button type="button" className={`tl-btn tl-btn--accent grd-bar-copy${copied ? ' is-copied' : ''}`} onClick={onCopy} onKeyDown={onCopyKey}>
        {copied ? 'Copied' : `Copy ${copyLabel}`}
      </button>
    </div>
  )
}
