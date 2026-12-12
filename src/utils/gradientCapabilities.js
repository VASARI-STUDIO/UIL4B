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
  mesh: { gate: 'gradient-mesh' },
  grain: { gate: 'gradient-grain' },
  pngScale: { gate: 'gradient-png-scale' },
  fillStyle: { gate: 'gradient-fill-style' },
}

/** What a press on a Pro control does: 'apply' for Pro, 'prompt' for Free. */
export function pressOutcome(feature, isPro) {
  if (!PRO_FEATURES[feature]) return 'apply'
  return isPro ? 'apply' : 'prompt'
}

// ── The use-first model ────────────────────────────────────────────────────
// A gradient state here is { type: 'linear' | 'radial' | 'conic' | 'mesh', ... }
// with lower-case types, stops as { id, c, p, a } and mesh points as { id, c, x, y }.
// TYPE_CAPS says what each type can do; USES says where the gradient is going and
// narrows the types, the stop count and the controls shown. `capsFor(type, use)`
// merges the two into the one row a panel renders from.

export const TYPES = ['linear', 'radial', 'conic', 'mesh']
export const TYPE_NAMES = { linear: 'Linear', radial: 'Radial', conic: 'Conic', mesh: 'Mesh' }

/** Rail stops run 2 to 8 and a mesh holds 3 to 5 colour points. */
export const STOP_LIMITS = { min: 2, max: 8 }
export const POINT_LIMITS = { min: 3, max: 5 }

// `rail` stops sit on a rail, `points` are colour points on the canvas. `angle` is
// false or the label of the angle control. `blend` is 'both' (Perceived or
// Standard) or 'perceived' (Mesh is always Perceived). `css` is the label of the
// copy-CSS action.
const TYPE_CAPS = {
  linear: { rail: true, points: false, angle: 'Angle', centre: false, shape: false, reach: false, softness: false, blend: 'both', grain: true, css: 'Copy CSS', tailwind: true, cssVar: true, svg: true, png: true },
  radial: { rail: true, points: false, angle: false, centre: true, shape: true, reach: true, softness: false, blend: 'both', grain: true, css: 'Copy CSS', tailwind: true, cssVar: true, svg: true, png: true },
  conic: { rail: true, points: false, angle: 'Start angle', centre: true, shape: false, reach: false, softness: false, blend: 'both', grain: true, css: 'Copy CSS', tailwind: true, cssVar: true, svg: false, png: true },
  mesh: { rail: false, points: true, angle: false, centre: false, shape: false, reach: false, softness: true, blend: 'perceived', grain: true, css: 'Close match', tailwind: false, cssVar: true, svg: false, png: true },
}

export const USE_ORDER = ['hero', 'app', 'post', 'icon', 'wall', 'css']

// `types` is in the order the type control lists them. `ctl` names the controls the
// use shows (a control the type cannot do is dropped even if named). `sets` are the
// preset groups: a string for a named set or { title, names } for a hand-picked
// row. `start` is the preset a use opens on. `exp` is the use's default export and
// the one in its panel footer. `px` is the scene's own pixel size.
export const USES = {
  hero: { name: 'Website hero', blurb: 'CSS for a page header', types: ['linear', 'radial'], maxStops: 8, ctl: ['type', 'angle', 'centre', 'textSide', 'contrast', 'grain', 'keep'], sets: ['palette', 'Surfaces', 'Australian light'], start: 'Kelp', ratio: '16 / 9', exp: { def: 'css', foot: 'css' }, px: [1920, 1080] },
  app: { name: 'App screen', blurb: 'An app header wash, as a CSS variable', types: ['linear'], maxStops: 8, ctl: ['angle', 'wash', 'contrast', 'keep'], sets: ['palette', 'Surfaces', { title: 'Built for a job', names: ['Scrim', 'Sheen'] }], start: 'Verdigris', ratio: '16 / 10', exp: { def: 'cssvar', foot: 'cssvar' }, px: [1920, 1200] },
  post: { name: 'Social post', blurb: 'PNG for a feed, 1080 x 1350', types: ['linear', 'radial', 'mesh'], maxStops: 8, ctl: ['type', 'angle', 'centre', 'softness', 'ratio', 'headline', 'contrast', 'grain', 'keep'], sets: ['palette', 'Australian light', 'Mesh'], start: 'Ochre dusk', ratio: '4 / 5', exp: { def: 'png', foot: 'png' }, px: [1080, 1350] },
  icon: { name: 'App icon', blurb: 'PNG for a store listing, 1024 x 1024', types: ['linear', 'radial'], maxStops: 3, ctl: ['type', 'angle', 'centre', 'mark', 'contrast', 'keep'], sets: ['palette', { title: 'Icon starts', names: ['Wattle', 'Ochre dusk', 'Kelp', 'Oxblood', 'Brick and lime icon'] }], start: 'Wattle', ratio: '1 / 1', exp: { def: 'png', foot: 'png' }, px: [1024, 1024] },
  wall: { name: 'Wallpaper', blurb: 'PNG for a phone, 1170 x 2532', types: ['mesh', 'linear', 'radial'], maxStops: 8, ctl: ['type', 'angle', 'centre', 'softness', 'grain', 'keep'], sets: ['palette', 'Mesh', { title: 'Australian light', names: ['Ghost gum', 'Kelp'] }], start: 'Billabong', ratio: '16 / 10', exp: { def: 'png', foot: 'png' }, px: [1170, 2532] },
  css: { name: 'CSS only', blurb: 'Code for any gradient: CSS, variable, Tailwind', types: ['linear', 'radial', 'conic', 'mesh'], maxStops: 8, ctl: ['type', 'angle', 'centre', 'shape', 'reach', 'softness', 'blend', 'keep'], sets: ['palette', 'Surfaces', 'Australian light', 'Mesh', 'job'], start: 'Spinifex', ratio: '16 / 9', exp: { def: 'css', foot: 'css' }, px: [1920, 1080] },
}

