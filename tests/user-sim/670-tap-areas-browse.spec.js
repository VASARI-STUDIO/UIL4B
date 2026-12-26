// EVERY CONTROL ON THE BROWSING PAGES CAN BE PRESSED ON A 44px AREA.
//
// Community (hub, a piece, a maker), Discover (the index and its filtered
// galleries) and Credits, on a touch phone at 390. Each control is measured as
// a hit area rather than a box: a point 21px above, below, left and right of
// its centre must land on it. A point that lands on a neighbour is a miss, so
// two areas cannot share the gap. Its own drawn edges must also land on it, so
// a neighbour's invisible pad cannot cover it.
//
// Left out: the site header and tab bar (not these pages' own), and links set
// inside a sentence, which are sized by the line of text.
//
// MUTATION: delete the "Phone press areas" block at the end of community.css
// and the back link and maker links are reported.
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'
import { isHeldRoute } from '../../src/data/legacyRoutes.js'
import { SHOWCASE_PIECES } from '../../src/data/communityShowcase.js'

const piece = SHOWCASE_PIECES[0]
const ROUTES = [
  '/community', `/community/${piece.id}`, `/u/${piece.maker}`, '/credits',
  '/discover', '/discover/palettes', '/discover/gradients', '/discover/buttons',
].filter((route) => !isHeldRoute(route))

test.use({ viewport: { width: 390, height: 664 }, hasTouch: true, isMobile: true })

async function misses(page) {
  return page.evaluate(async () => {
    const SKIP = 'header, .pill-nav, .pillnav, .phone-tabs, .pnav-tabs, .skip-link, .toast'
    const SEL = 'button, a[href], input:not([type="hidden"]), select, textarea, summary, [role="button"], [role="radio"], [role="tab"]'
    const out = []
    for (const el of document.querySelectorAll(SEL)) {
      if (el.closest(SKIP) || el.disabled || el.tabIndex < 0 && el.getAttribute('aria-hidden') === 'true') continue
      const style = getComputedStyle(el)
      if (!el.checkVisibility() || style.visibility === 'hidden' || style.pointerEvents === 'none') continue
      if (style.display === 'inline' && el.closest('p, li') && el.closest('p, li').textContent.trim() !== el.textContent.trim()) continue
      el.scrollIntoView({ block: 'center', inline: 'center', behavior: 'instant' })
      const r = el.getClientRects()[0]
      if (!r || r.width < 2 || r.height < 2) continue
      const cx = r.left + r.width / 2
      const cy = r.top + r.height / 2
      const label = el.labels?.[0]
      const lands = (x, y) => {
        const hit = document.elementFromPoint(x, y)
        return !!hit && (hit === el || el.contains(hit) || !!label && label.contains(hit))
      }
      const points = {
        up: [cx, cy - 21], down: [cx, cy + 21], left: [cx - 21, cy], right: [cx + 21, cy],
        'own top': [cx, r.top + 2], 'own bottom': [cx, r.bottom - 2], 'own left': [r.left + 2, cy], 'own right': [r.right - 2, cy],
      }
      const bad = Object.entries(points).filter(([, [x, y]]) => !lands(x, y)).map(([k, [x, y]]) => {
        const h = document.elementFromPoint(x, y)
        return `${k}>${h ? (h.getAttribute('class') || h.tagName).split(' ')[0] : 'off'}`
      })
      if (bad.length) {
        const name = (el.getAttribute('aria-label') || el.textContent || el.getAttribute('placeholder') || '').trim().slice(0, 30)
        out.push(`${el.tagName.toLowerCase()}.${(el.getAttribute('class') || '').split(' ').join('.')} "${name}" ${Math.round(r.width)}x${Math.round(r.height)} ${bad.join(' ')}`)
      }
    }
    return out
  })
}

for (const route of ROUTES) {
  test(`${route}: every control has its own 44px press area`, async ({ page }) => {
    watch(page, 'someone browsing on a phone')
    await go(page, route)
    await page.waitForLoadState('networkidle')
    await expect(page.locator('h1').first()).toBeVisible()
    await page.evaluate(() => Promise.all(document.getAnimations()
      .filter((a) => a.timeline === document.timeline && a.effect?.getComputedTiming().endTime !== Infinity)
      .map((a) => a.finished.catch(() => {}))))
    expect([...new Set(await misses(page))]).toEqual([])
  })
}
