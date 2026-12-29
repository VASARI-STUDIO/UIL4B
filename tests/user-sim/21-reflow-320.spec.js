// Nothing may be clipped out of reach at 320px (WCAG 1.4.10, Reflow).
//
// ─────────────────────────────────────────────────────────────────────────────
// WHY THIS IS ABOUT REACHABILITY, NOT WIDTH
// ─────────────────────────────────────────────────────────────────────────────
// `body { overflow-x: clip }` is set site-wide. That is a deliberate choice —
// it stops a stray wide element giving the whole page a horizontal scrollbar —
// but it has a sharp edge: anything wider than the viewport is silently CUT
// OFF rather than scrolled to. Content does not look broken, it just is not
// there.
//
// So "is it wider than the viewport" is the wrong question. Plenty of things
// legitimately are — a chip row, a code block, a wide table — and they are fine
// because they sit in their own scroller. The question is whether a person can
// REACH it. This sweep only reports an element that overflows the viewport AND
// has no scrollable ancestor.
//
// What it caught (2026-08-11 site audit, P2), all three from the same family
// of mistake — a flex item that refuses to shrink:
//
//   /create/palette      .plb-col-tools at right:367 vs a 315px viewport. Lock,
//                       copy and delete on every colour were simply unreachable.
//   /discover/prompts   .pl-add-btn — "Submit prompt", the primary CTA — at
//                       right:535. Entirely off screen.
//   /create/type-scale          .tsc-row-text at 1328px inside a 247px row. The rule
//                       already asked for an ellipsis; `min-width: auto` on the
//                       parent flex item meant it never applied.
import { test, expect } from './base.js'
import { go, watch, signIn } from './helpers.js'
import { openTypeScalePreview } from './type-scale-view.js'

// 320px is the narrowest viewport WCAG 1.4.10 requires (it is 400px CSS at
// 400% zoom). Chromium reports ~315px of client width after the scrollbar.
const NARROW = { width: 320, height: 800 }

const ROUTES = [
  '/',
  '/create/palette',
  '/create/type-scale',
  '/create/icons',
  '/plans',
  '/create/font-pair',
  '/create/aspect-ratio',
]

/**
 * Every element that overflows the viewport with no scrollable ancestor.
 *
 * Returns descriptors rather than a bare count so a failure names the element,
 * which is the difference between a finding someone can act on and one that
 * starts another investigation.
 */
async function unreachable(page) {
  return page.evaluate(() => {
    const vw = document.documentElement.clientWidth
    const hasScrollableAncestor = (el) => {
      let n = el.parentElement
      while (n && n !== document.body) {
        const cs = getComputedStyle(n)
        if ((cs.overflowX === 'auto' || cs.overflowX === 'scroll') && n.scrollWidth > n.clientWidth + 1) return true
        n = n.parentElement
      }
      return false
    }
    const out = []
    for (const el of document.querySelectorAll('body *')) {
      const r = el.getBoundingClientRect()
      if (r.width === 0 || r.height === 0) continue
      // 1px of tolerance for sub-pixel rounding.
      if (r.right <= vw + 1) continue
      if (hasScrollableAncestor(el)) continue

      // Visually-hidden text. `.sr-only` is a 1x1 box with its own
      // `overflow:hidden` and `clip:rect(0,0,0,0)`, so a wide child inside it is
      // clipped by the parent and never reaches the page — verified by setting
      // body's overflow-x to visible and confirming the document still does not
      // scroll sideways. A screen reader reads it regardless of geometry, so it
      // is not "content clipped out of reach" in any sense 1.4.10 means.
      if (el.closest('.sr-only')) continue
      // The same pattern under another class name (a 1px, overflow-hidden, clipped box, as the icon
      // toolbar's icon-only labels use): a wide child inside it is clipped by that parent.
      let hiddenBox = false
      for (let n = el.parentElement; n && n !== document.body; n = n.parentElement) {
        const b = n.getBoundingClientRect()
        if (b.width <= 2 && b.height <= 2 && getComputedStyle(n).overflow !== 'visible') { hiddenBox = true; break }
      }
      if (hiddenBox) continue

      // Decorative-only nodes: aria-hidden with no text of their own. The
      // homepage's `.system-cta-beams i` are animated light beams that
      // deliberately extend past the fold. 1.4.10 is about content, and these
      // carry none — clipping them is the intended effect.
      if (el.closest('[aria-hidden="true"]') && !(el.textContent || '').trim()) continue

      const cls = (el.className || '').toString().split(' ').filter(Boolean).slice(0, 2).join('.')
      out.push(`${el.tagName.toLowerCase()}${cls ? `.${cls}` : ''} → right:${Math.round(r.right)} (viewport ${vw})`)
    }
    return [...new Set(out)]
  })
}

