import { useCallback, useEffect, useMemo, useState } from 'react'
import { useAuth } from '../contexts/AuthContext'
import { loadCommunityQueue } from '../utils/loadCommunityQueue'
import { createApprovedLoader, filterApproved } from '../utils/approvedSubmissions'
import { useAsked } from './useTryAgain'

// The approved community submissions of one kind, for a gallery to merge into
// its rows. Only a signed-in member reads: firestore.rules does not yet let a
// visitor list the queue, so a signed-out read would only be refused. When the
// rules allow approved reads for visitors, drop the signed-out early return
// below. listApproved turns a refusal into an empty list; any other failure
// is an empty list marked failed, so the static library always renders.
//
// One read serves both galleries: it is kept per account for a few minutes, so
// opening the Palette Library after the Gradient Library does not read again,
// and a sign-in or account switch reads afresh.
const EMPTY = Object.freeze([])
const load = createApprovedLoader({
  list: () => loadCommunityQueue().then((api) => api.listApproved({ kinds: ['gradient', 'palette'], max: Infinity })),
})

/** The approved documents of `kind` ('gradient' | 'palette'), newest first, whether the read failed, and a way to read again. */
export default function useApprovedSubmissions(kind) {
  const { user, loading } = useAuth()
  const key = user?.uid || 'signed-out'
  const [state, setState] = useState({ key: null, docs: EMPTY, failed: false })
  const [attempt, setAttempt] = useState(0)
  const again = useCallback(() => setAttempt((n) => n + 1), [])
  const [retry, settle] = useAsked(again)

  useEffect(() => {
    if (loading) return undefined // wait for the sign-in state, so one read is not wasted
    if (key === 'signed-out') return undefined // visitors cannot read the queue yet (see above)
    let cancelled = false
    load(key).then((docs) => {
      if (cancelled) return
      setState({ key, docs, failed: !!docs.failed })
      settle(!docs.failed)
    })
    return () => { cancelled = true }
  }, [key, loading, attempt, settle])

  // Another account's list never shows through after a sign-out or switch.
  const docs = useMemo(
    () => (state.key === key ? filterApproved(state.docs, { kind }) : EMPTY),
    [key, state, kind],
  )
  return { docs, failed: state.key === key && state.failed, retry }
}
