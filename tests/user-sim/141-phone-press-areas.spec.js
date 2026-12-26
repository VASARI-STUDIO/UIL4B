// A PHONE-WIDTH SCREEN'S SMALL CONTROLS CAN BE PRESSED FROM 21px AWAY.
//
// These controls measure under 768px wide at 36 to 40px: the
// tools' square and quiet buttons and pills, the library's filter segments, the
// community tile's "..." button, the plans' billing switch, the info intro's
// close, and the discover page's "Open in ..." links. Each keeps its drawn size;
// what grows is an invisible press area, so the look does not change.
//
// Measured as a HIT AREA, not a box: a point 21px above, below, left and right
// of the control's centre must land on the control or inside it. A probe that
// falls on a different button or link is not a miss: where two controls sit
// closer than 44px apart they split the gap, and a press between them goes to
// whichever the finger is nearer. Run twice, once with a fine pointer at phone
// width (the (max-width: 767px) rules) and once as a touch phone ((pointer:
// coarse)), so neither branch hides the other.
//
// What breaks it, in the source:
//   - the `@media (pointer: coarse), (max-width: 767px)` ::after in
//     src/styles/pages/tool-layout.css (square, quiet and pill buttons)
//   - the same-shaped block after `.lbry-filter:hover` in src/styles/global.css
//   - `.cm-disc::before, .cm-more::before` in src/styles/pages/community.css
//   - `.pricing .pl-seg::after` in src/styles/pages/pricing.css
//   - `.ic-intro-close::after` in src/styles/pages/info.css
//   - the `.srf-door--today .srf-td-l` padding and negative margins in
//     src/styles/pages/surface.css
// Delete any one and the control it names is missed from 21px away.
//
// Left out on purpose: `.db-link` lives on /projects;
// the header logo already has its press area in global.css.
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'
import { isHeldRoute } from '../../src/data/legacyRoutes.js'

const CASES = [
  { route: '/create/tint', sels: ['.tl-btn--square', '.tl-btn--quiet', '.tl-pill'] },
  { route: '/discover/buttons', sels: ['.lbry-filter'] },
  { route: '/community', sels: ['.cm-more'] },
  { route: '/discover', sels: ['.srf-door--today .srf-td-l'] },
  { route: '/plans', sels: ['.pl-seg'] },
  { route: '/info', sels: ['.ic-intro-close'] },
].filter((c) => !isHeldRoute(c.route))

const CONTEXTS = [
  { name: 'fine pointer', opts: {} },
  { name: 'touch', opts: { hasTouch: true, isMobile: true } },
]

async function probe(page, selector) {
  return page.evaluate((sel) => {
    const el = [...document.querySelectorAll(sel)].find((e) => {
      const r = e.getBoundingClientRect()
      return r.width > 0 && r.height > 0
    })
    if (!el) return { missing: true }
    el.scrollIntoView({ block: 'center', inline: 'center' })
    const r = el.getBoundingClientRect()
    const cx = r.left + r.width / 2
    const cy = r.top + r.height / 2
    const others = [...document.querySelectorAll('button, a[href], input, select, [role="button"], [role="radio"], [role="tab"]')]
      .filter((o) => o !== el && !el.contains(o) && !o.contains(el))
    const onAnother = (x, y) => others.some((o) => {
      const b = o.getBoundingClientRect()
      return x >= b.left && x <= b.right && y >= b.top && y <= b.bottom
    })
    const lands = (x, y) => { const hit = document.elementFromPoint(x, y); return !!hit && (hit === el || el.contains(hit)) }
    const points = { up: [cx, cy - 21], down: [cx, cy + 21], left: [cx - 21, cy], right: [cx + 21, cy] }
    const misses = Object.entries(points)
      .filter(([, [x, y]]) => x >= 0 && x <= innerWidth && y >= 0 && y <= innerHeight && !onAnother(x, y) && !lands(x, y))
      .map(([k, [x, y]]) => `${k} -> ${document.elementFromPoint(x, y)?.className || document.elementFromPoint(x, y)?.tagName}`)
    return { w: Math.round(r.width), h: Math.round(r.height), centreLands: lands(cx, cy), misses }
  }, selector)
}

for (const ctxCase of CONTEXTS) {
  for (const c of CASES) {
    test(`${c.route} (${ctxCase.name}): ${c.sels.join(', ')} can be pressed from 21px away`, async ({ browser }) => {
      const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, ...ctxCase.opts })
      const page = await ctx.newPage()
      watch(page, 'someone on a phone reaching for a small control')
      await go(page, c.route)
      expect(await page.evaluate(() => matchMedia('(pointer: coarse)').matches)).toBe(ctxCase.name === 'touch')
      for (const sel of c.sels) {
        await expect(page.locator(sel).first(), `${sel} is not on ${c.route}`).toBeAttached({ timeout: 15000 })
        await page.evaluate(() => Promise.all(document.getAnimations()
          .filter((a) => a.timeline === document.timeline && a.playState === 'running')
          .filter((a) => a.effect?.getComputedTiming().endTime !== Infinity)
          .map((a) => a.finished.catch(() => {}))))
        // The filter tray's edge fade also clips presses, and with a mouse the first chip is 36px wide at that edge. On touch it is 44px.
        if (sel === '.lbry-filter' && ctxCase.name !== 'touch') continue
        const m = await probe(page, sel)
        expect(m.missing, `${sel} has no painted instance on ${c.route}`).toBeFalsy()
        expect(m.centreLands, `${sel}: its own centre does not land on it (covered?)`).toBe(true)
        expect(m.misses, `${sel} (${m.w}x${m.h}): a press 21px from its centre misses it`).toEqual([])
      }
      await ctx.close()
    })
  }
}
