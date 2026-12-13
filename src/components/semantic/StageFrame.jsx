import { useId, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { GROUNDS, semanticPairs, stateTokens } from '../../utils/semanticRoleModel'
import OrdersScene, { ORDERS_ALT } from './scenes/OrdersScene'
import CheckoutScene, { CHECKOUT_ALT } from './scenes/CheckoutScene'
import StatusScene, { STATUS_ALT } from './scenes/StatusScene'
import StatesScene from './scenes/StatesScene'
import { ROLE_IDS, SCENES } from './config'
import { chipsOf } from './StatusChips'
import { said } from './scenes/kit'

const HEX6 = /^#[0-9a-f]{6}$/i
export const FIGURES = { orders: ORDERS_ALT, checkout: CHECKOUT_ALT, status: STATUS_ALT }
export const STATES_ALT = 'Hover, pressed, focus, disabled and selected states for each role. Each pinned state names its label contrast. One live button per role lets you try the real states.'

// The scene colours as custom properties on the frame; a `.r-<role>` class in the
// stylesheet picks one role's set. Names: w wash, t text, ic icon and border, b fill,
// k ink on the fill, bh/kh hover, bp/kp pressed, rg focus ring, dz/dk disabled.
function frameVars(tk) {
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

// What each role measured in this mode, for the legend rows.
function infoOf(measured) {
  const out = {}
  for (const m of measured) {
    if (!m.measurable) continue
    const get = (id) => m.pairs.find((p) => p.id === id)
    const t1 = get('text-page'), t2 = get('text-wash'), ic = get('icon-page')
    out[m.role] = { textStep: t1.step, text: Math.min(t1.ratio, t2.ratio), iconStep: ic.step, icon: ic.ratio }
  }
  return out
}

const SAID = { pass: 'pass', large: 'passes for large text only', fail: 'fail' }

// The legend, said aloud: each role's text and icon step and ratio in this mode, with the
// result word where it is not a plain pass.
function measuredWords(measured, mode) {
  const parts = measured.map((m) => {
    if (!m.measurable) return `${m.label}: could not be measured.`
    const [text, icon] = chipsOf(m.pairs)
    const one = (c) => `${c.name.toLowerCase()} ${c.step}, ${said(c.p.ratio)}, ${SAID[c.p.result]}`
    return `${m.label}: ${one(text)}; ${one(icon)}.`
  })
  return `In ${mode} mode. ${parts.join(' ')}`
}

// The tokens a mode gives the frame: its ground is read back from the frame's own
// `--card` once `data-theme` is on it, never copied.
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

// One frame: a scene on the user's four roles in one mode. `filter` is a CSS filter value
// (the See as view); `thumb` draws it small and inert for the Pro popup.
export default function StageFrame({ live, mode, scene, filter, thumb = false }) {
  const frameRef = useRef(null)
  const descId = useId()
  const { tk, ground } = useFrameTokens(live, mode, frameRef)
  const measured = useMemo(() => semanticPairs(live, mode, ground), [live, mode, ground])
  const info = useMemo(() => infoOf(measured), [measured])
  const vars = useMemo(() => ({ ...frameVars(tk), ...(filter ? { filter } : null) }), [tk, filter])
  const label = SCENES.find((s) => s.id === scene).label
  const alt = FIGURES[scene]

  const body = scene === 'states' ? <StatesScene tk={tk} />
    : scene === 'checkout' ? <CheckoutScene info={info} />
      : scene === 'status' ? <StatusScene info={info} tk={tk} filtered={!!filter} /> : <OrdersScene info={info} />

  return (
    <div ref={frameRef} className={`stc-frame${thumb ? ' is-thumb' : ''}`} data-theme={mode} data-scene={scene} data-vision={filter ? '' : undefined} style={vars}>
      {alt || thumb ? (
        // One image: nothing in it is focusable or read piece by piece.
        <figure className="stc-fig" role="img" aria-label={`${label} scene in ${mode} mode`} aria-describedby={thumb ? undefined : descId}>
          <div className="stc-fig-in" inert>{body}</div>
        </figure>
      ) : body}
      {alt && !thumb && <p id={descId} className="stc-sr">{`${alt} ${measuredWords(measured, mode)}`}</p>}
    </div>
  )
}
