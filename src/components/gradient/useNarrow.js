import { useSyncExternalStore } from 'react'

// True on a phone (under 768px). The page draws a different layout there (the list of
// uses, the editor and the bottom sheet), so it is state, not only CSS: each control
// exists once, never hidden twice.
export const PHONE_QUERY = '(max-width: 767px)'
const has = () => typeof matchMedia === 'function'

const subscribe = (onChange) => {
  if (!has()) return () => {}
  const mq = matchMedia(PHONE_QUERY)
  mq.addEventListener('change', onChange)
  return () => mq.removeEventListener('change', onChange)
}

export function useNarrow() {
  return useSyncExternalStore(subscribe, () => has() && matchMedia(PHONE_QUERY).matches, () => false)
}
