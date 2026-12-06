// Cross-fade the stage when a preset or Random changes the look: each painted
// layer is cloned in place with its old paint, then the clone fades out over
// the new paint underneath. Call it before the state change renders.

const FADE_MS = 320

export const prefersReducedMotion = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches

export function crossfade(root) {
  if (!root || prefersReducedMotion()) return
  root.querySelectorAll('.gu-bg:not(.gu-old),.gu-wash:not(.gu-old)').forEach((el) => {
    const old = el.cloneNode(false)
    old.classList.add('gu-old')
    el.after(old)
    requestAnimationFrame(() => requestAnimationFrame(() => old.classList.add('gu-gone')))
    setTimeout(() => old.remove(), FADE_MS)
  })
}
