// What the Semantic Colour preview needs from the role maths: the scene's colour variables, the
// frame's ground (read back from its own --card), and the legend chips and footer flag. Nothing
// here is typed in: every ratio comes from semanticPairs or stateTokens (utils/semanticRoleModel.js)
// and is printed with its `rr`, which floors to one decimal, so 4.46 reads 4.4, never 4.5.
import { useLayoutEffect, useMemo, useState } from 'react'
import { GROUNDS, STATE_META, needsFix, rr, stateTokens } from '../../../utils/semanticRoleModel.js'
import { SEMANTIC_ROLES as ROLE_IDS } from '../../../data/semanticPresets.js'

export { ROLE_IDS }
const HEX6 = /^#[0-9a-f]{6}$/i

/** `5.2:1` read aloud as "5.2 to 1". */
export const said = (ratio) => rr(ratio).replace(':1', ' to 1')

/**
 * The scene colours as custom properties; a `.r-<role>` class in the stylesheet picks one role's
 * set. Names: w wash, t text, ic icon and border, b fill, k ink on the fill, bh/kh hover,
 * bp/kp pressed, rg focus ring, dz/dk disabled.
 */
export function frameVars(tk) {
  const v = {}
  for (const r of ROLE_IDS) {
    const t = tk[r]
    if (!t) continue
    Object.assign(v, {
      [`--w-${r}`]: t.wash, [`--t-${r}`]: t.text, [`--ic-${r}`]: t.border, [`--b-${r}`]: t.rest.fill, [`--k-${r}`]: t.rest.ink,
      [`--bh-${r}`]: t.hover.fill, [`--kh-${r}`]: t.hover.ink, [`--bp-${r}`]: t.pressed.fill, [`--kp-${r}`]: t.pressed.ink,
      [`--rg-${r}`]: t.focus.ring, [`--dz-${r}`]: t.disabled.fill, [`--dk-${r}`]: t.disabled.ink,
    })
  }
  return v
}

/**
 * The tokens a mode gives the frame: its ground is read back from the frame's own `--card` once
 * `data-theme` is on it, never copied.
 */
export function useFrameTokens(live, mode, frameRef) {
  const [ground, setGround] = useState(GROUNDS[mode])
  useLayoutEffect(() => {
    // A minified stylesheet may print `#fff`; widen it to six digits before measuring.
    const raw = getComputedStyle(frameRef.current).getPropertyValue('--card').trim()
    const read = /^#[0-9a-f]{3}$/i.test(raw) ? `#${[...raw.slice(1)].map((c) => c + c).join('')}` : raw
    const next = HEX6.test(read) ? read.toUpperCase() : GROUNDS[mode]
    setGround((cur) => (cur === next ? cur : next))
    // One frame without transitions, so a mode switch never smears colour.
    const el = frameRef.current
    el.setAttribute('data-switching', '')
    const id = requestAnimationFrame(() => el.removeAttribute('data-switching'))
    return () => cancelAnimationFrame(id)
  }, [mode, frameRef])
  const tk = useMemo(() => stateTokens(live, mode, ground), [live, mode, ground])
  return { tk, ground }
}

/** The lowest of a role's five measured pairs, or null when the role could not be measured. */
export const lowestRatio = (m) => (m?.measurable && m.pairs.length ? Math.min(...m.pairs.map((p) => p.ratio)) : null)

/**
 * One legend chip per role: the swatch is the role's fill, the number the text step on the scene
 * ground (the pair the role panel prints as "Text 800 6.3:1"), and a pair under its threshold
 * carries a "×" ahead of its number. The trace tag reads "Error #B3261E used in 5 places".
 * `measured` is semanticPairs(); `tk` is stateTokens(); `baseOf(role)` the role's base hex.
 */
export function roleLegend(measured, tk, baseOf) {
  return measured.map((m) => {
    // The lower of the text step on the page and on the wash: the role panel's "Text 800 6.3:1".
    const tp = m.measurable
      ? m.pairs.filter((p) => p.id === 'text-page' || p.id === 'text-wash').sort((a, b) => a.ratio - b.ratio)[0]
      : null
    return {
      key: m.role,
      name: STATE_META[m.role].label,
      swatch: tk[m.role]?.rest.fill || baseOf?.(m.role),
      ratio: tp ? `${needsFix(tp) ? '× ' : ''}${rr(tp.ratio)}` : null,
      hex: baseOf?.(m.role),
    }
  })
}

/**
 * The footer result. The worst failing pair, in words; else a role that could not be measured;
 * else the all-pass line. `measured` is semanticPairs() for the mode on show.
 */
export function roleFlag(measured, mode) {
  let worst = null
  for (const m of measured) {
    if (!m.measurable) continue
    for (const p of m.pairs) {
      if (!needsFix(p)) continue
      const gap = p.needs - p.ratio
      if (!worst || gap > worst.gap) worst = { gap, m, p }
    }
  }
  if (worst) {
    const { m, p } = worst
    const what = p.label.charAt(0).toLowerCase() + p.label.slice(1)
    return { tone: 'error', text: `${m.label} ${what} is ${rr(p.ratio)}, needs ${rr(p.needs)}` }
  }
  const lost = measured.find((m) => !m.measurable)
  if (lost) return { tone: 'error', text: `${lost.label} couldn't be measured. Pick a base step.` }
  return { tone: 'ok', text: `All four roles pass in ${mode}` }
}

/** The per-role status for a scene's alt text. */
export function roleWords(measured, mode) {
  const parts = measured.map((m) => (m.measurable
    ? `${m.label}: lowest pair ${rr(lowestRatio(m))}, ${m.failing ? `${m.failing} to fix` : 'all pass'}.`
    : `${m.label}: could not be measured.`))
  return `In ${mode} mode. ${parts.join(' ')}`
}
