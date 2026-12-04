import { useId, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { GROUNDS, semanticPairs, stateTokens } from '../../utils/semanticRoleModel'
import StageBar from './StageBar'
import OrdersScene, { ORDERS_ALT } from './scenes/OrdersScene'
import CheckoutScene, { CHECKOUT_ALT } from './scenes/CheckoutScene'
import StatusScene, { STATUS_ALT } from './scenes/StatusScene'
import StatesScene from './scenes/StatesScene'
import { ROLE_IDS, SCENES } from './config'

const HEX6 = /^#[0-9a-f]{6}$/i
const FIGURES = { orders: ORDERS_ALT, checkout: CHECKOUT_ALT, status: STATUS_ALT }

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

// The stage: a bar and one fixed-height frame showing a scene on the user's four
// roles, in light or dark. The frame carries `data-theme`, so its neutrals (`--card`,
// `--t0`, `--t1`, `--border`) are the theme's own and the ground the colours are
// measured against is read back from `--card`.
export default function Stage({ live, mode, onMode, phone, children }) {
  const [scene, setScene] = useState('orders')
  const [ground, setGround] = useState(GROUNDS[mode])
  const frameRef = useRef(null)
  const descId = useId()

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
  }, [mode])

  const tk = useMemo(() => stateTokens(live, mode, ground), [live, mode, ground])
  const info = useMemo(() => infoOf(semanticPairs(live, mode, ground)), [live, mode, ground])
  const vars = useMemo(() => frameVars(tk), [tk])
  const label = SCENES.find((s) => s.id === scene).label
  const alt = FIGURES[scene]

  const body = scene === 'states' ? <StatesScene tk={tk} />
    : scene === 'checkout' ? <CheckoutScene info={info} />
      : scene === 'status' ? <StatusScene info={info} tk={tk} /> : <OrdersScene info={info} />

  return (
    <div className="stc-stagewrap">
      <StageBar scene={scene} onScene={setScene} mode={mode} onMode={onMode} phone={phone}>{children}</StageBar>
      <div ref={frameRef} className="stc-frame" data-theme={mode} data-scene={scene} style={vars}>
        {alt ? (
          // One image: nothing in it is focusable or read piece by piece.
          <figure className="stc-fig" role="img" aria-label={`${label} scene in ${mode} mode`} aria-describedby={descId}>
            <div className="stc-fig-in" inert>{body}</div>
          </figure>
        ) : body}
      </div>
      <p id={descId} className="stc-sr">{alt || 'Hover, pressed, focus, disabled and selected states for each role. Each pinned state names its label contrast. One live button per role lets you try the real states.'}</p>
    </div>
  )
}
