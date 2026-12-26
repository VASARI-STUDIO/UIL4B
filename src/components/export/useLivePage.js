import { useCallback, useEffect, useMemo, useState } from 'react'
import { loadAuthSdk } from '../../utils/firebaseAccess'
import { askAgain, brandHash, cachedPreview, editedBrand, fetchPagePreview, ownedPreviewKey } from './exportPreviewClient'

// One page of a theme drawn with the person's brand, from the server (exportPreviewClient). Resolves to
//   { status: 'idle' }                nothing asked (not enabled, or no page)
//   { status: 'loading' }             asked, no answer yet
//   { status: 'ok', html }            the page, for a sandboxed frame
//   { status: 'upgrade' | 'unavailable' }   the stock picture stays
// An 'unavailable' answer carries `retry`, which asks once more.
// While `offline`, a page already drawn stays and nothing is asked for; the ask goes out when the connection is back.
// A page already answered is read from the client's memory at once. `brand` should be memoised by the caller: the key carries
// its hash, so a new object with the same content does not ask again. The answer held here is keyed by the account and plan the
// cache belongs to as well (the caller syncs that before rendering this), so after a sign-out, another account or a change of plan
// the old answer no longer matches, is not returned, and the page is asked for again.
export default function useLivePage({ enabled, theme, page, brand, size, kitEdits, offline = false }) {
  const key = enabled && page ? ownedPreviewKey(theme, size ? `${page}@${size}` : page, brandHash(editedBrand(brand, kitEdits))) : ''
  const [answer, setAnswer] = useState({ key: '', status: 'idle' })
  const hit = key ? cachedPreview(theme, page, brand, size, kitEdits) : null
  const [attempt, setAttempt] = useState(0)
  const retry = useCallback(() => { askAgain(); setAnswer({ key: '', status: 'idle' }); setAttempt((n) => n + 1) }, [])
  const failed = useMemo(() => ({ ...answer, retry }), [answer, retry])

  useEffect(() => {
    if (!key || hit || offline) return undefined
    let live = true
    // A new kit, shape or brand leaves this one behind: abort it (the client keeps a request other callers still wait on).
    const controller = new AbortController()
    fetchPagePreview({ theme, page, brand, size, kitEdits }, { loadAuth: loadAuthSdk, signal: controller.signal }).then((a) => { if (live) setAnswer({ key, ...a }) })
    return () => { live = false; controller.abort() }
  }, [key, hit, offline, theme, page, brand, size, kitEdits, attempt])

  if (!key) return { status: 'idle' }
  if (hit) return hit
  if (answer.key !== key) return { status: offline ? 'unavailable' : 'loading' }
  return answer.status === 'unavailable' ? failed : answer
}
