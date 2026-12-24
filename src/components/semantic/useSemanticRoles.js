// The page's own state: the four roles, the Information family and the Base step,
// seeded from the open project and written back when they change. The picks the
// controls make are all here, so the components only draw.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { hexToHsl } from '../../utils/colors'
import { readSemanticStates, resolveStateShades, DEFAULT_SELECTION } from '../../data/semanticPresets'
import { ROLE_ARCS, ROLE_IDS, STATE_BUNDLES, STATE_LABELS } from './config'

const isCustom = (sel) => !!(sel && typeof sel === 'object' && Number.isFinite(sel.custom))
const sameRoles = (a, b) => ROLE_IDS.every((r) => JSON.stringify(a[r]) === JSON.stringify(b[r]))
const bundleRoles = (bundle, infoHue) => ({ ...bundle.config, info: infoHue === 'purple' ? bundle.purple : bundle.config.info })

export default function useSemanticRoles(design, setStates) {
  const [initial] = useState(() => readSemanticStates(design?.states))
  const [roles, setRoles] = useState(initial.roles)
  const [infoHue, setInfoHue] = useState(initial.infoHue)
  const [baseIdx, setBaseIdx] = useState(() => Math.max(0, STATE_LABELS.indexOf(initial.baseStep)))

  // The first run only restates what the project already holds (the page was seeded
  // from it), so it writes nothing: a stale copy can never overwrite the project
  // that was just opened. `pending: undefined` because setStates MERGES into the
  // saved states, and JSON drops it.
  const wroteRef = useRef(false)

  // The project can also change under the page without a remount: an account's copy
  // lands at sign-in on a second device, or the working design goes blank at sign-out.
  // `design.states` then differs from what this page last held, so the page adopts it
  // (and does not write it straight back). A page edit is not mistaken for that: the
  // edit is written in the same commit it is made, so the design catches up to the
  // page's own key before the next render reads it.
  const keyOf = (r, hue, step) => JSON.stringify([ROLE_IDS.map((id) => r[id]), hue, step])
  const incoming = readSemanticStates(design?.states)
  const incomingKey = keyOf(incoming.roles, incoming.infoHue, incoming.baseStep)
  const localKey = keyOf(roles, infoHue, STATE_LABELS[baseIdx])
  const seenRef = useRef(incomingKey)
  // The last state known to match the project (seeded, adopted or written). A local
  // edit that is not yet written differs from it, and then the edit wins: adopting
  // the arriving copy as well would make the two effects swap values for ever.
  const syncedRef = useRef(incomingKey)
  useEffect(() => {
    if (incomingKey === seenRef.current) return
    seenRef.current = incomingKey
    if (incomingKey === localKey) { syncedRef.current = incomingKey; return }
    if (localKey !== syncedRef.current) return
    syncedRef.current = incomingKey
    setRoles(incoming.roles)
    setInfoHue(incoming.infoHue)
    setBaseIdx(Math.max(0, STATE_LABELS.indexOf(incoming.baseStep)))
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [incomingKey])

  useEffect(() => {
    const first = !wroteRef.current
    wroteRef.current = true
    // Nothing to write when the project already holds exactly what the page shows:
    // the adopted copy itself. Any later edit differs from it, so it is always saved.
    if (!first && localKey !== incomingKey) {
      syncedRef.current = localKey
      setStates({ ...roles, infoHue, baseStep: STATE_LABELS[baseIdx], pending: undefined })
    }
    // The global style-guide export (TopBar) reads these without the presets.
    try {
      const resolved = Object.fromEntries(ROLE_IDS.map((r) => [r, resolveStateShades(r, roles[r], infoHue)]))
      localStorage.setItem('vs-state-shades', JSON.stringify(resolved))
    } catch { /* ignore */ }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roles, infoHue, baseIdx])

  // The saved-states shape every model function reads.
  const live = useMemo(() => ({ states: { ...roles, infoHue, baseStep: STATE_LABELS[baseIdx] } }), [roles, infoHue, baseIdx])
  const shadesOf = useCallback((r) => resolveStateShades(r, roles[r], infoHue), [roles, infoHue])
  const baseOf = (r) => shadesOf(r)[baseIdx].toUpperCase()

  const activeBundle = STATE_BUNDLES.findIndex((b) => sameRoles(roles, bundleRoles(b, infoHue)))
  const pickBundle = (i) => setRoles({ ...bundleRoles(STATE_BUNDLES[i], infoHue) })

  // A hue chip: Information's also moves the family.
  const pickChip = (role, chip) => {
    if (role === 'info') setInfoHue(chip.hue)
    setRoles((s) => ({ ...s, [role]: chip.sel }))
  }
  const chipOn = (role, chip) => (role === 'info' ? infoHue === chip.hue : true) && roles[role] === chip.sel
  const pickSource = (role, sel) => setRoles((s) => ({ ...s, [role]: sel }))
  const sourceOn = (role, sel) => roles[role] === sel

  // Custom: a pasted hex keeps its hue, rotated into the role's arc and clamped, so
  // the role stays legible as itself. Returns the colour the role becomes, or null for
  // text that is not a hex and for white, greys and black, which have no hue to take.
  const setCustomHue = (role, hue) => setRoles((s) => ({ ...s, [role]: { custom: Math.round(hue) } }))
  const pickCustom = (role) => { if (!isCustom(roles[role])) setCustomHue(role, ROLE_ARCS[role].canonical) }
  const applyHex = (role, raw) => {
    const hex = (raw || '').trim().replace(/^#?/, '#')
    if (!/^#[0-9a-fA-F]{6}$/.test(hex)) return null
    const rgb = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
    if (Math.max(...rgb) - Math.min(...rgb) < 8) return null
    const arc = ROLE_ARCS[role]
    const mid = (arc.lo + arc.hi) / 2
    let h = hexToHsl(hex)[0]
    while (h - mid > 180) h -= 360
    while (h - mid < -180) h += 360
    const hue = Math.round(Math.max(arc.lo, Math.min(arc.hi, h)))
    setCustomHue(role, hue)
    return resolveStateShades(role, { custom: hue }, infoHue)[baseIdx].toUpperCase()
  }
  const restoreRole = (role, sel) => setRoles((s) => ({ ...s, [role]: sel }))
  const resetRole = (role) => {
    if (role === 'info') setInfoHue('blue')
    setRoles((s) => ({ ...s, [role]: DEFAULT_SELECTION[role] }))
  }
  const resetAll = () => { setInfoHue('blue'); setRoles({ ...DEFAULT_SELECTION }); setBaseIdx(STATE_LABELS.indexOf('500')) }
  const isDefaultRole = (role) => JSON.stringify(roles[role]) === JSON.stringify(DEFAULT_SELECTION[role]) && (role !== 'info' || infoHue === 'blue')
  const isDefault = localKey === keyOf(DEFAULT_SELECTION, 'blue', '500')
  const snapshot = () => ({ roles, infoHue, baseIdx })
  const restore = (s) => { setRoles(s.roles); setInfoHue(s.infoHue); setBaseIdx(s.baseIdx) }

  const rampCss = (role) => shadesOf(role).map((h, i) => `  --color-${role}-${STATE_LABELS[i]}: ${h.toLowerCase()};`).join('\n')

  return {
    live, roles, infoHue, baseIdx, baseStep: STATE_LABELS[baseIdx], setBaseStep: (step) => setBaseIdx(STATE_LABELS.indexOf(step)),
    shadesOf, baseOf, isCustom: (r) => isCustom(roles[r]),
    activeBundle, pickBundle, pickChip, chipOn, pickSource, sourceOn, pickCustom, applyHex, restoreRole, resetRole, resetAll, isDefault, isDefaultRole, snapshot, restore, rampCss,
  }
}
