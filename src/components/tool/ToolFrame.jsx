// The one-screen tool frame: a tool bar on the page colour, the output running to the
// edges it touches, and the controls beside it (a 320px column) or under it (a strip).
// Nothing here scrolls the page. On a phone, editing swaps the actions and the app's
// tab bar for a panel, so the output stays in view above it.
//
//   <ToolFrame title titleId back bar={…} panelOpen={bool}>
//     <FrameWork>output<FrameSide label>…</FrameSide></FrameWork>
//     <FrameStrip>…</FrameStrip>            computer and tablet
//     <FramePanel title onClose>…</FramePanel>   phone
//   </ToolFrame>
import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Menu from '../menu/Menu'
import { menuOpenKey } from '../menu/menuModel'
import { useCloseOnBack } from '../../hooks/useCloseOnBack'
import { requestFeedbackDialog } from '../../utils/errorReport'
import { ToolBack } from './ToolLayout'
import ToolIcon from './ToolIcon'
import '../../styles/pages/tool-frame.css'

const cx = (...a) => a.filter(Boolean).join(' ')
const KEYBOARD_MIN_PX = 120

// The on-screen keyboard's height goes on the frame as --tf-kb, so the panel rides above it.
function useKeyboardInset(ref) {
  useEffect(() => {
    const vv = window.visualViewport
    const el = ref.current
    if (!vv || !el) return undefined
    const run = () => {
      const gap = vv.scale > 1.05 ? 0 : Math.round(window.innerHeight - vv.height)
      const up = gap > KEYBOARD_MIN_PX
      el.toggleAttribute('data-keyboard', up)
      if (up) el.style.setProperty('--tf-kb', `${gap}px`)
      else el.style.removeProperty('--tf-kb')
    }
    vv.addEventListener('resize', run)
    return () => vv.removeEventListener('resize', run)
  }, [ref])
}

export default function ToolFrame({ title, titleId, back, bar, panelOpen = false, className, children, ...rest }) {
  const ref = useRef(null)
  useKeyboardInset(ref)
  return (
    <div ref={ref} className={cx('tl tf', className)} data-panel={panelOpen ? '' : undefined} {...rest}>
      <h1 id={titleId} className="sr-only">{title}</h1>
      <div className="tf-bar" role="group" aria-label={`${title} actions`}>
        <ToolBack {...(back || {})} />
        {bar}
      </div>
      {children}
    </div>
  )
}

// kind: 'plain' (default), 'out' (the second action, the only one with the chroma ring),
// 'fill' (the one main action). An icon with no children is a square and needs aria-label.
export function FrameButton({ kind = 'plain', icon, iconSize = 18, className, children, ref, ...rest }) {
  return (
    <button ref={ref} type="button" className={cx('tf-b', `tf-b--${kind}`, kind === 'out' && 'ui-pill-out', !children && 'tf-b--icon', className)} {...rest}>
      {icon && <ToolIcon name={icon} size={iconSize} />}
      {children}
    </button>
  )
}

export const FrameSpace = () => <span className="tf-space" aria-hidden="true" />

// A "..." button and its menu. `items` are the shared Menu's rows.
// `feedback` ends the menu with "Send feedback"; an array puts those help rows in its group first.
export function FrameMenu({ label = 'More', name, items, feedback = false, className, width = 240 }) {
  const [open, setOpen] = useState(null) // null, or how it opened
  const [anchor, setAnchor] = useState(null)
  const navigate = useNavigate()
  const close = useCallback(() => setOpen(null), [])
  // The phone's Back closes the menu with focus still in the sheet, so once that has gone
  // focus goes back to the button.
  useEffect(() => {
    if (!open) return undefined
    return () => { window.setTimeout(() => { if (document.activeElement === document.body) anchor?.focus({ preventScroll: true }) }, 200) }
  }, [open, anchor])
  const rows = feedback
    ? [...items, 'sep', ...(Array.isArray(feedback) ? feedback : []), { id: 'feedback', label: 'Send feedback', onSelect: () => { if (requestFeedbackDialog()) navigate('/feedback') } }]
    : items
  return (
    <>
      <FrameButton
        ref={setAnchor}
        icon="dots-three"
        iconSize={20}
        className={cx('tf-more', className)}
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={!!open}
        onClick={(e) => setOpen(open ? null : { keyboard: e.detail === 0, at: 'first' })}
        onKeyDown={(e) => { const at = menuOpenKey(e); if (at && !open) { e.preventDefault(); setOpen({ keyboard: true, at }) } }}
      />
      <Menu open={!!open} onClose={close} anchor={anchor} label={name || label} items={rows} viaKeyboard={!!open?.keyboard} startAt={open?.at} width={width} />
    </>
  )
}

export const FrameWork = ({ className, children, ...rest }) => <div className={cx('tf-work', className)} {...rest}>{children}</div>
export const FrameSide = ({ label, className, children }) => <aside className={cx('tf-side', className)} aria-label={label}>{children}</aside>
export const FrameStrip = ({ label, className, children }) => <div className={cx('tf-strip', className)} role="group" aria-label={label}>{children}</div>

// The phone's panel. Escape, Back and Done close it, and focus returns to `returnTo`,
// the id of the control that opened it.
export function FramePanel({ title, note, tools, onClose, returnTo, scroll = false, className, children }) {
  const done = useRef(null)
  const close = useRef(onClose)
  useEffect(() => { close.current = onClose })
  const shut = useCallback(() => close.current(), [])
  useEffect(() => {
    // Floating overlays own Escape before the inline panel beneath them.
    const onKey = (e) => {
      if (e.key !== 'Escape' || e.defaultPrevented || document.querySelector('[role="dialog"], [role="menu"], [data-pop-open]')) return
      e.preventDefault()
      shut()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [shut])
  useCloseOnBack(true, shut)
  useEffect(() => {
    done.current?.focus({ preventScroll: true })
    return () => { requestAnimationFrame(() => document.getElementById(returnTo)?.focus({ preventScroll: true })) }
  }, [returnTo])
  return (
    <section className={cx('tf-panel', scroll && 'tf-panel--scroll', className)} aria-label={typeof title === 'string' ? title : undefined}>
      <div className="tf-panel-h">
        <p className="tf-panel-t"><b>{title}</b>{note && <small>{note}</small>}</p>
        {tools}
        <FrameButton ref={done} kind="out" className="tf-done" onClick={shut}>Done</FrameButton>
      </div>
      {children}
    </section>
  )
}
