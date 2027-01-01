import { Suspense, useCallback, useEffect, useRef, useState } from 'react'
import { useSubscription } from '../../contexts/SubscriptionContext'
import { reportUpgradeGate } from '../../contexts/ProModalContext'
import { lazyRoute } from '../../utils/lazyRoute'
import { useCloseOnBack } from '../../hooks/useCloseOnBack'

// The same popup every Pro wall in the app raises, loaded the same lazy way.
const ProUpgradeModal = lazyRoute(() => import('../ProUpgradeModal'))

// Try, then CTA. A Free (or signed-out) viewer presses a Pro control and the effect is
// applied to the stage; this opens the app's Pro popup over it. When the popup closes
// (its close button, Esc, a press outside, Undo, or leaving for /plans) `restore` puts the
// stage back as it was. The popup renders here rather than through openProModal because
// openProModal has no way to say "I closed", and the restore depends on it.
//
//   const { isPro, tryPro, popup } = useProTry()
//   tryPro({ gate, title, subtitle, lock, reason, thumb, trying, measure }, restore)
//   ... render {popup} beside the stage (outside any filtered or transformed element).
export default function useProTry() {
  const { isPro } = useSubscription() || {}
  const [open, setOpen] = useState(null)
  const restoreRef = useRef(null)
  const frameRef = useRef(0)

  // Whatever is pending when the page goes is cancelled.
  useEffect(() => () => cancelAnimationFrame(frameRef.current), [])

  const close = useCallback(() => {
    const restore = restoreRef.current
    restoreRef.current = null
    setOpen(null)
    restore?.()
  }, [])
  useCloseOnBack(!!open, close)

  // The popup opens a frame later: a menu or sheet the press came from has closed and
  // handed focus back to its trigger by then, so the popup's focus is the one that stays.
  const tryPro = useCallback((spec, restore) => {
    restoreRef.current = restore
    cancelAnimationFrame(frameRef.current)
    frameRef.current = requestAnimationFrame(() => {
      reportUpgradeGate(spec.gate, { pressed: false })
      setOpen(spec)
    })
  }, [])

  const proof = open && open.trying && (
    <div className="stc-try">
      {open.thumb}
      <div className="stc-try-txt">
        <p className="stc-try-line">You are trying <span>{open.trying}.</span> Closing undoes it.</p>
        {open.measure && <p className="stc-try-m">{open.measure}</p>}
        <button type="button" className="stc-try-undo" onClick={close}>Undo</button>
      </div>
    </div>
  )
  const popup = open && (
    <Suspense fallback={null}>
      <ProUpgradeModal
        opts={{ gate: open.gate, title: open.title, subtitle: open.subtitle, lock: open.lock, reason: open.reason, visualRight: true, proof, ...open.modal }}
        onClose={close}
      />
    </Suspense>
  )
  return { isPro: !!isPro, tryPro, popup }
}
