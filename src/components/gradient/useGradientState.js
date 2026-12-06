// The use-first gradient page's state: one gradient state per use, the use in
// front, and an undo history per use. The reducer is exported on its own so a
// test drives it without React; everything impure (ids, random seeds, storage)
// is decided before dispatch and carried on the action.

import { useCallback, useEffect, useMemo, useReducer } from 'react'
import { USE_ORDER, USES, capsFor } from '../../utils/gradientCapabilities.js'
import { addPoint, meshId, removePoint, switchType } from '../../utils/gradientMesh.js'
import { coerceState, stateFromPreset } from '../../utils/gradientPresets.js'
import { colourAtPosition } from '../../utils/gradientExport.js'
import { mulberry32, rollRandomState } from '../../utils/gradientRandom.js'
import { initialState } from '../../utils/gradientUseModel.js'

export const LAST_USE_KEY = 'uil4b.grad.last'
export const HISTORY_LIMIT = 100
const HEX = /^#[0-9a-f]{6}$/i
// Use options the panel sets directly, with the values each accepts.
const USE_OPTIONS = {
  textSide: ['left', 'right'],
  wash: [20, 40, 60, 100],
  headline: [true, false],
  mark: [true, false],
  ratio: ['4:5', '1:1'],
}

const clone = (v) => JSON.parse(JSON.stringify(v))
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v))
const toHex = ([r, g, b]) => `#${[r, g, b].map((n) => Math.round(clamp(n, 0, 255)).toString(16).padStart(2, '0')).join('')}`.toUpperCase()

// A fresh id source per reducer call, so a repeated call gives the same result.
const idQueue = (ids) => { const q = [...ids]; return () => q.shift() || meshId() }

const EMPTY_HISTORY = { past: [], future: [], key: '' }

/** The first use shown: the one left last time, else the hero. */
export function readLastUse(storage = typeof localStorage === 'undefined' ? null : localStorage) {
  try {
    const v = storage?.getItem(LAST_USE_KEY)
    return USE_ORDER.includes(v) ? v : 'hero'
  } catch {
    return 'hero'
  }
}

/** The reducer's starting value: every use opened on its own start preset. */
export function initGradient({ use = 'hero', palette } = {}) {
  return {
    use: USE_ORDER.includes(use) ? use : 'hero',
    states: Object.fromEntries(USE_ORDER.map((u) => [u, initialState(u, palette)])),
    hist: {},
  }
}

// Apply `fn` to the current use's state. A change records the previous state for
// undo, unless it carries the same `key` as the change before it (a drag, a run
// of arrow keys or typing is one step).
function edit(root, key, fn) {
  const cur = root.states[root.use]
  const next = fn(cur)
  if (!next || next === cur) return root
  const h = root.hist[root.use] || EMPTY_HISTORY
  const burst = !!key && key === h.key
  const past = burst ? h.past : [...h.past, clone(cur)].slice(-HISTORY_LIMIT)
  return {
    ...root,
    states: { ...root.states, [root.use]: next },
    hist: { ...root.hist, [root.use]: { past, future: [], key: key || '' } },
  }
}

const listOf = (st) => (st.type === 'mesh' ? st.points : st.stops)
const mapItem = (st, id, fn) => (st.type === 'mesh'
  ? { ...st, points: st.points.map((p) => (p.id === id ? fn(p) : p)) }
  : { ...st, stops: st.stops.map((s) => (s.id === id ? fn(s) : s)) })

