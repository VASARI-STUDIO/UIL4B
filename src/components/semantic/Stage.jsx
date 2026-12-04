import { useCallback, useEffect, useId, useRef, useState } from 'react'
import useMediaQuery from '../../hooks/useMediaQuery'
import StageBar from './StageBar'
import StageFrame, { FIGURES, STATES_ALT } from './StageFrame'
import useProTry from './ProTry'
import { SeeAsLine, TRY_VISION, VisionDefs, seeAsTry, visionFilter } from './SeeAs'
import { bothTry } from './BothThemes'

const BOTH_MODES = [['light', 'Light'], ['dark', 'Dark']]

// The stage: a bar and one fixed-height frame showing a scene on the user's four
// roles, in light or dark (or both, one beside the other, with Both themes). Each frame
// carries `data-theme`, so its neutrals (`--card`, `--t0`, `--t1`, `--border`) are the
// theme's own and the ground the colours are measured against is read back from `--card`.
// See as and Both themes are Pro: a Free viewer presses one, the stage shows it, and the
// Pro popup opens; closing the popup puts the stage back (useProTry).
export default function Stage({ live, mode, onMode, phone }) {
  const [scene, setScene] = useState('orders')
  const [vision, setVision] = useState('typical')
  const [both, setBoth] = useState(false)
  // The view as it was before the first trial. While a trial is active (its popup is
  // pending or open) every further trial keeps this one snapshot, and closing puts the
  // stage back to it, so overlapping trials cannot leave an unpaid view behind.
  const snapRef = useRef(null)
  const [trialing, setTrialing] = useState(false)
  const wide = useMediaQuery('(min-width: 1280px)')
  const { isPro, tryPro, popup } = useProTry()
  const descId = useId()
  const alt = FIGURES[scene] || STATES_ALT

  // The views are Pro's: anyone else sees them only inside an active trial, and losing
  // Pro (sign-out, a lapsed plan) drops them at once.
  const entitled = isPro || trialing
  const shownVision = entitled ? vision : 'typical'
  const shownBoth = entitled && both
  const filter = visionFilter(shownVision)
  useEffect(() => {
    if (entitled) return
    setVision('typical')
    setBoth(false)
  }, [entitled])

  const rollBack = useCallback(() => {
    const snap = snapRef.current
    snapRef.current = null
    if (snap) { setVision(snap.vision); setBoth(snap.both) }
    setTrialing(false)
  }, [])
  const startTrial = () => {
    if (!snapRef.current) snapRef.current = { vision: shownVision, both: shownBoth }
    setTrialing(true)
  }

  // A Free press: apply it, then raise the popup; its close puts the stage back.
  const tryVision = (el) => {
    el?.focus?.()
    startTrial()
    setVision(TRY_VISION)
    tryPro(seeAsTry({ live, mode }), rollBack)
  }
  const tryBoth = (el) => {
    el?.focus?.()
    startTrial()
    setBoth(true)
    tryPro(bothTry({ live }), rollBack)
  }
  const pro = { isPro, wide, vision: shownVision, onVision: setVision, tryVision, both: shownBoth, onBoth: () => setBoth((b) => !b), tryBoth }

  return (
    <div className="stc-stagewrap">
      <VisionDefs />
      <StageBar scene={scene} onScene={setScene} mode={mode} onMode={onMode} phone={phone} pro={pro} />
      {shownBoth ? (
        <div className="stc-frames is-both" data-both="">
          {BOTH_MODES.map(([m, label]) => (
            <div key={m} className="stc-fr">
              <p className="stc-fr-cap">{label}</p>
              <StageFrame live={live} mode={m} scene={scene} filter={filter} descId={descId} />
            </div>
          ))}
        </div>
      ) : (
        <div className="stc-frames">
          <StageFrame live={live} mode={mode} scene={scene} filter={filter} descId={descId} />
        </div>
      )}
      <SeeAsLine live={live} mode={mode} both={shownBoth} vision={shownVision} />
      <p id={descId} className="stc-sr">{alt}</p>
      {popup}
    </div>
  )
}
