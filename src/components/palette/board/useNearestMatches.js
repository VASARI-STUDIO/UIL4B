// Loads the five colour systems and matches one colour against them. Shared by
// the nearest-names panel and the dock. Nothing is requested while disabled.
import { useCallback, useDeferredValue, useEffect, useMemo, useState } from 'react'
import { NEAREST_SYSTEMS } from '../../../data/nearest/index.js'
import { loadSystem } from '../../../utils/nearestSystems'
import { matchSystem } from '../../../utils/nearestMatch'

export function useNearestMatches(hex, enabled) {
  // The colour the shown matches were computed for. It trails the live hex while a
  // drag is in flight, so a row's seam, name and difference always agree.
  const shown = useDeferredValue(String(hex || '').toUpperCase())
  const [state, setState] = useState({})
  const start = useCallback((id) => {
    loadSystem(id).then(
      (data) => setState((s) => ({ ...s, [id]: { status: 'ready', data } })),
      () => setState((s) => ({ ...s, [id]: { status: 'error' } })),
    )
  }, [])
  useEffect(() => {
    if (enabled) NEAREST_SYSTEMS.forEach((s) => start(s.id))
  }, [enabled, start])
  const retry = useCallback((ids) => {
    setState((s) => ({ ...s, ...Object.fromEntries(ids.map((id) => [id, { status: 'loading' }])) }))
    ids.forEach(start)
  }, [start])
  const matches = useMemo(() => {
    const out = {}
    NEAREST_SYSTEMS.forEach((s) => {
      const st = state[s.id]
      out[s.id] = st && st.status === 'ready' ? matchSystem(shown, st.data) : null
    })
    return out
  }, [state, shown])
  return { shown, state, matches, retry }
}
