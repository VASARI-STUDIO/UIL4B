// Shared parts of the Type Scale dialog's scenes: step lookup, the text element that carries its
// step (data-step, data-role, size from --step-*), the size mark, and the scene root.
import { useLayoutEffect, useRef } from 'react'
import { fitTypePreviewSize } from '../../../../utils/typeScalePreview.js'

export const trim = (n) => String(+(+n).toFixed(2))

/** The step at `exp`, held inside the user's scale (a short scale reuses its ends). */
export function pick(steps, exp) {
  const top = steps[0].exp
  const bottom = steps[steps.length - 1].exp
  const e = Math.max(bottom, Math.min(top, exp))
  return steps.find((s) => s.exp === e) || steps[0]
}

/**
 * Resolve a scene's jobs to steps. `defs` is { id: [label, (top) => exp] }. Returns the step per job
 * and the legend rows (largest step first, jobs sharing a step joined) plus the steps never used.
 */
export function resolveJobs(steps, defs) {
  const top = steps[0].exp
  const by = {}
  const used = new Map()
  Object.entries(defs).forEach(([id, [label, at]]) => {
    const s = pick(steps, at(top))
    by[id] = s
    used.set(s.name, [...(used.get(s.name) || []), label])
  })
  const rows = steps.filter((s) => used.has(s.name)).map((s) => ({ step: s, label: used.get(s.name).join(', ') }))
  return { by, rows, unused: steps.filter((s) => !used.has(s.name)).map((s) => s.name) }
}

/** The custom properties a scene reads: --step-*, --lh-*, --ls-* per step, plus the two faces. */
export function sceneVars(steps, fonts) {
  const v = {
    '--sf': fonts.heading.stack, '--sfw': String(fonts.heading.weight),
    '--sb': fonts.body.stack, '--sbw': String(fonts.body.weight),
  }
  steps.forEach((s) => {
    v[`--step-${s.name}`] = `${fitTypePreviewSize(s.previewPx)}px`
    v[`--lh-${s.name}`] = String(s.lead)
    v[`--ls-${s.name}`] = `${s.track}em`
  })
  return v
}

/** Mark: `5xl 61.04 —`, in the margin gutter at 12 px after the frame's scale; `5xl 61` on a page drawn very small. */
function Mk({ s, side }) {
  return (
    <span className={side === 'r' ? 'tsd-mk is-r' : 'tsd-mk'} aria-hidden="true"
      style={{ top: `calc(var(--step-${s.name}) * var(--lh-${s.name}) / 2)` }}>
      {s.name} <b className="is-exact">{trim(s.previewPx)}</b><b className="is-near">{Math.round(s.previewPx)}</b>
    </span>
  )
}

/** One text element set in a step. `mark` ('l' or 'r') draws its size mark when Check sizes is on. */
export function T({ s, as: As = 'p', mark, mono, className = '', children, ...rest }) {
  const heading = s.role === 'heading'
  return (
    <As
      className={`tsd-t ${className}`}
      data-step={s.name}
      data-role={s.name}
      data-mark={mark ? '' : undefined}
      style={{
        fontSize: `var(--step-${s.name})`, lineHeight: `var(--lh-${s.name})`, letterSpacing: `var(--ls-${s.name})`,
        fontFamily: mono ? 'var(--mono)' : heading ? 'var(--sf)' : 'var(--sb)',
        fontWeight: mono ? 400 : heading ? 'var(--sfw)' : 'var(--sbw)',
      }}
      {...rest}
    >
      {mark && <Mk s={s} side={mark} />}
      {children}
    </As>
  )
}

/** The scene root: inert (a picture, not a page), with the frame's scale read so marks stay 12 px. */
export function Root({ vars, theme, marks, layout, label, children }) {
  const ref = useRef(null)
  useLayoutEffect(() => {
    const el = ref.current
    const vp = el?.closest('.tp-viewport')
    if (!el || !vp) return undefined
    const set = () => {
      const scale = Math.max(0.2, parseFloat(vp.dataset.fitScale) || 1)
      el.style.setProperty('--tsd-inv', String(1 / scale))
      el.toggleAttribute('data-small', scale < 0.6)
    }
    set()
    const mo = new MutationObserver(set)
    mo.observe(vp, { attributes: true, attributeFilter: ['data-fit-scale'] })
    return () => mo.disconnect()
  }, [])
  return (
    <>
      <p className="sr-only">{label}</p>
      <div ref={ref} className={`tsd-scene is-${layout}`} style={vars} data-theme={theme} data-marks={marks ? 'on' : 'off'} inert>
        {children}
      </div>
    </>
  )
}
