// THE ONE SCREEN'S MOVEMENT, as plain sums: where it stands for a given amount of scroll. No React and
// no DOM, so it can be tested on its own (tests/unit/home-move.test.js). useMove.js applies it.
//
// Five parts, in px: the bookmark names run into the app card, the card grows into the dashboard, the
// dashboard rests, the whole dashboard slides aside and opens Palette once it is there, and then each of
// the other tools comes up over the last one, with a rest after each. The scroll picks a rest, and the change between two rests is played through in time, so no stop is a half-way one.

export const HEAD = 52 // the screen's own bar
export const TOOL_H = 600 // a tool's frame (home-try.css)
const RUN = 480
const GROW = [480, 940]
const SLIDE = [1240, 1800]
const FIRST_REST = 100
const TURN = 260
const REST = 400

const clamp = (v) => Math.min(1, Math.max(0, v))
const part = (v, [from, to]) => clamp((v - from) / (to - from))
const ease = (t) => t * t * (3 - 2 * t)
const mix = (a, b, t) => a + (b - a) * t

/** Where the dashboard rests, and where each tool does. */
export const DASH_AT = GROW[1] + 120
const turnAt = (i) => SLIDE[1] + FIRST_REST + (i - 1) * (TURN + REST)
export const toolAt = (i) => (i ? turnAt(i) + TURN + 80 : SLIDE[1] + 80)
export const travelFor = (count) => turnAt(count - 1) + TURN + REST

/** The rest a scroll position stands for: the names, the app they ran into, the dashboard, each tool. */
export function settled(y, count) {
  if (y < 140) return 0
  if (y < 640) return RUN
  if (y < SLIDE[0]) return DASH_AT
  let i = 0
  while (i + 1 < count && y >= turnAt(i + 1) + TURN / 2) i++
  return toolAt(i)
}

// The changes between the rests: where each starts and ends, and how long it takes.
const changes = (count) => [[0, RUN, 900], [...GROW, 620], [...SLIDE, 1100], ...Array.from({ length: count - 1 }, (_, i) => [turnAt(i + 1), turnAt(i + 1) + TURN, 440])]

/** Where the move stands `ms` after it stood at `y`, on its way to `goal`. Several changes at once go quicker. */
export function towards(y, goal, ms, count) {
  const on = goal > y
  const ahead = changes(count).filter(([from, to]) => (on ? to > y && from < goal : from < y && to > goal))
  if (!ahead.length) return goal
  const [from, to, time] = on ? ahead[0] : ahead.at(-1)
  const pace = (to - from) / time * (1 + (ahead.length - 1) * 1.5) * ms
  const next = on ? Math.max(y, from) + pace : Math.min(y, to) - pace
  if (on ? next < to : next > from) return next
  return ahead.length > 1 ? (on ? to : from) : goal
}

/** The three places the screen stands, in the stage's own px. `card` is the app card's size, `top` the
 *  stage's distance below the top of the held box, `room` that box's height. */
export function places({ width, room, top, card, stageH, dashH = Infinity, wide, above = 124 }) {
  const start = { x: (width - card.w) / 2, y: (stageH - card.h) / 2, w: card.w, h: card.h }
  const dw = Math.min(1180, width)
  const dh = Math.min(dashH + HEAD, room - above - 24)
  const dash = { x: (width - dw) / 2, y: above - top + Math.max(0, (room - above - 24 - dh) / 2), w: dw, h: dh }
  const full = HEAD + TOOL_H
  const k = Math.min(1, (room - 32) / full)
  const tw = wide ? width * .55 : Math.min(688, width)
  const tool = {
    x: wide ? width - tw : (width - tw) / 2,
    y: (wide ? (room - full * k) / 2 : room - 24 - full * k) - top,
    w: tw,
    h: full * k,
  }
  return { start, dash, tool, k, above }
}

const between = (a, b, t) => ({ x: mix(a.x, b.x, t), y: mix(a.y, b.y, t), w: mix(a.w, b.w, t), h: mix(a.h, b.h, t) })

/** Everything that moves, `y` px into the scroll. */
export function frameAt(y, { start, dash, tool, k }, count) {
  const grow = ease(part(y, GROW))
  // The dashboard travels whole, keeping its shape. Only once it stands aside does it open Palette.
  const gone = part(y, SLIDE)
  const slide = ease(clamp(gone / 0.64))
  const open = clamp((gone - 0.64) / 0.36)
  const box = between(start, dash, grow)
  if (slide > 0) {
    const w = mix(dash.w, tool.w, slide)
    const h = Math.min(mix(dash.h, tool.h, slide), HEAD * mix(1, k, slide) + (dash.h - HEAD) * w / dash.w)
    // It goes aside first and moves down after, so the heading beside it is never covered.
    const down = ease(clamp((slide - 0.6) / 0.4))
    const tall = ease(clamp(open / 0.52))
    Object.assign(box, { x: mix(dash.x, tool.x, slide), y: mix(dash.y, mix(tool.y + (tool.h - h) / 2, tool.y, tall), down), w, h: mix(h, tool.h, tall) })
  }
  const s = box.w / dash.w
  // Palette is laid out once, at its last size, and comes up as the last of the dashboard goes, so the screen is never empty.
  const pane = { y: HEAD * k, scale: k, w: tool.w / k, h: TOOL_H, show: clamp((open - 0.4) / 0.34) }
  const turns = Array.from({ length: count }, (_, i) => (i ? ease(part(y, [turnAt(i), turnAt(i) + TURN])) : 1))
  let at = 0
  turns.forEach((t, i) => { if (t >= 0.5) at = i })
  return {
    run: part(y, [40, RUN]),
    names: y < RUN,
    grow,
    slide,
    box,
    bar: mix(1, k, slide),
    dashScale: s,
    // One is gone before the other comes, so the two are never seen through each other.
    card: 1 - clamp(grow / 0.12),
    dash: Math.min(clamp((grow - 0.12) / 0.2), 1 - clamp((open - 0.14) / 0.42)),
    bye: 1 - clamp((grow - 0.05) / 0.35),
    hello: clamp((grow - 0.45) / 0.4),
    // The heading goes across above the screen, then down beside it once the way is clear.
    across: ease(clamp(slide / 0.55)),
    down: ease(clamp((slide - 0.6) / 0.4)),
    side: clamp((open - 0.6) / 0.4),
    pane,
    turns,
    at,
    phase: grow < 0.6 ? 'names' : open < 0.5 ? 'dash' : 'tools',
  }
}
