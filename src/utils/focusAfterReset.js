// A "nothing matches" reset removes its own button, which drops focus to <body>.

/**
 * Call from the reset's click, with two selectors that are on the page before
 * and after it. A mouse or keyboard press goes on to the search `field`. A touch
 * press goes to `landing` (the results count or heading) without scrolling, so
 * the phone keyboard stays shut.
 */
export function focusAfterReset(event, { field, landing }) {
  const pointer = event?.nativeEvent?.pointerType
  // A click with no pointer type: detail 0 is the keyboard, else ask the screen.
  const touch = pointer
    ? pointer !== 'mouse'
    : Boolean(event?.detail) && window.matchMedia('(pointer: coarse)').matches
  const target = document.querySelector(touch ? landing : field)
  if (!target) return
  if (touch && !target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1')
  target.focus({ preventScroll: touch })
}