/** The PNG sizes a use offers, as [width, height, label]; the first is the panel footer's. */
export const PNG_SIZES = {
  hero: [[1920, 1080, 'Desktop']],
  app: [[1170, 2532, 'Phone screen']],
  post: [[1080, 1350, 'Feed post, 4:5'], [1080, 1080, 'Square post']],
  icon: [[1024, 1024, 'App icon']],
  wall: [[1170, 2532, 'Phone wallpaper'], [1920, 1080, 'Desktop wallpaper']],
  css: [[1920, 1080, 'Desktop']],
}

const FOOTER_LABELS = { css: 'Copy CSS', cssvar: 'Copy CSS variable' }

/**
 * The merged capability row for a type inside a use. An unknown type reads as
 * linear and an unknown use as CSS only.
 * `allowed` is false when the use does not take the type (Mesh behind text in a
 * hero); `coerceType` moves a state off it. Control keys are booleans, except
 * `angle` (false or its label), `blend` (false, 'both' or 'perceived') and
 * `stops` / `points` (a { min, max } or null). `footer` is the use's one export.
 */
export function capsFor(type, use) {
  const t = TYPE_CAPS[type] ? type : 'linear'
  const useId = USES[use] ? use : 'css'
  const row = TYPE_CAPS[t]
  const u = USES[useId]
  const shows = (key) => u.ctl.includes(key)
  const footId = u.exp.foot
  const [w, h] = PNG_SIZES[useId][0]
  return {
    type: t,
    use: useId,
    allowed: u.types.includes(t),
    types: u.types,
    stops: row.rail ? { min: STOP_LIMITS.min, max: Math.min(STOP_LIMITS.max, u.maxStops) } : null,
    points: row.points ? { ...POINT_LIMITS } : null,
    angle: shows('angle') ? row.angle : false,
    centre: shows('centre') && row.centre,
    shape: shows('shape') && row.shape,
    reach: shows('reach') && row.reach,
    softness: shows('softness') && row.softness,
    blend: shows('blend') ? row.blend : false,
    grain: shows('grain') && row.grain,
    typePicker: shows('type') && u.types.length > 1,
    textSide: shows('textSide'),
    wash: shows('wash'),
    headline: shows('headline'),
    mark: shows('mark'),
    ratio: shows('ratio'),
    contrast: shows('contrast'),
    keep: shows('keep'),
    exports: { cssLabel: row.css, cssVar: row.cssVar, tailwind: row.tailwind, svg: row.svg, png: row.png },
    footer: { id: footId, label: footId === 'png' ? `Download PNG ${w} x ${h}` : FOOTER_LABELS[footId] },
    sets: u.sets,
    start: u.start,
    px: u.px,
  }
}

/** The type a state moves to when its use does not take it: Linear when the use has it, else the use's first type. */
export function coerceType(type, use) {
  const u = USES[use] || USES.css
  if (u.types.includes(type)) return type
  return u.types.includes('linear') ? 'linear' : u.types[0]
}
