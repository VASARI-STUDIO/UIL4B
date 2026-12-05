// One Pro/Free choice shared by the homepage's book (in the exports card) and contact sheet (in the showcase),
// so both switches move together. It is not saved: a reload starts on Pro.
import { useSyncExternalStore } from 'react'

let plan = 'pro'
const listeners = new Set()

const subscribe = (fn) => {
  listeners.add(fn)
  return () => listeners.delete(fn)
}

export function setKitPlan(next) {
  if (next === plan) return
  plan = next
  listeners.forEach((fn) => fn())
}

/** [plan, setPlan]: plan is 'pro' or 'free'. */
export function useKitPlan() {
  const now = useSyncExternalStore(subscribe, () => plan, () => 'pro')
  return [now, setKitPlan]
}
