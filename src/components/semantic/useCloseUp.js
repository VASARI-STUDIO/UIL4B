import { useLayoutEffect, useRef } from 'react'

// Where each colour does its main job in the sample shop.
const PLACE = { error: '.sc-order-error', warning: '.sc-stock', success: '.sc-shipment', info: '.sc-deliveries' }
const NOTICE = 560
const EDGE = 40
const TOP = 8
const MOST = 2.15

export const stillMotion = () => {
  const asked = document.documentElement.dataset.reducedMotion
  return asked === 'true' || (asked !== 'false' && window.matchMedia('(prefers-reduced-motion: reduce)').matches)
}
const ease = (t) => (t < .5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2)
const mix = (a, b, t) => a + (b - a) * t
const within = (low, value, high) => Math.max(low, Math.min(high, value))

/**
 * Moves the view of the shop into one colour's message, across to the next, and back out.
 * The browser redraws the words at each size: nothing here may ask for its own layer
 * (will-change, translateZ, a CSS transition on transform), or it stretches a picture and blurs.
 */
export default function useCloseUp(role) {
  const view = useRef(null)
  const page = useRef(null)
  const at = useRef({ s: 1, x: 0, y: 0, w: 0, role: null })
  useLayoutEffect(() => {
    const frameEl = view.current
    const el = page.current
    const notice = el.querySelector(PLACE.info)
    const full = () => el.clientWidth - parseFloat(getComputedStyle(el).paddingLeft) - parseFloat(getComputedStyle(el).paddingRight)
    const ratio = window.devicePixelRatio || 1
    const whole = (v) => Math.round(v * ratio) / ratio
    const draw = (c) => {
      at.current = c
      const rest = c.s === 1 && !c.x && !c.y
      el.style.transform = rest ? '' : `translate(${whole(c.x)}px, ${whole(c.y)}px) scale(${c.s})`
      notice.style.maxWidth = c.w && c.w < full() ? `${c.w}px` : ''
    }
    const aim = () => {
      if (!role) return { s: 1, x: 0, y: 0, w: full(), role }
      const w = role === 'info' && !document.documentElement.hasAttribute('data-large-text') ? Math.min(NOTICE, Math.max(280, full() * .7)) : full()
      const kept = at.current
      draw({ s: 1, x: 0, y: 0, w, role })
      const o = el.getBoundingClientRect()
      const message = el.querySelector(PLACE[role])
      const r = message.getBoundingClientRect()
      const title = message.querySelector('.sc-message-copy b').getBoundingClientRect().bottom - o.top
      const box = { x: r.left - o.left, y: r.top - o.top, w: r.width, h: r.height }
      const long = el.scrollHeight
      draw(kept)
      const W = frameEl.clientWidth
      const H = frameEl.clientHeight
      const s = within(1, Math.min((W - EDGE * 2) / box.w, (H - EDGE * 2) / box.h), MOST)
      // A message taller than the view starts at its top, or as much lower as it takes to show the title, which wears the colour.
      const y = Math.min(Math.max(TOP, (H - box.h * s) / 2) - box.y * s, H - TOP - title * s)
      // Never past the edge of the shop, so no empty ground shows beside it.
      return { s, w, role, x: within(Math.min(0, W - o.width * s), W / 2 - (box.x + box.w / 2) * s, 0), y: within(Math.min(0, H - long * s), y, 0) }
    }
    const from = { ...at.current, y: at.current.y - frameEl.scrollTop, w: at.current.w || full() }
    if (role) frameEl.dataset.close = ''
    else delete frameEl.dataset.close
    for (const [name, place] of Object.entries(PLACE)) el.querySelector(place).toggleAttribute('data-in-view', name === role)
    frameEl.scrollTop = 0
    const settle = () => { const to = aim(); if (role) frameEl.dataset.close = to.s < 1.2 ? 'near' : 'far'; draw(to); delete frameEl.dataset.moving }
    if (role) frameEl.dataset.close = aim().s < 1.2 ? 'near' : 'far'
    let frame = 0
    if (from.role === role || stillMotion()) settle()
    else {
      frameEl.dataset.moving = ''
      draw(from)
      let to = aim()
      const start = performance.now()
      const time = from.role && role ? 640 : role ? 560 : 480
      const W = frameEl.clientWidth / 2
      const H = frameEl.clientHeight / 2
      const mid = (c) => [(W - c.x) / c.s, (H - c.y) / c.s]
      const step = (now) => {
        const t = within(0, (now - start) / time, 1)
        if (t === 1) { frame = 0; settle(); return }
        const k = ease(t)
        to = aim()
        const [ax, ay] = mid(from)
        const [bx, by] = mid(to)
        // Between two colours the view draws back a little, so you see where it is going.
        const dip = from.role && role ? 1 - Math.sin(Math.PI * k) * .3 : 1
        const s = Math.max(Math.min(from.s, to.s, 1), mix(from.s, to.s, k) * dip)
        draw({ s, x: W - mix(ax, bx, k) * s, y: H - mix(ay, by, k) * s, w: mix(from.w, to.w, k), role })
        frame = requestAnimationFrame(step)
      }
      frame = requestAnimationFrame(step)
    }
    const size = new ResizeObserver(() => { if (!frame) settle() })
    // The shop's own parts too: the table settles a frame after it is first drawn, which moves the messages beside it.
    for (const part of [frameEl, ...el.children]) size.observe(part)
    return () => { size.disconnect(); cancelAnimationFrame(frame) }
  }, [role])
  return [view, page]
}
