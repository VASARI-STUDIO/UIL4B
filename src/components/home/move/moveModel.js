// THE ONE SCREEN'S MOVEMENT, as plain sums: where it stands for a given amount of scroll. No React and
// no DOM, so it can be tested on its own (tests/unit/home-move.test.js). useMove.js applies it.
//
// Four parts, in px: the bookmark names run into the app card, the card grows into the dashboard, the whole
// dashboard slides aside and opens Palette once it is there, and then each of the other tools comes up over
// the last one. One turn of a wheel (100px) never carries a part past, and four always bring the next.
// A change that would look broken half way (`swaps`) plays through in time instead, so no stop shows half of
// two things.

export const HEAD = 52 // the screen's own bar
export const TOOL_H = 600 // a tool's frame (home-try.css)
const RUN = 160
const GROW = [200, 500]
const SLIDE = [560, 780]
// The scroll that sets the names off, and then the dashboard. It opens to nearly full size at once, and the
// scroll after that brings it the last of the way, so it never stands small. SLIDE_GO is how far into the slide
// the scroll is when the dashboard goes aside.
const NAMES_GO = 60
const GROW_GO = 260
const SLIDE_GO = 40
const OPENED = GROW[0] + (GROW[1] - GROW[0]) * .82
const FIRST_REST = 130
const TURN = 140
const REST = 240
const ASIDE = 0.64 // how far into the slide the dashboard stands in its place
const THERE = SLIDE[0] + (SLIDE[1] - SLIDE[0]) * ASIDE

const clamp = (v) => Math.min(1, Math.max(0, v))
const part = (v, [from, to]) => clamp((v - from) / (to - from))
const ease = (t) => t * t * (3 - 2 * t)
const mix = (a, b, t) => a + (b - a) * t

/** Where the dashboard rests, and where each tool does. */
export const DASH_AT = GROW[1] + 10
const turnAt = (i) => SLIDE[1] + FIRST_REST + (i - 1) * (TURN + REST)
export const toolAt = (i) => (i ? turnAt(i) + TURN : SLIDE[1]) + 30
export const travelFor = (count) => turnAt(count - 1) + TURN + REST

/** The rest a scroll position stands for: the names, the app they ran into, the dashboard, each tool. */
export function settled(y, count) {
  if (y < NAMES_GO) return 0
  if (y < GROW_GO) return RUN
  if (y < SLIDE[0] + SLIDE_GO) return DASH_AT
  let i = 0
  while (i + 1 < count && y >= turnAt(i + 1) + TURN / 2) i++
  return toolAt(i)
}

// The dashboard aside for Palette, and one tool for the next: where each starts and ends, and how much scroll
// into it sets it off.
const swaps = (count) => [[...SLIDE, SLIDE_GO], ...Array.from({ length: count - 1 }, (_, i) => [turnAt(i + 1), turnAt(i + 1) + TURN, TURN / 2])]

/** Where the move goes for a scroll position: there exactly, or to one end of a swap. */
export function follow(y, count) {
  if (y < NAMES_GO) return 0
  if (y < GROW_GO) return RUN
  if (y < GROW[1]) return mix(OPENED, GROW[1], part(y, [GROW_GO, GROW[1]]))
  const swap = swaps(count).find(([from, to]) => y > from && y < to)
  if (!swap) return y
  return y < swap[0] + swap[2] ? swap[0] : swap[1]
}

/** How much of the scroll given to the tool on show has gone by, for the line beside its name. */
export function through(y, count) {
  const starts = Array.from({ length: count }, (_, i) => (i ? turnAt(i) + TURN / 2 : SLIDE[0] + SLIDE_GO))
  const i = Math.max(0, starts.findLastIndex((from) => y >= from))
  return clamp((y - starts[i]) / ((starts[i + 1] ?? travelFor(count)) - starts[i]))
}

// The changes: where each starts and ends, and the least time it takes however fast the scroll went.
const changes = (count) => [[0, RUN, 480], [...GROW, 520], [SLIDE[0], THERE, 480], [THERE, SLIDE[1], 460], ...Array.from({ length: count - 1 }, (_, i) => [turnAt(i + 1), turnAt(i + 1) + TURN, 440])]

/** Where the move stands `ms` after it stood at `y`, on its way to `goal`. Several changes at once go quicker. */
export function towards(y, goal, ms, count) {
  const on = goal > y
  const ahead = changes(count).filter(([from, to]) => (on ? to > y && from < goal : from < y && to > goal))
  if (!ahead.length) return goal
  const [from, to, time] = on ? ahead[0] : ahead.at(-1)
  const pace = (to - from) / time * (1 + (ahead.length - 1) * 1.5) * ms
  const next = on ? Math.min(goal, Math.max(y, from) + pace) : Math.max(goal, Math.min(y, to) - pace)
  if (next === goal) return goal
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
  const slide = ease(clamp(gone / ASIDE))
  const open = clamp((gone - ASIDE) / (1 - ASIDE))
  const box = between(start, dash, grow)
  if (grow > 0 && slide === 0) {
    // The panel closes up to the dashboard inside it, so no empty strip shows below while it is small.
    const fits = HEAD + (dash.h - HEAD) * box.w / dash.w
    const h = mix(box.h, fits, ease(clamp(grow / 0.32)))
    box.y += (box.h - h) / 2
    box.h = h
  }
  if (slide > 0) {
    const w = mix(dash.w, tool.w, slide)
    const h = Math.min(mix(dash.h, tool.h, slide), HEAD * mix(1, k, slide) + (dash.h - HEAD) * w / dash.w)
    // It goes aside first and moves down after.
    const down = ease(clamp((slide - 0.6) / 0.4))
    const tall = ease(clamp(open / 0.52))
    Object.assign(box, { x: mix(dash.x, tool.x, slide), y: mix(dash.y, mix(tool.y + (tool.h - h) / 2, tool.y, tall), down), w, h: mix(h, tool.h, tall) })
  }
  const s = box.w / dash.w
  // Palette is laid out once, at its last size, and comes up over the dashboard as each tool does over the last.
  const up = ease(clamp((open - 0.08) / 0.92))
  const pane = { y: mix(box.h, HEAD * k, up), scale: k, w: tool.w / k, h: TOOL_H, show: open > 0 ? 1 : 0 }
  const turns = Array.from({ length: count }, (_, i) => (i ? ease(part(y, [turnAt(i), turnAt(i) + TURN])) : 1))
  let at = 0
  turns.forEach((t, i) => { if (t >= 0.5) at = i })
  return {
    run: part(y, [0, RUN]),
    names: y < RUN,
    grow,
    slide,
    box,
    bar: mix(1, k, slide),
    dashScale: s,
    // One is gone before the other comes, so the two are never seen through each other.
    card: 1 - clamp(grow / 0.12),
    dash: up === 1 ? 0 : clamp((grow - 0.12) / 0.2),
    bye: 1 - clamp((grow - 0.03) / 0.15),
    // The dashboard's heading stays where it is and goes as the dashboard sets off.
    hello: Math.min(clamp((grow - 0.2) / 0.12), 1 - clamp(gone / 0.2)),
    side: clamp((open - 0.6) / 0.4),
    pane,
    turns,
    at,
    phase: grow < 0.6 ? 'names' : open < 0.5 ? 'dash' : 'tools',
  }
}
