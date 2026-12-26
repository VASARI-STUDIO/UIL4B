// The gradient as the working design, and so a saved project, holds it.
import { capabilitiesFor } from './gradientCapabilities.js'
import { isDefaultCentre } from './gradientCentre.js'

/** A project that never had a gradient holds the default one, whose stops have no colours. */
export const hasSavedGradient = (g) => !!g?.stops?.length && g.stops.every((s) => !!s?.color)

export function savedGradient({ stops, angle, type, space, layouts, fromLibrary }) {
  const hasCentre = capabilitiesFor(type).centre && !isDefaultCentre(layouts.centre)
  const artwork = layouts.mesh.length || hasCentre
    ? { ...(layouts.mesh.length && { mesh: layouts.mesh }), ...(hasCentre && { centre: layouts.centre }) }
    : null
  return {
    stops: stops.map(s => ({ color: s.color, position: s.position, lockColour: !!s.lockColour, lockPosition: !!s.lockPosition })),
    angle, type, space, artwork, source: fromLibrary ? 'gallery' : 'own',
  }
}
