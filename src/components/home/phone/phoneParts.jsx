import { useCallback, useEffect, useRef, useState } from 'react'

// Small pieces the phone homepage's sections share.

const OPEN = 'M208 80H96V56a32 32 0 0 1 32-32c15.37 0 29.2 11 32.16 25.59a8 8 0 0 0 15.68-3.18C171.32 24.15 151.2 8 128 8a48.05 48.05 0 0 0-48 48v24H48a16 16 0 0 0-16 16v112a16 16 0 0 0 16 16h160a16 16 0 0 0 16-16V96a16 16 0 0 0-16-16m0 128H48V96h160z'
const SHUT = 'M208 80h-32V56a48 48 0 0 0-96 0v24H48a16 16 0 0 0-16 16v112a16 16 0 0 0 16 16h160a16 16 0 0 0 16-16V96a16 16 0 0 0-16-16M96 56a32 32 0 0 1 64 0v24H96Z'

export const LockIcon = ({ on }) => (
  <svg width="18" height="18" viewBox="0 0 256 256" fill="currentColor" aria-hidden="true"><path d={on ? SHUT : OPEN} /></svg>
)

/** The sign at the end of a row that opens: a plus, or a minus while it is open. */
export const RowSign = ({ open }) => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true">
    <path d={open ? 'M5 12h14' : 'M12 5v14M5 12h14'} />
  </svg>
)

/** Copies text. `state` is '' at rest, then the key copied under, or 'failed', for two seconds. */
export function useCopy() {
  const [state, setState] = useState('')
  const timer = useRef(0)
  useEffect(() => () => clearTimeout(timer.current), [])
  const copy = useCallback((text, key = 'copied') => {
    const say = (next) => {
      setState(next)
      clearTimeout(timer.current)
      timer.current = setTimeout(() => setState(''), 2000)
    }
    if (!navigator.clipboard?.writeText) { say('failed'); return }
    navigator.clipboard.writeText(text).then(() => say(key), () => say('failed'))
  }, [])
  return [state, copy]
}

/** A row of choices, one picked. */
export function Choices({ label, items, value, onPick }) {
  return (
    <div className="pho-seg" role="group" aria-label={label}>
      {items.map((text, i) => (
        <button key={text} type="button" aria-pressed={value === i} onClick={() => onPick(i)}>{text}</button>
      ))}
    </div>
  )
}