export function gradientReducer(root, action) {
  const use = root.use
  const caps = (st) => capsFor(st.type, use)

  switch (action.type) {
    case 'setUse': {
      if (!USES[action.use] || action.use === use) return root
      return { ...root, use: action.use }
    }
    case 'select':
      return root.states[use].sel === action.id
        ? root
        : { ...root, states: { ...root.states, [use]: { ...root.states[use], sel: action.id } } }
    case 'addStop':
      return edit(root, action.key, (st) => {
        const max = caps(st).stops?.max
        if (st.type === 'mesh' || st.stops.length >= max) return st
        const p = clamp(Math.round(action.pos), 0, 100)
        const c = toHex(colourAtPosition(st.stops, p, st.blend))
        return { ...st, stops: [...st.stops, { id: action.id, c, p, a: 1 }], sel: action.id }
      })
    case 'moveStop':
      return edit(root, action.key, (st) => {
        const p = clamp(Math.round(action.pos), 0, 100)
        const it = st.stops.find((s) => s.id === action.id)
        if (st.type === 'mesh' || !it || it.p === p) return st
        return { ...mapItem(st, action.id, (s) => ({ ...s, p })), sel: action.id }
      })
    case 'removeStop':
      return edit(root, action.key, (st) => {
        const list = listOf(st)
        const at = list.findIndex((x) => x.id === action.id)
        if (at < 0) return st
        if (st.type === 'mesh') {
          const points = removePoint(st.points, action.id)
          if (points === st.points) return st
          return { ...st, points, sel: points[Math.max(0, at - 1)].id, locks: st.locks.filter((l) => l !== action.id) }
        }
        if (st.stops.length <= caps(st).stops.min) return st
        const stops = st.stops.filter((s) => s.id !== action.id)
        const byPos = [...stops].sort((a, b) => a.p - b.p)
        return { ...st, stops, sel: byPos[Math.max(0, Math.min(byPos.length - 1, at - 1))].id, locks: st.locks.filter((l) => l !== action.id) }
      })
    case 'addPoint':
      return edit(root, action.key, (st) => {
        if (st.type !== 'mesh') return st
        const points = addPoint(st.points, { c: action.c, x: action.x, y: action.y }, () => action.id)
        return points === st.points ? st : { ...st, points, sel: action.id }
      })
    case 'movePoint':
      return edit(root, action.key, (st) => {
        const it = st.type === 'mesh' && st.points.find((p) => p.id === action.id)
        if (!it) return st
        const x = clamp(action.x, 0, 100)
        const y = clamp(action.y, 0, 100)
        if (it.x === x && it.y === y) return st
        return { ...mapItem(st, action.id, (p) => ({ ...p, x, y })), sel: action.id }
      })
    case 'setColour':
      return edit(root, action.key, (st) => {
        if (!HEX.test(action.hex)) return st
        const c = action.hex.toUpperCase()
        if (action.id === 'base') return st.type === 'mesh' && st.base !== c ? { ...st, base: c } : st
        const it = listOf(st).find((x) => x.id === action.id)
        return !it || it.c === c ? st : mapItem(st, action.id, (x) => ({ ...x, c }))
      })
    case 'paint':
      return gradientReducer(root, { type: 'setColour', id: root.states[use].sel, hex: action.hex, key: action.key })
    case 'setType':
      return edit(root, action.key, (st) => {
        if (!caps(st).types.includes(action.value) || action.value === st.type) return st
        return coerceState(switchType(st, action.value, idQueue(action.ids)), use)
      })
    case 'setAngle':
      return edit(root, action.key, (st) => {
        const angle = ((Math.round(action.value) % 360) + 360) % 360
        return st.angle === angle ? st : { ...st, angle }
      })
    case 'setCentre':
      return edit(root, action.key, (st) => {
        const cx = clamp(Math.round(action.cx * 10) / 10, 0, 100)
        const cy = clamp(Math.round(action.cy * 10) / 10, 0, 100)
        return st.cx === cx && st.cy === cy ? st : { ...st, cx, cy }
      })
    case 'setShape':
      return edit(root, action.key, (st) => (['circle', 'ellipse'].includes(action.value) && st.shape !== action.value ? { ...st, shape: action.value } : st))
    case 'setReach':
      return edit(root, action.key, (st) => (['closest-side', 'farthest-corner'].includes(action.value) && st.reach !== action.value ? { ...st, reach: action.value } : st))
    case 'setBlend':
      return edit(root, action.key, (st) => (['oklch', 'srgb'].includes(action.value) && st.blend !== action.value ? { ...st, blend: action.value } : st))
    case 'setSoftness':
      return edit(root, action.key, (st) => {
        const softness = clamp(Math.round(action.value), 0, 100)
        return st.softness === softness ? st : { ...st, softness }
      })
    case 'setKeep':
      return edit(root, action.key, (st) => ({ ...st, keep: !!action.value }))
    case 'setGrain':
      return edit(root, action.key, (st) => (['off', 'fine', 'coarse'].includes(action.value) && capsFor(st.type, use).grain && st.grain !== action.value ? { ...st, grain: action.value } : st))
    case 'setUseOption':
      return edit(root, action.key, (st) => {
        const ok = USE_OPTIONS[action.name]
        return !ok || !ok.includes(action.value) || st[action.name] === action.value ? st : { ...st, [action.name]: action.value }
      })
    case 'applyPreset':
      return edit(root, action.key, (st) => {
        let next = stateFromPreset(action.preset, use, idQueue(action.ids))
        // The use's own options and Keep shape carry over; the preset sets the look.
        const keepers = ['textSide', 'wash', 'headline', 'mark', 'ratio', 'keep', 'grain']
        next = { ...next, ...Object.fromEntries(keepers.map((k) => [k, st[k]])) }
        return next
      })
    case 'toggleLock':
      return edit(root, action.key, (st) => {
        if (!listOf(st).some((x) => x.id === action.id)) return st
        const locks = st.locks.includes(action.id) ? st.locks.filter((l) => l !== action.id) : [...st.locks, action.id]
        return { ...st, locks }
      })
    case 'random':
      return edit(root, action.key, (st) => {
        let n = 0
        const rolled = rollRandomState(st, { ...action.opts, use }, mulberry32(action.seed), () => `r${action.seed}_${n++}`)
        return coerceState(rolled, use)
      })
    case 'restore': {
      // Put a use back to a state it held, dropping the history entries made since
      // (a Pro control tried by a Free account leaves nothing to undo).
      if (!USES[action.use] || !action.state) return root
      const h = root.hist[action.use] || EMPTY_HISTORY
      return {
        ...root,
        states: { ...root.states, [action.use]: action.state },
        hist: { ...root.hist, [action.use]: { past: h.past.slice(0, action.depth), future: [], key: '' } },
      }
    }
    case 'undo':
    case 'redo': {
      const h = root.hist[use] || EMPTY_HISTORY
      const from = action.type === 'undo' ? h.past : h.future
      if (!from.length) return root
      const cur = root.states[use]
      const target = from[from.length - 1]
      const rest = from.slice(0, -1)
      const next = action.type === 'undo'
        ? { past: rest, future: [...h.future, clone(cur)], key: '' }
        : { past: [...h.past, clone(cur)], future: rest, key: '' }
      return { ...root, states: { ...root.states, [use]: target }, hist: { ...root.hist, [use]: next } }
    }
    default:
      return root
  }
}

