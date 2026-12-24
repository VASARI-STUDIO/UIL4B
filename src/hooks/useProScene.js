import { useCallback, useEffect, useState } from 'react'
import { useAuth } from '../contexts/AuthContext'
import { useSubscription } from '../contexts/SubscriptionContext'
import { loadAuthSdk } from '../utils/firebaseAccess'
import { framePreviewHtml } from '../utils/previewFrame'
import { cachedAsset, forgetAssetsExcept, loadProAsset, proAssetKey, setProAssetAuth } from '../utils/proAsset'

setProAssetAuth(loadAuthSdk)

/**
 * One Pro preview scene for the signed-in account.
 *
 * The server checks the plan again before it sends a scene, so nothing here is the lock. This
 * decides only what to ask for and what to say meanwhile. Unlike a prompt preview, a scene has no
 * public copy: a missing one is an error, never a fallback.
 *
 * @param {{id: string}|null} scene the open Pro scene, or null when the open scene is a free one
 * @returns {{state: 'none'|'wait'|'locked'|'loading'|'error'|'ready', html: string, retry: () => void}}
 *   'wait' is an account whose plan is not known yet: it is neither locked nor open.
 */
export default function useProScene(scene) {
  const { user } = useAuth()
  const { isPro, planKnown, planError } = useSubscription()
  const uid = user?.uid || null
  const id = scene?.id || null
  // A plan that could not be read settles on free. Someone who pays must not be shown an upgrade
  // button for that, so the server is asked and its answer decides.
  const allowed = Boolean(id && uid && planKnown === true && (isPro === true || planError === true))
  const [attempt, setAttempt] = useState(0)
  const [result, setResult] = useState(null) // { key, html } or { key, failed: 'error' | 'locked' }
  const key = `${proAssetKey(uid, 'scene', id)}#${attempt}`

  useEffect(() => { forgetAssetsExcept(uid) }, [uid])

  useEffect(() => {
    if (!allowed) return undefined
    let live = true
    const settle = (value) => { if (live) setResult({ key, ...value }) }
    loadProAsset('scene', id, uid, { again: attempt > 0 })
      .then((outcome) => {
        const url = outcome === 'ready' ? cachedAsset(proAssetKey(uid, 'scene', id)) : null
        if (!url) throw new Error(outcome)
        return fetch(url)
      })
      .then((res) => res.text())
      .then((text) => settle({ html: framePreviewHtml(text, new URL('/', window.location.href).href) }))
      .catch((err) => settle({ failed: err.message === 'denied' && !isPro ? 'locked' : 'error' }))
    return () => { live = false }
  }, [allowed, id, uid, key, attempt, isPro])

  const retry = useCallback(() => setAttempt((n) => n + 1), [])
  const mine = result?.key === key ? result : null
  let state = 'loading'
  if (!id) state = 'none'
  else if (planKnown !== true) state = 'wait'
  else if (!allowed) state = 'locked'
  else if (mine) state = mine.failed || 'ready'
  return { state, html: state === 'ready' ? mine.html : '', retry }
}
