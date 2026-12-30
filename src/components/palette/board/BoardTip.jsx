import { useEffect, useId, useLayoutEffect, useRef } from 'react'
import { hasOpenOverlays, suspendGuideForOverlays } from '../../../utils/openOverlays'

const TIPS = [
  { count: '1 of 2', title: 'Make it yours', body: 'Start from your brand colour. The rest of the palette follows it.' },
  { count: '2 of 2', title: 'Keep it', body: 'Save puts this palette in your projects, on any device.' },
]

// The two first-visit tips, beside the button each one is about. A region, not a
// dialog: it takes no focus, and steps aside while anything else is open. When it
// shows is the page's decision.
export default function BoardTip({ beat, onNext, onDismiss }) {
  const ref = useRef(null)
  const titleId = useId()
  const tip = TIPS[beat] || TIPS[0]

  useLayoutEffect(() => {
    const el = ref.current
    let frame = 0
    const place = () => {
      frame = 0
      const aim = document.querySelector(beat ? '.pal-desk .plb-save' : '.pal-desk .plb-seedchip')
      const a = aim?.getBoundingClientRect()
      if (!a?.width) return
      const low = a.top > window.innerHeight / 2
      const x = beat ? a.right - el.offsetWidth : a.left
      el.style.left = `${Math.round(Math.max(8, Math.min(x, window.innerWidth - el.offsetWidth - 8)))}px`
      el.style.top = `${Math.round(low ? a.top - el.offsetHeight - 8 : a.bottom + 8)}px`
      // Messages sit above a tip that is by the bottom buttons, never on it.
      if (low) document.documentElement.style.setProperty('--pal-tip-lift', `${Math.round(window.innerHeight - a.top + el.offsetHeight + 16)}px`)
      else document.documentElement.style.removeProperty('--pal-tip-lift')
    }
    const later = () => { if (!frame) frame = requestAnimationFrame(place) }
    place()
    window.addEventListener('resize', later)
    window.addEventListener('scroll', later, { passive: true, capture: true })
    return () => {
      cancelAnimationFrame(frame)
      document.documentElement.style.removeProperty('--pal-tip-lift')
      window.removeEventListener('resize', later)
      window.removeEventListener('scroll', later, { capture: true })
    }
  })

  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== 'Escape' || e.defaultPrevented || hasOpenOverlays(document.body)) return
      onDismiss()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onDismiss])

  useLayoutEffect(() => suspendGuideForOverlays(document, [ref.current]), [])

  return (
    <section ref={ref} className="plb-coach pal-coach" role="region" aria-labelledby={titleId} data-beat={beat}>
      <p className="plb-coach-count pal-coach-count">{tip.count}</p>
      <h2 id={titleId}>{tip.title}</h2>
      <p>{tip.body}</p>
      <div className="pal-coach-acts">
        <button type="button" className="plb-coach-hide" onClick={onDismiss}>Hide tips</button>
        {beat === 0
          ? <button type="button" className="btn plb-coach-go" onClick={onNext}>Next</button>
          : <button type="button" className="btn plb-coach-go" onClick={onDismiss}>Got it</button>}
      </div>
    </section>
  )
}
