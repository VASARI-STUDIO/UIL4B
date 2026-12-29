import { useCallback, useEffect, useRef, useState } from 'react'
import useProTry from '../semantic/ProTry'
import { fitShape, pullLine, shapeOf } from '../../utils/tintLine'
import { TINT_LABELS, tintRampForHex } from '../../utils/tintRamp'
import { TintLineStrip } from './TintLine'

const MAX_UNDO = 50
// Arrow presses on one point this close together are one Undo.
const ONE_GO_MS = 900
const place = (steps, at) => TINT_LABELS[steps].indexOf(at)

/**
 * Shaping the lightness line of the chosen colour. Everyone sees the line and can try it. With Pro the new shape stays
 * and can be undone; without it the app's Pro window opens, and closing that puts the line back.
 *
 *   setTrial the page holds the shape being tried, { id, shape }, and draws it in place of the colour's own
 *   onPull   (step index, lightness, 'move' | 'end' | 'key' | 'cancel')
 *   note     that a preset is about to replace this colour's own shape
 */
export default function useTintLine({ source, at, ramp, steps, curve, opts, across, setTrial, setShape, setCurve }) {
  const { isPro, tryPro, popup } = useProTry()
  const [hot, setHot] = useState(null)
  const [tab, setTab] = useState(0)
  const [past, setPast] = useState([])
  const began = useRef(null)
  const lastKey = useRef({ i: -1, t: 0 })
  const k = place(steps, at)

  const note = (merge) => { if (!merge) setPast((p) => [...p.slice(1 - MAX_UNDO), { id: source.id, shape: source.shape || null, steps, k, curve }]) }

  const onPull = (i, L, how) => {
    if (how === 'cancel') { began.current = null; setTrial(null); return }
    const from = began.current || ramp.map((t) => t.L)
    began.current = how === 'move' ? from : null
    const line = pullLine(from, k, i, L)
    const shape = shapeOf(line, source.hex, steps, curve, opts)
    if (how === 'move') { setTrial({ id: source.id, shape }); return }
    if (isPro) {
      const now = Date.now()
      note(how === 'key' && lastKey.current.i === i && now - lastKey.current.t < ONE_GO_MS)
      lastKey.current = { i: how === 'key' ? i : -1, t: now }
      setShape(source.id, shape)
      setTrial(null)
      return
    }
    setTrial({ id: source.id, shape })
    const was = Math.round(from[i] * 100)
    const is = Math.round(line[i] * 100)
    tryPro({
      gate: 'tint-line',
      title: 'Shape the lightness line',
      subtitle: 'Drag any step lighter or darker and the steps beside it follow. Your colour stays exactly as you typed it.',
      lock: 'Shaping the line comes with Pro',
      reason: 'shape the lightness line',
      thumb: <TrialStrip source={source} at={at} steps={steps} curve={curve} opts={opts} shape={shape} />,
      trying: 'your own line',
      measure: was === is ? null : `Step ${ramp[i].label}: ${was}% to ${is}%`,
    }, () => setTrial(null))
  }

  // Whether a small move would change anything: at the ends, or tight against a neighbour, it can't.
  const can = (i, by) => {
    const from = ramp.map((t) => t.L)
    return Math.abs(pullLine(from, k, i, from[i] + by / 100)[i] - from[i]) > 0.004
  }

  const reset = () => { note(); lastKey.current = { i: -1, t: 0 }; setShape(source.id, null) }
  const undo = useCallback(() => {
    const last = past[past.length - 1]
    if (!last) return
    setPast(past.slice(0, -1))
    lastKey.current = { i: -1, t: 0 }
    setShape(last.id, last.shape, (n, to) => fitShape(last.shape, last.k, n, place(n, to)))
    setCurve(last.curve)
  }, [past, setShape, setCurve])

  // Ctrl+Z anywhere on the page except in a field that has its own, or behind a window.
  useEffect(() => {
    if (!past.length) return undefined
    const onKey = (e) => {
      if (e.key.toLowerCase() !== 'z' || !(e.ctrlKey || e.metaKey) || e.shiftKey || e.altKey) return
      if (e.target.closest?.('input:not([type="range"]), textarea, [contenteditable="true"], [aria-modal="true"]')) return
      e.preventDefault()
      undo()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [past.length, undo])

  const stop = tab === k || tab >= steps ? (k === 0 ? 1 : 0) : tab
  return { isPro, popup, note, reset, undo: past.length ? undo : null, line: { across, hot, tab: stop, onHot: setHot, onTab: setTab, onPull, can } }
}

function TrialStrip({ source, at, steps, curve, opts, shape }) {
  return <TintLineStrip ramp={tintRampForHex(source.hex, steps, curve, { ...opts, shape })} at={at} />
}
