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