/**
 * The page's state and actions. `palette` is the project's palette (or none) and
 * only seeds the starting looks. `seed(use, palette)` may return a state for the
 * opening use (a saved gradient or a hand-off) to open on instead of its start look.
 * Actions that need an id or a seed make it here, so the reducer stays pure.
 * The current use is remembered for the next visit unless `persist` is false (the phone's
 * list of uses: nothing is chosen yet).
 */
export function useGradientState(palette, seed, persist = true) {
  const [root, dispatch] = useReducer(gradientReducer, { palette, seed }, (a) => {
    const use = readLastUse()
    const start = initGradient({ use, palette: a.palette })
    const given = a.seed?.(use, a.palette)
    return given ? { ...start, states: { ...start.states, [use]: given } } : start
  })
  const state = root.states[root.use]
  const hist = root.hist[root.use] || EMPTY_HISTORY

  useEffect(() => {
    if (!persist) return
    try { localStorage.setItem(LAST_USE_KEY, root.use) } catch { /* storage unavailable */ }
  }, [root.use, persist])

  const actions = useMemo(() => {
    const ids = (n = 12) => Array.from({ length: n }, () => meshId())
    const send = (type, extra) => dispatch({ type, ...extra })
    return {
      setUse: (use) => send('setUse', { use }),
      selectItem: (id) => send('select', { id }),
      addStop: (pos, key) => { const id = meshId(); send('addStop', { pos, id, key }); return id },
      moveStop: (id, pos, key) => send('moveStop', { id, pos, key }),
      removeStop: (id) => send('removeStop', { id }),
      addPoint: (x, y, c, key) => { const id = meshId(); send('addPoint', { x, y, c, id, key }); return id },
      movePoint: (id, x, y, key) => send('movePoint', { id, x, y, key }),
      setColour: (id, hex, key) => send('setColour', { id, hex, key: key || `colour:${id}` }),
      setType: (value) => send('setType', { value, ids: ids() }),
      setAngle: (value, key) => send('setAngle', { value, key }),
      setCentre: (cx, cy, key) => send('setCentre', { cx, cy, key }),
      setShape: (value) => send('setShape', { value }),
      setReach: (value) => send('setReach', { value }),
      setBlend: (value) => send('setBlend', { value }),
      setSoftness: (value, key) => send('setSoftness', { value, key: key || 'softness' }),
      setKeep: (value) => send('setKeep', { value }),
      setGrain: (value) => send('setGrain', { value }),
      setUseOption: (name, value) => send('setUseOption', { name, value }),
      applyPreset: (preset) => send('applyPreset', { preset, ids: ids(16) }),
      paint: (hex) => send('paint', { hex }),
      toggleLock: (id) => send('toggleLock', { id }),
      restore: (use, state, depth) => send('restore', { use, state: clone(state), depth }),
      random: (opts = {}) => send('random', { opts, seed: Math.floor(Math.random() * 2 ** 32) }),
      undo: () => send('undo'),
      redo: () => send('redo'),
    }
  }, [])

  const stateFor = useCallback((use) => root.states[use], [root.states])
  return { use: root.use, state, stateFor, actions, canUndo: hist.past.length > 0, depth: hist.past.length, canRedo: hist.future.length > 0 }
}