test.describe('reflow at 320px', () => {
  for (const route of ROUTES) {
    test(`${route} keeps every element reachable`, async ({ page }) => {
      await page.setViewportSize(NARROW)
      watch(page, 'a visitor on a small phone')
      await go(page, route)
      // Fonts and lazy panels settle late, and a specimen measured mid-load is
      // measured at the wrong size. Bounded so a slow third party costs seconds
      // rather than the run.
      await page.waitForLoadState('networkidle', { timeout: 5000 }).catch(() => {})

      const clipped = await unreachable(page)
      expect(clipped, `clipped out of reach on ${route}:\n  ${clipped.join('\n  ')}`).toEqual([])
    })
  }

  test('the type scale preview wraps its text without shrinking the type', async ({ page }) => {
    // The distinction that makes this fix correct rather than convenient: a
    // type-scale tool that shrinks its own specimens to fit is lying about the
    // scale it exists to demonstrate. Wrapping the sentence is fine; changing
    // the size is not. The specimens are in the preview dialog.
    await page.setViewportSize(NARROW)
    watch(page, 'a designer checking a type scale on a phone')
    await go(page, '/create/type-scale')
    const dialog = await openTypeScalePreview(page)
    // Waiting for the specimens with a locator, not an evaluate() straight after
    // opening: an empty list would pass a "nothing is cut" check by measuring nothing.
    await expect(dialog.locator('.tsd-t[data-step]').first()).toBeAttached()

    const steps = await dialog.locator('.tsd-t[data-step]').evaluateAll((els) => els.map((el) => ({
      step: el.dataset.step,
      size: parseFloat(getComputedStyle(el).fontSize),
      cut: el.scrollWidth - el.clientWidth,
    })))
    expect(steps.length, 'the scene sets its steps').toBeGreaterThan(4)
    // Hand-checked sizes: the base step is the 15px anchor and nothing is smaller; the
    // largest is 32.11px. Every text block of a step is set at that step's size, never a shrunk one.
    const sizes = {}
    for (const s of steps) (sizes[s.step] ||= new Set()).add(s.size)
    for (const [step, set] of Object.entries(sizes)) expect([...set], `${step} is set at one size everywhere`).toHaveLength(1)
    expect([...sizes.base], 'the base step is the 15px anchor').toEqual([15])
    expect(Math.min(...steps.map((s) => s.size)), 'nothing opens smaller than the base').toBe(15)
    expect(Math.max(...steps.map((s) => s.size)), 'the largest step is still rendered at its real size').toBeCloseTo(32.11, 1)
    for (const s of steps) expect(s.cut, `a ${s.step} block is cut sideways`).toBeLessThanOrEqual(1)
  })

  test('the palette row keeps its controls at a usable target size', async ({ page }) => {
    await page.setViewportSize(NARROW)
    watch(page, 'a designer editing a palette on a phone')
    await go(page, '/create/palette')
    // A row shows two tools, the lock and the colour's actions; Edit, Move and
    // Remove are in the actions menu. They are asserted absent from the row and
    // reachable in the menu: nothing a person needs is lost at this width.
    await expect(page.locator('.pal-col [data-pal="more"]').first()).toBeVisible()
    const tools = await page.evaluate(() => [...document.querySelectorAll('.pal-col .pal-top button')]
      .filter((t) => t.offsetParent !== null)
      .map((t) => {
        const r = t.getBoundingClientRect()
        const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)
        return { name: t.getAttribute('aria-label'), w: Math.round(r.width), h: Math.round(r.height), right: Math.round(r.right), takesPress: !!hit && t.contains(hit) }
      }))
    for (const label of [/^Edit Primary$/, /^Move left/, /^Remove /]) {
      await expect(page.getByRole('button', { name: label }), `${label} is not exposed on a phone`).toHaveCount(0)
    }
    expect(tools.length, 'every row has its lock and its actions').toBe(10)
    const vw = await page.evaluate(() => document.documentElement.clientWidth)
    for (const t of tools) {
      expect(t.takesPress, `${t.name} takes a press`).toBe(true)
      expect(t.right, 'every tool is on screen').toBeLessThanOrEqual(vw + 1)
      expect(Math.min(t.w, t.h), `a tool is ${t.w}x${t.h}, under the 24px minimum`).toBeGreaterThanOrEqual(24)
    }

    // Open every colour's menu and check it is on screen horizontally and offers
    // Edit, Move and Remove (the first colour cannot move up, the last cannot move down). A menu clipped past the viewport edge, or one missing an item,
    // would be those actions lost at 320px, not moved.
    const cols = page.locator('.pal-col')
    const count = await cols.count()
    expect(count, 'the five palette columns render').toBe(5)
    const menu = page.locator('.pal-menu--colour')
    for (let i = 0; i < count; i++) {
      const more = cols.nth(i).locator('[data-pal="more"]')
      await more.scrollIntoViewIfNeeded()
      await more.click()
      await expect(menu, `swatch ${i + 1}: the menu opens`).toBeVisible()
      const names = (await menu.getByRole('menuitem').allTextContents()).map(s => s.trim())
      expect(names, `swatch ${i + 1}: Edit is in the menu`).toContain('Edit colour')
      expect(names, `swatch ${i + 1}: Remove is in the menu`).toContain('Remove')
      await expect(menu.getByRole('menuitem', { name: 'Move up' }), `swatch ${i + 1}: Move up works unless it is the first`)[i > 0 ? 'toBeEnabled' : 'toBeDisabled']()
      await expect(menu.getByRole('menuitem', { name: 'Move down' }), `swatch ${i + 1}: Move down works unless it is the last`)[i < count - 1 ? 'toBeEnabled' : 'toBeDisabled']()
      const box = await menu.boundingBox()
      expect(box.x, `swatch ${i + 1}: the menu starts on screen`).toBeGreaterThanOrEqual(-1)
      expect(box.x + box.width, `swatch ${i + 1}: the menu ends on screen`).toBeLessThanOrEqual(vw + 1)
      await page.keyboard.press('Escape')
      await expect(menu, `swatch ${i + 1}: Escape closes the menu`).toBeHidden()
    }
  })

  // parked: only an admin can open /discover/prompts, so this phone signs in as one.
  test('the prompt library CTA is on screen and tappable', async ({ page }) => {
    await page.setViewportSize(NARROW)
    watch(page, 'a designer submitting a prompt from a phone')
    await signIn(page, { admin: true })
    await go(page, '/discover/prompts')

    const cta = page.locator('.pl-add-btn')
    await expect(cta).toBeVisible()
    await expect(cta).toBeInViewport()
    const box = await cta.boundingBox()
    expect(box.height, 'the CTA is comfortably tappable').toBeGreaterThanOrEqual(24)
  })
})
