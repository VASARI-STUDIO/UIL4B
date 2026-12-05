// What each gradient mode can do, as data. A control renders only when the row
// for the current mode says it works, so nothing is drawn that has no effect and
// nothing is drawn disabled. Pure: the page reads it, tests assert it.

export const MODES = ['Linear', 'Radial', 'Conic', 'Mesh']

// One row per mode. `angle` is false (none), 'angle' or 'start' (conic's start
// angle). `centre` is the radial and conic centre point. `shape` is the radial
// circle or ellipse and its size. `softness` belongs to Mesh. `stops` is the
// rail range: a Mesh here still derives its points from the rail's stops.
// `exports` lists the code formats the code well and the Save menu offer; SVG has
// no conic or mesh element, so those modes do not list it. `png` is the image
// export through the shared dialog.
const TABLE = {
  Linear: { stops: { min: 2, max: 12 }, angle: 'angle', centre: false, shape: false, softness: false, interpolation: true, grain: true, exports: ['css', 'tailwind', 'svg'], png: true },
  Radial: { stops: { min: 2, max: 12 }, angle: false, centre: true, shape: true, softness: false, interpolation: true, grain: true, exports: ['css', 'tailwind', 'svg'], png: true },
  Conic: { stops: { min: 2, max: 12 }, angle: 'start', centre: true, shape: false, softness: false, interpolation: true, grain: true, exports: ['css', 'tailwind'], png: true },
  Mesh: { stops: { min: 2, max: 12 }, angle: false, centre: false, shape: false, softness: true, interpolation: true, grain: true, exports: ['css', 'tailwind'], png: true },
}

/**
 * The capabilities of `mode`. `context.fixedShape` is a preview that draws its own
 * shape: the gradient's angle and centre do not change it, so `moot` says the
 * controls are drawn but have no effect on what is on screen. An unknown mode
 * reads as Linear.
 */
export function capabilitiesFor(mode, context = {}) {
  const row = TABLE[mode] || TABLE.Linear
  return {
    ...row,
    angleLabel: row.angle === 'start' ? 'Start angle' : 'Angle',
    svg: row.exports.includes('svg'),
    moot: !!context.fixedShape,
  }
}

// The Pro features a Free account can reach. Pressing one runs the feature's own
// Pro prompt (`gate` names it) instead of the control being drawn disabled.
export const PRO_FEATURES = {
  use: { gate: 'gradient-guided' },
  base: { gate: 'gradient-guided' },
  tints: { gate: 'gradient-stop-tints' },
  fillImage: { gate: 'gradient-fill-image' },
  galleryEdit: { gate: 'gradient-gallery-edit' },
}

/** What a press on a Pro control does: 'apply' for Pro, 'prompt' for Free. */
export function pressOutcome(feature, isPro) {
  if (!PRO_FEATURES[feature]) return 'apply'
  return isPro ? 'apply' : 'prompt'
}
