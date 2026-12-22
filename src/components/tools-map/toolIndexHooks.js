import { useEffect, useRef, useState } from 'react'
import { CREATE_TOOL_SEARCH } from '../../data/toolIndex'

// Small pieces the home tool index and the /tools map share (the row and frame are in toolIndexParts.jsx).

const INTENT_MS = 80

export const describeTool = (id) => CREATE_TOOL_SEARCH[id]?.description || ''

// True when the media query matches: the preview frame is for a wide screen with a fine pointer.
export function useMediaOn(query) {
  const [on, setOn] = useState(() => typeof window !== 'undefined' && !!window.matchMedia?.(query).matches)
  useEffect(() => {
    const mq = window.matchMedia?.(query)
    if (!mq) return undefined
    const sync = () => setOn(mq.matches)
    mq.addEventListener('change', sync)
    return () => mq.removeEventListener('change', sync)
  }, [query])
  return on
}

// The row that is hovered or focused, after a short intent delay so a pointer crossing the list
// doesn't flicker the plate. A pick belongs to the `key` it was made under: when the key changes (a
// new search), `shown` is empty until a row is picked again, so the caller falls back to its first.
export function useIntent(initialId, key = '') {
  const [picked, setPicked] = useState({ id: initialId, key })
  const timer = useRef(0)
  useEffect(() => () => clearTimeout(timer.current), [])
  const intent = (id) => {
    clearTimeout(timer.current)
    timer.current = setTimeout(() => setPicked({ id, key }), INTENT_MS)
  }
  return [picked.key === key ? picked.id : undefined, intent]
}
