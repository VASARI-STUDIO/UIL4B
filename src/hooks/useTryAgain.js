import { useCallback, useRef, useState } from 'react'

/** `ask()` runs `again` and resolves when the read it starts calls `settle(ok)`. */
export function useAsked(again) {
  const waiting = useRef([])
  const ask = useCallback(() => new Promise((resolve) => { waiting.current.push(resolve); again() }), [again])
  const settle = useCallback((ok) => { waiting.current.splice(0).forEach((resolve) => resolve(ok)) }, [])
  return [ask, settle]
}

/**
 * A Try again button's state: `busy` while it asks (long enough to be seen when
 * the answer is instant, as offline), and `tries`, which redraws the message so
 * a second failure is announced again.
 */
export default function useTryAgain(onRetry) {
  const running = useRef(false)
  const [busy, setBusy] = useState(false)
  const [tries, setTries] = useState(0)
  const run = async () => {
    if (running.current) return
    running.current = true
    setBusy(true)
    await Promise.all([onRetry(), new Promise((resolve) => setTimeout(resolve, 600))])
    running.current = false
    setBusy(false)
    setTries((n) => n + 1)
  }
  return { busy, tries, run }
}
