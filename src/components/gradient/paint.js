import { effectiveState, gradientImage } from '../../utils/gradientExport.js'

/** The inline style that paints a state for a use: a thumbnail, a preset tile or the rail. */
export function paintStyle(state, use) {
  const effective = effectiveState(state, use)
  const image = gradientImage(effective)
  // A mesh is a layer list ending in a colour, so it needs the background shorthand.
  return effective.type === 'mesh'
    ? { background: image }
    : { backgroundImage: image, backgroundColor: 'var(--v3-ground)' }
}

/** What a gradient looks like, without ids or use options: equal keys draw the same gradient. */
export function lookKey(state) {
  const stops = (state.stops || []).map((s) => [s.c.toUpperCase(), s.p, s.a ?? 1]).sort((a, b) => a[1] - b[1])
  const points = (state.points || []).map((p) => [p.c.toUpperCase(), p.x, p.y])
  return JSON.stringify([state.type, state.angle, state.cx, state.cy, state.shape, state.reach, state.blend, state.softness, stops, points])
}
