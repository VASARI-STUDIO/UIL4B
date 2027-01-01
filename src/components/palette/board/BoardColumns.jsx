import { useLayoutEffect, useRef, useState } from 'react'
import { ToolIcon } from '../../tool/ToolLayout'
import { contrastRatio, textColorForBg } from '../../../utils/colors'
import { shownRatio } from '../../../utils/shownRatio'
import { tintRampForHex } from '../../../utils/tintRamp'
import { isOnLink } from '../../../utils/elementSignature'
import { boardSliding } from './boardMotion'
import { ownStep } from './ownStep'

const vars = (map) => (el) => { if (el) Object.entries(map).forEach(([k, v]) => el.style.setProperty(k, v)) }

export default function BoardColumns({
  colors, names, roles, sims, locked, picked, menuAt, columnRefs, animIdx, outIdx,
  held, rows, onPick, onEdit, onTints, onLock, onMove, onRemove, onCopy, onMenu, onGapMenu, onInsert, onDragMove, onSay,
}) {
  const from = useRef(null)
  const [over, setOver] = useState(null)
  const [copied, setCopied] = useState(null)
  const timer = useRef(null)
  const count = colors.length
  const density = count >= 9 ? ' n10' : count >= 6 ? ' n8' : ''

  // Names keep one line unless one in this palette needs two; then all keep two.
  const board = useRef(null)
  useLayoutEffect(() => {
    const el = board.current
    const measure = () => {
      const two = [...el.querySelectorAll('.pal-nm')].some((n) => n.scrollHeight > parseFloat(getComputedStyle(n).lineHeight) * 1.5)
      el.toggleAttribute('data-two', two)
      // Rows: letters are not the same width everywhere (a font that is late or blocked is wider). When one
      // name in the list runs out of room, every row gives its name a line to itself; when one has no room
      // for the edit icon, none shows it.
      el.removeAttribute('data-stack')
      el.removeAttribute('data-noicon')
      el.removeAttribute('data-snug')
      el.removeAttribute('data-fine')
      if (!rows || document.documentElement.hasAttribute('data-large-text')) return
      const list = [...el.querySelectorAll('.pal-nm')]
      if (list.some((n) => n.firstChild.scrollWidth > n.firstChild.clientWidth)) el.setAttribute('data-stack', '')
      const wrapped = (n) => { const s = n.querySelector('svg'); return s && s.getBoundingClientRect().width > 0 && s.getBoundingClientRect().top >= n.getBoundingClientRect().bottom - 1 }
      if (list.some(wrapped)) el.setAttribute('data-noicon', '')
      // The figures in the narrowest rows: a little closer together before any of them is cut.
      const cut = () => [...el.querySelectorAll('.pal-ct')].some((n) => {
        const last = [...n.children].filter((x) => x.getBoundingClientRect().width).pop()
        return n.scrollWidth > n.clientWidth || last?.getBoundingClientRect().right > n.getBoundingClientRect().right + .25
      })
      if (cut()) el.setAttribute('data-snug', '')
      if (cut()) el.setAttribute('data-fine', '')
    }
    // How wide each name is drawn. It changes when the letters do, and then nothing else says so: the board keeps
    // its size and the page draws nothing again.
    const spans = [...el.querySelectorAll('.pal-nm span')]
    const widths = () => spans.map((n) => n.getBoundingClientRect().width).join()
    let at = ''
    const fit = () => { measure(); at = widths() }
    fit()
    document.fonts?.ready.then(fit)
    if (!window.ResizeObserver) return undefined
    const seen = new ResizeObserver(fit)
    seen.observe(el)
    let frame = 0
    // In the next frame: fitting the names resizes them, and an observer may not do that to what it watches.
    const letters = new ResizeObserver(() => {
      if (widths() === at) return
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(fit)
    })
    spans.forEach((n) => letters.observe(n))
    return () => { seen.disconnect(); letters.disconnect(); cancelAnimationFrame(frame) }
  })

  // The code says "Copied" itself, so there is no success message; a refused
  // copy shows the page's failure message and the code stays.
  const copy = async (i, hex) => {
    if (await onCopy(hex, { quiet: true }) === false) return
    onSay(`Copied ${hex}`)
    setCopied(i)
    clearTimeout(timer.current)
    timer.current = setTimeout(() => setCopied(null), 1600)
  }

  const onKey = (e, i) => {
    if (e.key === 'ContextMenu' || (e.key === 'F10' && e.shiftKey)) {
      e.preventDefault()
      const more = columnRefs.current[i]?.querySelector('[data-pal=more]')
      const r = more.getBoundingClientRect()
      onMenu(i, { x: r.left, y: r.bottom + 6, triggerTop: r.top, keyboard: true, anchor: more })
      return
    }
    const d = e.key === (rows ? 'ArrowUp' : 'ArrowLeft') ? -1 : e.key === (rows ? 'ArrowDown' : 'ArrowRight') ? 1 : 0
    const to = i + d
    if (!d || to < 0 || to >= count || !e.target.matches('[data-pal=hit]')) return
    e.preventDefault()
    if (e.shiftKey) {
      onMove(i, d < 0 ? 'left' : 'right')
      onSay(`${names[i]} moved to ${to + 1} of ${count}`)
    }
    columnRefs.current[to]?.querySelector('[data-pal=hit]')?.focus({ preventScroll: true })
  }

  return (
    <div ref={board} className={`pal-board${density}`} role="group" aria-labelledby="plb-page-title" data-pal-keep="">
      {colors.map((raw, i) => {
        const hex = raw.toUpperCase()
        const sim = sims?.[i]
        const ink = textColorForBg(raw)
        const topInk = textColorForBg(sim || raw)
        const ratio = shownRatio(contrastRatio(raw, ink), 1)
        const role = roles[i]
        const isLocked = locked.has(i)
        // A colour being tried from Pro shows on the board; its code comes with Pro.
        const kept = held?.has(i)
        const code = kept ? 'code comes with Pro' : hex
        const sel = picked === i
        const ramp = tintRampForHex(raw, 9)
        const own = ownStep(ramp, hex)
        const tool = (icon, label, props) => (
          <button type="button" className="pal-i" aria-label={label} title={label} {...props}><ToolIcon name={icon} size={18} /></button>
        )
        return (
          <div
            key={i}
            role="group"
            aria-label={kept ? role : `${role} ${raw}`}
            inert={kept || undefined}
            className={['pal-col', ink === '#FFFFFF' && 'lt', sel && 'sel', sim && 'sim', over === i && 'over', animIdx?.has(i) && 'in', outIdx === i && 'out'].filter(Boolean).join(' ')}
            ref={(el) => { columnRefs.current[i] = el; vars({ '--c': raw, '--pal-fg': ink, '--pal-fgt': topInk, '--pal-ct': sim || raw, '--pal-sim': sim || raw })(el) }}
            draggable
            onDragStart={(e) => {
              from.current = i
              e.dataTransfer.effectAllowed = 'move'
              try { e.dataTransfer.setData('text/plain', String(i)) } catch { /* older engines */ }
            }}
            onDragEnd={() => { from.current = null; setOver(null) }}
            onDragOver={(e) => {
              if (from.current == null) return
              e.preventDefault()
              e.dataTransfer.dropEffect = 'move'
              if (over !== i) setOver(i)
            }}
            onDrop={(e) => { e.preventDefault(); onDragMove(from.current, i); from.current = null; setOver(null) }}
            onKeyDown={(e) => onKey(e, i)}
            onContextMenu={(e) => {
              // Shift+right-click, links and selected text keep the browser's own menu.
              if (isOnLink(e.target) || e.shiftKey || String(window.getSelection?.() || '').trim()) return
              e.preventDefault()
              onMenu(i, { x: e.clientX, y: e.clientY, anchor: columnRefs.current[i]?.querySelector('[data-pal=more]') })
            }}
          >
            {i > 0 && (
              <button
                type="button"
                className="pal-gap"
                aria-label={`Insert a colour between position ${i} and ${i + 1}. Right-click, or open the menu key, to insert more than one`}
                title="Insert a colour here. Right-click for more"
                onClick={() => onInsert(i - 1)}
                onContextMenu={(e) => {
                  e.preventDefault()
                  e.stopPropagation()
                  const r = e.currentTarget.getBoundingClientRect()
                  const synthetic = (e.clientX === 0 && e.clientY === 0) || e.detail === 0
                  onGapMenu(i - 1, synthetic ? { x: r.left, y: r.bottom, triggerTop: r.top } : { x: e.clientX, y: e.clientY })
                }}
                onKeyDown={(e) => {
                  if (e.key !== 'ContextMenu' && !(e.key === 'F10' && e.shiftKey)) return
                  e.preventDefault()
                  e.stopPropagation()
                  const r = e.currentTarget.getBoundingClientRect()
                  onGapMenu(i - 1, { x: r.left, y: r.bottom, triggerTop: r.top })
                }}
              >
                <span><ToolIcon name="plus" size={16} /></span>
              </button>
            )}
            <button type="button" className="pal-hit" data-pal="hit" aria-pressed={sel} aria-label={`${sel ? 'Close' : 'Edit'} ${role}, ${names[i]}, ${code}`} onClick={() => onPick(i)} />
            <div className="pal-top">
              {tool('sliders-horizontal', `Edit ${role}`, { onClick: () => onEdit(i) })}
              {tool(isLocked ? 'lock-simple' : 'lock-simple-open', `${isLocked ? 'Unlock' : 'Lock'} ${role}`, { 'data-pal': 'lock', 'aria-pressed': isLocked, className: isLocked ? 'pal-i is-locked' : 'pal-i', onClick: () => onLock(i) })}
              <span className="pal-hov">
                {tool('arrow-left', `Move left: ${role}`, { tabIndex: -1, disabled: i === 0, onClick: () => onMove(i, 'left') })}
                {tool('arrow-right', `Move right: ${role}`, { tabIndex: -1, disabled: i === count - 1, onClick: () => onMove(i, 'right') })}
                {/* A pointer press waits for the columns to stop: until then this may be another colour's Remove going past. */}
                {tool('x', `Remove ${role}`, { tabIndex: -1, disabled: count <= 2, onClick: (e) => { if (!e.detail || !boardSliding()) onRemove(i, e) } })}
              </span>
              {tool('dots-three', `Options for ${role}, ${code}`, {
                'data-pal': 'more',
                className: 'pal-i pal-i--more',
                'aria-haspopup': 'menu',
                'aria-expanded': menuAt === i,
                onClick: (e) => {
                  const r = e.currentTarget.getBoundingClientRect()
                  onMenu(i, menuAt === i ? null : { x: r.left, y: r.bottom + 6, triggerTop: r.top, keyboard: e.detail === 0, anchor: e.currentTarget })
                },
              })}
            </div>
            <div className="pal-id">
              <div className="pal-role">{role}</div>
              {kept ? <span className="pal-hex" role="img" aria-label="Code comes with Pro">#······<ToolIcon name="lock-simple" size={16} /></span> : <button type="button" className="pal-hex" title="Copy hex" aria-label={`Copy ${hex}`} onClick={() => copy(i, hex)}>
                {copied === i ? <>Copied<ToolIcon name="check" size={16} /></> : <>{hex}<ToolIcon name="copy" size={16} /></>}
              </button>}
              <div className="pal-nm" data-long={names[i].length > 15 ? '' : undefined} title={names[i]}><span>{names[i]}</span>{rows && !sel && <ToolIcon name="sliders-horizontal" size={14} />}</div>
              <div className="pal-ct" data-role={rows ? role : undefined} role="img" aria-label={`${ratio}:1 contrast with ${ink === '#000000' ? 'dark' : 'light'} text`}>
                <span>{ink === '#000000' ? 'Black' : 'White'} <span className="pal-ct-w">text</span></span>
                <span>{ratio}:1</span>
              </div>
            </div>
            <button type="button" className="pal-ramp" data-pal="ramp" aria-label={`Tints of ${kept ? role : hex}, view all tints`} onClick={() => onTints(i)}>
              {ramp.map((t, k) => (
                <span key={k} className={k === own ? 'on' : undefined} ref={vars({ '--pal-s': t.hex, '--pal-sf': textColorForBg(t.hex) })} aria-hidden="true" />
              ))}
            </button>
          </div>
        )
      })}
    </div>
  )
}
