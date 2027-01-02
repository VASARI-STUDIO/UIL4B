// The Big Tuesday paint: sceneVars() plus what the pizza shop's post adds. Pure, so the touches test can run it.
//   --bt-cover / --bt-cover-ink   the logo slide: Primary, moved to a neutral when it reads as the Secondary slice on it
//   --bt-field / --bt-field-ink   the big slice and the menu slide: Secondary
//   --bt-slice                    the big slice: Secondary, or Accent where Secondary would read as a hole in a dark slide
//   --bt-card / --bt-card-ink     the deal card and the ring round the shop's picture: Accent
//   --bt-photo                    the name over the oven: the first palette colour pale and clear enough to stand out there, else white
//   --bt-rest                     the other slices: the slide's ink, or white or a softer ink when the big slice would blend in with them
//   --bt-dot                      the big slice's toppings: the slide's colour, or its ink when that fades on the slice
//   --bt-edge                     the big slice's outline: its own colour, or the ink when it would fade into the logo slide
//   --bt-crust                    the lone slice's outline on Secondary: its own colour, or the slide's ink when the two are close
//   --bt-seed                     its toppings: Secondary, or the slide's ink when that fades on the slice
//   --bt-heart                    the pressed heart: the first palette colour that shows on the frame, else the frame's ink
// Deep is the ink on every slide it is dark enough for.
import { contrastRatio } from '../../../../utils/colors.js'
import { inkOnField } from '../../../../utils/palettePreviewRoles.js'
import { sceneVars } from '../sceneVars.js'
import { apartFrom } from '../lowtide/lowtideVars.js'

/** The oven photograph under its shade, at its lightest where the name sits. */
const OVEN = '#4A2A18'

/** How far a colour is from grey, 0 to 1. */
function vivid(hex) {
  const n = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
  return (Math.max(...n) - Math.min(...n)) / Math.max(1, ...n)
}

/** The post's own frame, light and dark (bigtuesday.css paints the same two). */
export const SHELL = { light: { ground: '#ffffff', ink: '#16181c' }, dark: { ground: '#101113', ink: '#f3f4f5' } }

/** The fills that touch: the big Tuesday slice sits on the logo slide. */
export function bigTuesdayTouches(roles) {
  return [{ id: 'cover-slice', ...apartFrom(roles.primary, [roles.secondary], roles), front: roles.secondary }]
}

/** Deep on `fill` when it is truly dark and reads well there (a vivid Deep on a vivid field shimmers), else the plain ink. */
function inkOn(fill, on, roles) {
  if (contrastRatio(roles.deep, fill) >= 4.5 && contrastRatio(roles.deep, '#FFFFFF') >= 10) return roles.deep
  return inkOnField(fill, { text: roles.text, canvas: roles.canvas, on }).hex
}

/** The other slices: `ink`, unless the big slice `field` is about as light. Then white, else `ink` let down into `cover`, always 3:1 on the slide. */
function restOf(cover, ink, field) {
  const shows = (c) => contrastRatio(c, cover) >= 3 && contrastRatio(c, field) >= 1.6
  if (shows(ink)) return ink
  const parts = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
  const [a, b] = [parts(ink), parts(cover)]
  const softer = [0.75, 0.65, 0.55, 0.45].map((k) => '#' + a.map((n, i) => Math.round(n * k + b[i] * (1 - k)).toString(16).padStart(2, '0')).join(''))
  return ['#FFFFFF', ...softer].find(shows) || ink
}

/** The paint pieces, worked out once. */
export function bigTuesdayPaint(roles) {
  const [cover] = bigTuesdayTouches(roles)
  // A greyish or olive name goes muddy over the photograph, so it needs real colour as well as contrast.
  const photoRole = ['secondary', 'accent', 'primary'].find((r) => contrastRatio(roles[r], OVEN) >= 6 && (vivid(roles[r]) >= 0.35 || contrastRatio(roles[r], OVEN) >= 10))
  // The big slice is Secondary, unless that is a darker dark on a dark slide and reads as a hole: then Accent, if it shows.
  const hole = contrastRatio(cover.back, '#000000') < 2.5 && contrastRatio(roles.secondary, '#000000') < contrastRatio(cover.back, '#000000')
  const sliceRole = hole && contrastRatio(roles.accent, cover.back) >= 2 ? 'accent' : 'secondary'
  const slice = roles[sliceRole]
  const coverInk = inkOn(cover.back, cover.moved ? undefined : roles.onPrimary, roles)
  return {
    cover: cover.back,
    coverInk,
    slice,
    sliceRole,
    rest: restOf(cover.back, coverInk, slice),
    dot: contrastRatio(cover.back, slice) >= 1.6 ? cover.back : coverInk,
    field: roles.secondary,
    fieldInk: inkOn(roles.secondary, roles.onSecondary, roles),
    card: roles.accent,
    cardInk: inkOn(roles.accent, roles.onAccent, roles),
    photo: photoRole ? roles[photoRole] : '#FFFFFF',
    photoRole,
    edge: contrastRatio(slice, cover.back) >= 3 ? slice : coverInk,
  }
}

/** @param {object} roles from derivePaletteRoles @param {string[]} [extras] @param {'light'|'dark'} [theme] the frame's */
export function bigTuesdayVars(roles, extras = [], theme = 'light') {
  const p = bigTuesdayPaint(roles)
  const shell = SHELL[theme] || SHELL.light
  return {
    ...sceneVars(roles, extras),
    '--bt-cover': p.cover,
    '--bt-cover-ink': p.coverInk,
    '--bt-slice': p.slice,
    '--bt-rest': p.rest,
    '--bt-dot': p.dot,
    '--bt-field': p.field,
    '--bt-field-ink': p.fieldInk,
    '--bt-card': p.card,
    '--bt-card-ink': p.cardInk,
    '--bt-photo': p.photo,
    '--bt-edge': p.edge,
    '--bt-crust': contrastRatio(p.cover, p.field) >= 1.6 ? p.cover : p.fieldInk,
    '--bt-seed': contrastRatio(p.cover, p.field) >= 1.6 ? p.field : p.fieldInk,
    '--bt-heart': [roles.primary, roles.secondary, roles.accent].find((c) => contrastRatio(c, shell.ground) >= 3) || shell.ink,
  }
}

/** What the post paints for each role, with the ink it sets there, for the legend chips. */
export function paintedFills(roles) {
  const p = bigTuesdayPaint(roles)
  return { primary: p.cover, secondary: p.field, accent: p.card, deep: p.coverInk, ink: { primary: p.coverInk, secondary: p.fieldInk, accent: p.cardInk }, also: p.photoRole ? { [p.photoRole]: 'name' } : undefined }
}
