import { useEffect, useRef, useState } from 'react'
import { Icon, Spinner } from './icons'

const FAILED = { copy: 'Couldn’t copy. Try again.', download: 'Couldn’t make the file. Try again.' }

// What each row is doing: 'working', 'done' (two seconds) or 'bad'.
export function useRowRunner({ triggerRef, onClose }) {
  const [state, setState] = useState({})
  const timers = useRef({})
  useEffect(() => {
    const held = timers.current
    return () => Object.values(held).forEach(clearTimeout)
  }, [])
  const set = (id, value) => setState((all) => ({ ...all, [id]: value }))
  const settle = (row, result) => {
    if (result === 'opened') { onClose(); return }
    if (result === false) { set(row.id, 'bad'); return }
    set(row.id, result === true && row.done ? 'done' : undefined)
    clearTimeout(timers.current[row.id])
    timers.current[row.id] = setTimeout(() => set(row.id, undefined), 2000)
  }
  const press = (row) => {
    if (state[row.id] === 'working') return
    // A row that opens something hands focus to the button first, so that thing returns it there.
    const held = document.activeElement
    triggerRef?.current?.focus?.({ preventScroll: true })
    let result
    try { result = row.run(row.choice) } catch { result = false }
    if (result !== 'opened') held?.focus?.({ preventScroll: true })
    if (typeof result?.then !== 'function') { settle(row, result); return }
    if (row.kind === 'download') set(row.id, 'working')
    result.then((value) => settle(row, value), () => settle(row, false))
  }
  return { state, press }
}

const words = (row, state) => (state === 'working' ? 'Making your file…'
  : state === 'done' ? row.done
    : state === 'bad' ? FAILED[row.kind]
      : row.label)

function Row({ row, run, signedOut, onShow }) {
  const state = run.state[row.id]
  const choices = row.choices || []
  const picked = choices.find((c) => c.id === row.choice)
  return (
    <>
      <div className="sav-rowwrap">
        <button
          type="button"
          className={`sav-mi${state === 'done' ? ' is-done' : ''}${state === 'bad' ? ' is-bad' : ''}`}
          onClick={() => run.press(row)}
          aria-busy={state === 'working' || undefined}
        >
          {state === 'working' ? <Spinner /> : <Icon name={state === 'done' ? 'tick' : row.icon} />}
          <span className="sav-label" aria-live="polite">{words(row, state)}</span>
          {row.pro ? <small className="sav-pro"><Icon name="lock" />Pro</small>
            : picked?.detail ? <small>{picked.detail}</small>
              : row.account && signedOut ? <small>Free account</small> : null}
        </button>
        {row.show && <button type="button" className="sav-show" aria-label={`Show ${row.show.title}`} onClick={() => onShow(row)}>Show</button>}
      </div>
      {choices.length > 0 && (
        <div className="sav-sizes" role="radiogroup" aria-label={`${row.label}: shape`}>
          {choices.map((c) => (
            <label key={c.id}>
              <input type="radio" name={`sav-choice-${row.id}`} checked={c.id === row.choice} onChange={() => row.onChoice?.(c.id)} />
              {c.label}
            </label>
          ))}
        </div>
      )}
    </>
  )
}

// Copy rows, then download rows, with a line between the groups.
export default function RowList({ rows, run, signedOut, onShow }) {
  return rows.map((row, i) => (
    <div key={row.id}>
      {i > 0 && rows[i - 1].kind !== row.kind && row.kind === 'copy' && <hr className="sav-line" />}
      <Row row={row} run={run} signedOut={signedOut} onShow={onShow} />
    </div>
  ))
}

const HEX = /#[0-9a-f]{3,8}\b/i

export function CodeStep({ row, run }) {
  const state = run.state[row.id]
  return (
    <>
      <pre className="sav-code" tabIndex={0}>
        {row.show.code.split('\n').map((line, i, all) => {
          const hex = line.match(HEX)?.[0]
          const indent = line.length - line.trimStart().length
          return (
            <span key={i}>
              {line.slice(0, indent)}
              {hex && <i style={{ background: hex }} aria-hidden="true" />}
              {line.slice(indent)}
              {i < all.length - 1 ? '\n' : ''}
            </span>
          )
        })}
      </pre>
      <div className="sav-go">
        <button type="button" className="sav-btn is-fill" data-sav-focus onClick={() => run.press(row)}>
          {state === 'done' && <Icon name="tick" />} {state === 'done' || state === 'bad' ? words(row, state) : `Copy ${row.show.title}`}
        </button>
      </div>
    </>
  )
}
