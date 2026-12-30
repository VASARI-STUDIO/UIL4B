// Outline-only buttons draw a rotating colour-band outline on hover (where a
// pointer can hover) and while pressed. Filled buttons never do. Reduced
// motion keeps the ring still; a tap on a touch screen never leaves it on.
// Keyboard focus draws the one ink outline and the colour band on top (the band also shows on :focus-visible since nav PR 4).
//
// Read off the ring itself: the ::before opacity and animation name, in the
// real app, on the Gradient toolbar (a quiet ToolButton beside the
// accent Save) and on Settings (a default .btn).
import { test, expect } from './base.js'
import { go, watch, expectRendered, signIn } from './helpers.js'

const ring = (loc) => loc.evaluate((el) => {
  const cs = getComputedStyle(el, '::before')
  const box = el.getBoundingClientRect()
  return { opacity: Number(cs.opacity), animation: cs.animationName, width: cs.getPropertyValue('--chroma-w').trim(), angle: cs.getPropertyValue('--chroma-angle').trim(), content: cs.content, w: box.width, h: box.height, x: box.x, y: box.y }
})

async function openTool(page) {
  await go(page, '/create/gradient')
  await expectRendered(page, '/create/gradient')
  await expect(page.locator('.tl .is-measuring')).toHaveCount(0)
  return page.locator('.tl')
}

test.describe('the chromatic outline', () => {
  test('an outline button rings on hover without moving; a filled one does not', async ({ page }) => {
    watch(page, 'a designer pointing at the toolbar')
    const bar = await openTool(page)
    const quiet = bar.locator('.tl-btn--quiet:visible').first()
    const accent = page.locator('.tl .tl-btn--accent:visible').first()
    await expect(quiet).toBeVisible()
    await expect(accent).toBeVisible()

    const rest = await ring(quiet)
    expect(rest.opacity, 'the ring shows at rest').toBe(0)
    await quiet.hover()
    await expect.poll(async () => (await ring(quiet)).opacity).toBeCloseTo(0.92, 2)
    const on = await ring(quiet)
    // It turns once and holds: no animation, 1.5px thick (from .5px at rest), at 140deg.
    expect(rest.width, 'the ring starts at .5px').toBe('0.5px')
    await expect.poll(async () => (await ring(quiet)).width).toBe('1.5px')
    expect(on.animation).toBe('none')
    await expect.poll(async () => (await ring(quiet)).angle).toBe('140deg')
    expect([on.w, on.h, on.x, on.y], 'hovering moved or resized the button').toEqual([rest.w, rest.h, rest.x, rest.y])

    await accent.hover()
    await page.waitForTimeout(300)
    const filled = await ring(accent)
    expect(filled.content === 'none' || filled.opacity === 0, 'a filled button drew the ring').toBe(true)
  })

  test('keyboard focus draws the ink outline and the colour band', async ({ page }) => {
    watch(page, 'a keyboard user tabbing through Settings')
    await signIn(page, { plan: 'free' })
    await go(page, '/settings')
    await expectRendered(page, '/settings')
    const btn = page.locator('.stg .btn:not(.btn-accent):visible').first()
    await expect(btn).toBeVisible()
    await btn.focus()
    await page.keyboard.press('Shift+Tab')
    await page.keyboard.press('Tab')
    await expect(btn).toBeFocused()
    const focus = await btn.evaluate((el) => {
      const probe = document.createElement('span')
      probe.style.color = 'var(--focus-ink)'
      el.parentElement.append(probe)
      const ink = getComputedStyle(probe).color
      probe.remove()
      const cs = getComputedStyle(el)
      return { ink, color: cs.outlineColor, width: cs.outlineWidth, style: cs.outlineStyle, visible: el.matches(':focus-visible') }
    })
    expect(focus.visible, 'focus-visible').toBe(true)
    expect([focus.style, focus.width, focus.color]).toEqual(['solid', '2px', focus.ink])
    await expect.poll(async () => (await ring(btn)).opacity, 'keyboard focus draws the colour band too (nav PR 4)').toBeGreaterThan(0.9)
  })

  test('reduced motion keeps the ring still', async ({ browser }) => {
    const context = await browser.newContext({ reducedMotion: 'reduce', viewport: { width: 1440, height: 900 } })
    const page = await context.newPage()
    watch(page, 'a designer who asked for less motion')
    const bar = await openTool(page)
    const quiet = bar.locator('.tl-btn--quiet:visible').first()
    await quiet.hover()
    await expect.poll(async () => (await ring(quiet)).opacity).toBeCloseTo(0.92, 2)
    expect((await ring(quiet)).animation).toBe('none')
    expect((await ring(quiet)).width, 'the still ring is 1.5px').toBe('1.5px')
    await context.close()
  })

  test('a tap on a touch screen leaves no ring behind', async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })
    const page = await context.newPage()
    watch(page, 'a phone user tapping a toolbar button')
    // Gradient's only quiet button on a phone leaves the page, so this uses one that stays.
    await go(page, '/create/font-pair')
    await expectRendered(page, '/create/font-pair')
    const btn = page.locator('.tl').getByRole('button', { name: 'More', exact: true })
    await expect(btn).toBeVisible()
    // A tap leaves the touch point over the button; on a touch screen that
    // must not count as hover.
    await btn.tap()
    await expect(btn, 'still on the page after the tap').toBeVisible()
    // The :active ring fades out over 280ms once the finger lifts; wait for it to settle at 0,
    // which a hover ring stuck on by the touch point never would.
    await expect.poll(async () => (await ring(btn)).opacity, { message: 'the hover ring showed on a touch screen' }).toBe(0)
    await context.close()
  })
})
