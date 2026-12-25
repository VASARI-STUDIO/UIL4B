import { useSyncExternalStore } from 'react'

// WHICH HERO LOOP THE VIEWPORT GETS. One size mounts; the others never do, so
// only the visible loop runs and the page ships one loop's markup. The widths
// and the fixed frame each size draws at are the contract with home-hero.css
// (`.hh-slot[data-size]`), which reserves the same box before the loop module
// arrives so the hero does not move when it does.
//
//   large   1440 and up, and 1050 tall or more   1296 x 600
//   wide    1200 and up otherwise                1136 x 460   (zoomed to the window's height by the stylesheet)
//   tablet  768 to 1199        704 x 620   (zoomed in steps by the stylesheet)
//   phone   under 768          358 x 330 at 390 x 664; fills the first screen's room at every size

export const LOOP_SIZES = Object.freeze({
  large: Object.freeze({ width: 1296, height: 600 }),
  wide: Object.freeze({ width: 1136, height: 460 }),
  tablet: Object.freeze({ width: 704, height: 620 }),
  phone: Object.freeze({ width: 358, height: 330 }),
})

/** The frame's inline size. A phone's has none: the stylesheet fits it between the page's two bars. */
export function loopFrame(size) {
  if (size === 'phone') return undefined
  const { width, height } = LOOP_SIZES[size] || LOOP_SIZES.wide
  return { width, height }
}

// Widest first: the first breakpoint the viewport reaches wins.
const BREAKPOINTS = Object.freeze([
  ['large', 1440, 1050],
  ['wide', 1200],
  ['tablet', 768],
])
// The large loop needs a tall window too, or it runs off the first screen; a shorter one gets the wide loop.
const query = (min, tall) => `(min-width: ${min}px)${tall ? ` and (min-height: ${tall}px)` : ''}`

/** The size for a viewport in CSS pixels. */
export function loopSizeFor(width, height = Infinity) {
  for (const [size, min, tall = 0] of BREAKPOINTS) {
    if (width >= min && height >= tall) return size
  }
  return 'phone'
}

function currentSize() {
  if (typeof window === 'undefined' || !window.matchMedia) return 'wide'
  for (const [size, min, tall] of BREAKPOINTS) {
    if (window.matchMedia(query(min, tall)).matches) return size
  }
  return 'phone'
}

function subscribe(onChange) {
  if (typeof window === 'undefined' || !window.matchMedia) return () => {}
  const lists = BREAKPOINTS.map(([, min, tall]) => window.matchMedia(query(min, tall)))
  lists.forEach((list) => list.addEventListener('change', onChange))
  return () => lists.forEach((list) => list.removeEventListener('change', onChange))
}

/** The loop size for the current viewport, re-read when a breakpoint is crossed. */
export function useLoopSize() {
  return useSyncExternalStore(subscribe, currentSize, () => 'wide')
}
