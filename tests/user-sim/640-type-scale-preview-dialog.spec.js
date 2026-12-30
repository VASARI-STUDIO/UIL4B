// The Type Scale preview dialog: the Preview button opens it, the scenes switch by tab and arrow,
// Check sizes draws size marks, pinning a step outlines its lines, "Not used here" is a plain footer line (in the Sizes sheet on a phone),
// Escape gives focus back, and at every screen the dialog fits (only the stage may scroll) while
// the page behind it does not scroll.
//
// MUTATIONS (each should turn the named test red):
//   scenes          drop role="tab" from the rail buttons, or move a scene: the scene-order test fails
//   check sizes     draw `.tsd-mk` at rest, or at under 12 px on screen: the Check sizes tests fail
//   pin             hide `.ps-ring`, or show `.ps-rtag`: the pin test fails
//   not used here   render the line as a `.ps-lg` chip or make it focusable: the plain-line test fails
//   footer note     let `.ps-fnote` wrap or show on a phone, or drop it from the Sizes sheet: the footer-note tests fail
//   pin and check   let a pin turn the check on (pinSetsCheck back to true): the pin-with-check-off test fails
//   More below      show the cue for under 24 px of hidden overflow: the Order tracking cue test fails
//   fit             give `.tsd-card` a min-height taller than the screen, or let the page scroll again at 1366x768
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'
import { closeTypeScalePreview, openTypeScalePreview, settleTypeScaleView } from './type-scale-view.js'

const ROUTE = '/create/type-scale'
const SCENES = [/^Kettlebird/, /Landing hero/, /Editorial article/, /Docs page/, /Order tracking/]
const SCREENS = [
  { width: 390, height: 844 },
  { width: 768, height: 1024 },
  { width: 1024, height: 768 },
  { width: 1366, height: 768 },
  { width: 1440, height: 900 },
]

test.describe('Type Scale preview dialog', () => {
  test.use({ viewport: { width: 1440, height: 900 } })

  test('Preview opens a modal dialog on the first scene', async ({ page }) => {
    watch(page, 'someone opening the Type Scale preview')
    await go(page, ROUTE)
    await settleTypeScaleView(page)
    await expect(page.getByRole('dialog', { name: 'Type scale preview' }), 'shut until Preview is pressed').toHaveCount(0)
    const dialog = await openTypeScalePreview(page)
    await expect(dialog).toHaveAttribute('aria-modal', 'true')
    await expect(dialog.getByRole('tab', { name: /^Kettlebird/ })).toHaveAttribute('aria-selected', 'true')
  })

  test('the scenes are tabs in a "Previews" tablist, in rail order, and the arrows move between them', async ({ page }) => {
    watch(page, 'keyboard visitor switching scenes')
    await go(page, ROUTE)
    const dialog = await openTypeScalePreview(page)
    const tabs = dialog.getByRole('tablist', { name: 'Previews' }).getByRole('tab')
    await expect(tabs).toHaveText(SCENES)
    await tabs.first().focus()
    for (let i = 1; i < SCENES.length; i += 1) {
      await page.keyboard.press('ArrowDown')
      await expect(tabs.nth(i), `ArrowDown moves to scene ${i + 1}`).toBeFocused()
      await expect(tabs.nth(i)).toHaveAttribute('aria-selected', 'true')
    }
    // Clicking a tab switches the scene too.
    await tabs.nth(1).click()
    await expect(tabs.nth(1)).toHaveAttribute('aria-selected', 'true')
    await expect(tabs.nth(3)).toHaveAttribute('aria-selected', 'false')
  })

  test('Check sizes is off at rest, and on it draws size marks no smaller than 12px on screen', async ({ page }) => {
    watch(page, 'someone checking sizes')
    await go(page, ROUTE)
    const dialog = await openTypeScalePreview(page)
    const scene = dialog.locator('.tsd-scene')
    const toggle = dialog.getByRole('button', { name: 'Check sizes' })
    await expect(toggle).toHaveAttribute('aria-pressed', 'false')
    await expect(scene).toHaveAttribute('data-marks', 'off')
    await expect(dialog.locator('.tsd-mk:visible'), 'no marks at rest').toHaveCount(0)

    await toggle.click()
    await expect(toggle).toHaveAttribute('aria-pressed', 'true')
    await expect(scene).toHaveAttribute('data-marks', 'on')
    const marks = dialog.locator('.tsd-mk:visible')
    expect(await marks.count(), 'marks are drawn').toBeGreaterThan(0)
    // The stage may scale the scene to fit; what counts is the size a person sees.
    const onScreen = await dialog.locator('.tsd-mk').evaluateAll((els) => els.filter((el) => el.getBoundingClientRect().width > 0).map((el) => {
      const vp = el.closest('.tp-viewport')
      const scale = vp ? parseFloat(vp.dataset.fitScale || '1') : 1
      return parseFloat(getComputedStyle(el).fontSize) * scale
    }))
    expect(onScreen.length, 'some marks were measured').toBeGreaterThan(0)
    for (const px of onScreen) expect(px, 'a mark is at least 12px on screen').toBeGreaterThanOrEqual(11.5)

    await toggle.click()
    await expect(scene).toHaveAttribute('data-marks', 'off')
  })

  test('pinning a step outlines its lines with .ps-ring and shows no visible tag', async ({ page }) => {
    watch(page, 'someone pinning a step')
    await go(page, ROUTE)
    const dialog = await openTypeScalePreview(page)
    const chip = dialog.locator('.ps-lg').first()
    await expect(chip).toHaveAttribute('aria-pressed', 'false')
    await expect(dialog.locator('.ps-ring'), 'no outline at rest').toHaveCount(0)
    await chip.click()
    await expect(chip).toHaveAttribute('aria-pressed', 'true')
    await expect(dialog.locator('.ps-ring').first(), 'the pinned step is outlined').toBeVisible()
    // The tag is hidden by CSS, so nothing is announced twice or covers the text.
    for (const tag of await dialog.locator('.ps-rtag').all()) await expect(tag).toBeHidden()
    await chip.click()
    await expect(chip).toHaveAttribute('aria-pressed', 'false')
    await expect(dialog.locator('.ps-ring'), 'the outline goes with the pin').toHaveCount(0)
  })

  test('a pinned low element keeps its ring on it, as the stage scrolls on its own and by hand', async ({ page }) => {
    watch(page, 'someone pinning a step that sits below the fold, then scrolling')
    await page.setViewportSize({ width: 1440, height: 900 })
    await go(page, ROUTE)
    const dialog = await openTypeScalePreview(page)
    const stage = dialog.locator('.tp-stage').first()
    // Kettlebird's section heading sits below the fold: the second legend chip.
    const chip = dialog.locator('.ps-lg:visible').nth(1)
    const step = (await chip.textContent()).trim().split(/\s+/)[0]
    const el = dialog.locator(`.tsd-t[data-step="${step}"]`)
    const clearance = await stage.evaluate((s, sel) => {
      const target = [...s.querySelectorAll(sel)].map((e) => e.getBoundingClientRect().top)
      return Math.min(...target) - s.getBoundingClientRect().bottom
    }, `.tsd-t[data-step="${step}"]`)
    expect(clearance, `the ${step} text starts below the visible stage, so pinning it has to scroll`).toBeGreaterThan(0)
    // Does the ring box overlap the box of any text set in the pinned step?
    const ringOnText = () => dialog.evaluate((root, sel) => {
      const ring = root.querySelector('.ps-ring')
      if (!ring) return false
      const r = ring.getBoundingClientRect()
      return [...root.querySelectorAll(sel)].some((e) => {
        const b = e.getBoundingClientRect()
        return b.width > 0 && r.left < b.right && r.right > b.left && r.top < b.bottom && r.bottom > b.top
      })
    }, `.tsd-t[data-step="${step}"]`)
    await chip.click()
    await expect(chip).toHaveAttribute('aria-pressed', 'true')
    await expect.poll(() => stage.evaluate((s) => s.scrollTop), 'pinning brought the low text into view').toBeGreaterThan(0)
    // The pin scrolls smoothly: judge the ring once the stage has stopped moving, not on its first frame.
    const top = () => stage.evaluate((s) => s.scrollTop)
    await expect.poll(async () => { const a = await top(); await page.waitForTimeout(250); return a === await top() }, 'the pin scroll settles').toBe(true)
    await expect.poll(ringOnText, 'the ring is on the text after the pin scrolled the stage').toBe(true)
    await expect(el.first()).toBeVisible()
    // By hand: a 250px move is more than the ring is tall, so a ring left where it was would miss the text.
    await stage.evaluate((s) => { s.scrollTop -= 250 })
    await expect.poll(ringOnText, 'the ring follows the text after a hand scroll').toBe(true)
  })

  test('"Not used here" is a plain line: not a legend chip and not a tab stop', async ({ page }) => {
    watch(page, 'someone reading which steps a scene leaves out')
    await go(page, ROUTE)
    const dialog = await openTypeScalePreview(page)
    const tabs = dialog.getByRole('tablist', { name: 'Previews' }).getByRole('tab')
    let seen = 0
    for (let i = 0; i < SCENES.length; i += 1) {
      await tabs.nth(i).click()
      await expect(tabs.nth(i)).toHaveAttribute('aria-selected', 'true')
      const note = dialog.locator('.tsd-note-un')
      if (await note.count() === 0) continue
      seen += 1
      await expect(note).toContainText('Not used here:')
      const facts = await note.evaluate((el) => ({
        inChip: !!el.closest('.ps-lg'),
        focusable: el.tabIndex >= 0 || !!el.closest('button, a') || !!el.querySelector('button, a, [tabindex]:not([tabindex="-1"])'),
      }))
      expect(facts.inChip, 'it is not inside a legend chip').toBe(false)
      expect(facts.focusable, 'nothing in it takes focus').toBe(false)
      await expect(dialog.locator('.ps-lg').filter({ hasText: 'Not used here' }), 'no chip says it').toHaveCount(0)
    }
    expect(seen, 'at least one scene leaves a step out').toBeGreaterThan(0)
  })

  test('the footer note sits on one line after the trace at 1440, and the trace keeps its text width at 1024', async ({ page }) => {
    watch(page, 'someone reading the footer of the Type Scale preview')
    await go(page, ROUTE)
    const dialog = await openTypeScalePreview(page)
    const tabs = dialog.getByRole('tablist', { name: 'Previews' }).getByRole('tab')
    // Find a scene that leaves a step out: the note is its footer line.
    let found = false
    for (let i = 0; i < SCENES.length && !found; i += 1) {
      await tabs.nth(i).click()
      await expect(tabs.nth(i)).toHaveAttribute('aria-selected', 'true')
      found = (await dialog.locator('.ps-fnote').count()) > 0
    }
    expect(found, 'some scene has a footer note').toBe(true)
    const note = dialog.locator('.ps-fnote')
    await expect(note).toBeVisible()
    await expect(note).toContainText('Not used here:')
    const lines = await note.evaluate((el) => {
      const trace = el.closest('.ps-foot')?.querySelector('.ps-trace')
      const cs = getComputedStyle(el)
      return {
        h: el.getBoundingClientRect().height,
        lh: parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.5,
        after: !!trace && !!(trace.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING),
      }
    })
    expect(lines.h, 'the note is one line tall').toBeLessThan(lines.lh * 1.6)
    expect(lines.after, 'the note comes after the trace').toBe(true)

    // Trace a step at 1024: the note may be cut with an ellipsis, but the trace text must stay whole.
    await page.setViewportSize({ width: 1024, height: 768 })
    // At 1024 the legend row can fold every chip into its "+N more" button, so open that when no chip shows.
    if (!(await dialog.locator('.ps-lg:visible').count())) await dialog.locator('button.ps-more').click()
    await dialog.locator('.ps-lg:visible').first().click()
    const trace = dialog.locator('.ps-foot .ps-trace')
    await expect(trace).toContainText(/used in \d+ places?/)
    const fit = await trace.evaluate((el) => ({ client: el.clientWidth, scroll: el.scrollWidth }))
    expect(fit.client, `the trace (${fit.client}px) shows all its text (${fit.scroll}px)`).toBeGreaterThanOrEqual(fit.scroll)
  })

  test('pinning a step with Check sizes off leaves the check off, and the ring and the footer count show', async ({ page }) => {
    watch(page, 'someone pinning a step without the check')
    await go(page, ROUTE)
    const dialog = await openTypeScalePreview(page)
    const toggle = dialog.getByRole('button', { name: 'Check sizes' })
    await expect(toggle).toHaveAttribute('aria-pressed', 'false')
    await dialog.locator('.ps-lg').first().click()
    await expect(dialog.locator('.ps-ring').first(), 'the ring shows').toBeVisible()
    await expect(dialog.locator('.ps-foot .ps-trace'), 'the footer count shows').toContainText(/used in \d+ places?/)
    await expect(toggle, 'a pin does not turn the check on').toHaveAttribute('aria-pressed', 'false')
    await expect(dialog.locator('.tsd-scene')).toHaveAttribute('data-marks', 'off')
    await expect(dialog.locator('.tsd-mk:visible')).toHaveCount(0)
  })

  test('on Order tracking the "More below" cue stays away when the hidden overflow is under 24px', async ({ page }) => {
    watch(page, 'someone opening the Order tracking scene')
    await go(page, ROUTE)
    const dialog = await openTypeScalePreview(page)
    const tab = dialog.getByRole('tab', { name: /Order tracking/ })
    await tab.click()
    await expect(tab).toHaveAttribute('aria-selected', 'true')
    const stage = dialog.locator('.tp-stage').first()
    await expect(stage).toBeVisible()
    const hidden = () => stage.evaluate((el) => Math.round((el.scrollHeight - el.clientHeight) * 100) / 100)
    // Let the fit settle: the overflow reading has to hold still before it is judged.
    await expect.poll(async () => { const a = await hidden(); await page.waitForTimeout(150); return a === await hidden() }).toBe(true)
    const overflow = await hidden()
    const cue = dialog.locator('.tp-more')
    if (overflow < 24) {
      await expect(cue, `${overflow}px of overflow is padding, not content`).toHaveCount(0)
    } else {
      await expect(cue, `${overflow}px of overflow is real content, so the cue shows`).toHaveCount(1)
    }
  })

  test('on Order tracking at 1440 the "More below" cue shows only when text really sits below the stage', async ({ page }) => {
    watch(page, 'someone opening the Order tracking scene on a wide screen')
    await page.setViewportSize({ width: 1440, height: 900 })
    await go(page, ROUTE)
    const dialog = await openTypeScalePreview(page)
    const tab = dialog.getByRole('tab', { name: /Order tracking/ })
    await tab.click()
    await expect(tab).toHaveAttribute('aria-selected', 'true')
    const stage = dialog.locator('.tp-stage').first()
    await expect(stage).toBeVisible()
    // The gap between the stage's bottom edge and the lowest drawn text; positive means text is cut off below.
    const below = () => stage.evaluate((el) => {
      const edge = el.getBoundingClientRect().bottom
      const low = Math.max(...[...el.querySelectorAll('.tsd-t')].filter((t) => t.getClientRects().length).map((t) => t.getBoundingClientRect().bottom))
      return Math.round((low - edge) * 100) / 100
    })
    await expect.poll(async () => { const a = await below(); await page.waitForTimeout(150); return a === await below() }).toBe(true)
    const gap = await below()
    const cue = dialog.locator('.tp-more')
    await expect(cue, `lowest text is ${gap}px past the stage bottom, so the cue is ${gap > 0 ? 'wanted' : 'not wanted'}`).toHaveCount(gap > 0 ? 1 : 0)
    // The cue band floats over the stage: it must not lengthen the scroll. Hidden overflow is the text below plus
    // the scene's own bottom padding, never a further band's height (56px) of blank space.
    const hidden = await stage.evaluate((el) => Math.round(el.scrollHeight - el.clientHeight))
    expect(hidden - Math.max(gap, 0), 'the hidden overflow past the lowest text is padding, not the cue band').toBeLessThan(24)
  })

  test('Escape closes the dialog and focus goes back to the Preview button', async ({ page }) => {
    watch(page, 'keyboard visitor leaving the preview')
    await go(page, ROUTE)
    await settleTypeScaleView(page)
    const button = page.locator('.tsc-preview-btn')
    await button.focus()
    await page.keyboard.press('Enter')
    await expect(page.getByRole('dialog', { name: 'Type scale preview' })).toBeVisible()
    await closeTypeScalePreview(page)
    await expect(button).toBeFocused()
  })
})

test.describe('390 phone: the footer note, the check and the Sizes sheet', () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })

  test('the footer note is hidden and "Not used here" is in the Sizes sheet', async ({ page }) => {
    watch(page, 'phone visitor opening the Sizes sheet')
    await go(page, ROUTE)
    const dialog = await openTypeScalePreview(page)
    // Walk the scenes through the picker until one leaves a step out: that scene's note is in the sheet, not the footer.
    const pick = dialog.locator('.ps-dock .ps-pick')
    const sheet = page.getByRole('dialog', { name: 'Steps in this scene' })
    let found = false
    for (let i = 0; i < SCENES.length && !found; i += 1) {
      if (i > 0) {
        await pick.click()
        await page.getByRole('dialog', { name: 'Previews' }).getByRole('tab', { name: SCENES[i] }).click()
      }
      for (const el of await dialog.locator('.ps-fnote').all()) await expect(el).toBeHidden()
      await dialog.locator('.ps-dock .ps-quiet').last().click()
      await expect(sheet).toBeVisible()
      found = (await sheet.locator('.ps-note').filter({ hasText: 'Not used here:' }).count()) > 0
      if (!found) await sheet.getByRole('button', { name: 'Close colours' }).click()
    }
    expect(found, 'a scene that leaves a step out shows it in the Sizes sheet').toBe(true)
    await expect(sheet.locator('.ps-note').filter({ hasText: 'Not used here:' })).toBeVisible()
  })

  test('turning Check sizes off from More closes More', async ({ page }) => {
    watch(page, 'phone visitor switching the check')
    await go(page, ROUTE)
    const dialog = await openTypeScalePreview(page)
    const scene = dialog.locator('.tsd-scene')
    const more = page.getByRole('dialog', { name: 'More', exact: true })
    for (const [i, want] of ['on', 'off'].entries()) {
      await dialog.getByRole('button', { name: 'More', exact: true }).click()
      await expect(more).toBeVisible()
      await more.getByRole('button', { name: 'Check sizes' }).click()
      await expect(scene, `check ${want} (round ${i + 1})`).toHaveAttribute('data-marks', want)
      await expect(more, `More is shut after turning the check ${want}`).toHaveCount(0)
    }
  })

  test('with the check off, picking a step closes the Sizes sheet and the ring shows', async ({ page }) => {
    watch(page, 'phone visitor pinning a step')
    await go(page, ROUTE)
    const dialog = await openTypeScalePreview(page)
    await expect(dialog.locator('.tsd-scene')).toHaveAttribute('data-marks', 'off')
    await dialog.locator('.ps-dock .ps-quiet').last().click()
    const sheet = page.getByRole('dialog', { name: 'Steps in this scene' })
    await expect(sheet).toBeVisible()
    await sheet.locator('.ps-lg').first().click()
    await expect(sheet, 'the sheet closes on a pick').toHaveCount(0)
    await expect(dialog.locator('.ps-ring').first()).toBeVisible()
    await expect(dialog.locator('.tsd-scene'), 'the pick leaves the check off').toHaveAttribute('data-marks', 'off')
  })
})

for (const scheme of ['light', 'dark']) {
  for (const { width, height } of SCREENS) {
    test.describe(`${width}x${height} ${scheme}`, () => {
      test.use({ viewport: { width, height }, colorScheme: scheme })

      test('the dialog and its card do not scroll, in every scene, and the page behind does not scroll', async ({ page }) => {
        watch(page, `someone opening the Type Scale preview at ${width}x${height}`)
        await go(page, ROUTE)
        await settleTypeScaleView(page)
        const pageOver = () => page.evaluate(() => document.documentElement.scrollHeight - innerHeight)
        if (width >= 1024) expect(await pageOver(), 'the page, dialog shut').toBeLessThanOrEqual(1)

        const dialog = await openTypeScalePreview(page)
        const over = () => dialog.evaluate((el) => {
          const card = el.querySelector('.tsd-card')
          return { body: el.scrollHeight - el.clientHeight, card: card.scrollHeight - card.clientHeight, bottom: card.getBoundingClientRect().bottom, vh: innerHeight }
        })
        const tabs = dialog.getByRole('tablist', { name: 'Previews' }).getByRole('tab')
        // A phone picks the scene in a sheet, so it checks the scene it opens on; wider screens walk every scene.
        const count = width < 768 ? 1 : SCENES.length
        for (let i = 0; i < count; i += 1) {
          if (count > 1) {
            await tabs.nth(i).click()
            await expect(tabs.nth(i)).toHaveAttribute('aria-selected', 'true')
          }
          const m = await over()
          expect(m.body, `${SCENES[i]}: the dialog body does not scroll`).toBeLessThanOrEqual(1)
          expect(m.card, `${SCENES[i]}: the card does not scroll`).toBeLessThanOrEqual(1)
          expect(m.bottom, `${SCENES[i]}: the card ends inside the screen`).toBeLessThanOrEqual(m.vh + 1)
        }
        await closeTypeScalePreview(page)
        if (width >= 1024) expect(await pageOver(), 'the page, dialog shut again').toBeLessThanOrEqual(1)
      })
    })
  }
}

// BREAK: take the under-360 title rule out of stage.css and the name ends in an ellipsis.
for (const w of [320, 340]) {
  test(`every scene name is whole in the bar at ${w}, and nothing opens too small to read`, async ({ browser }) => {
    const ctx = await browser.newContext({ viewport: { width: w, height: 568 }, isMobile: true, hasTouch: true })
    const page = await ctx.newPage()
    watch(page, 'a designer on a small phone')
    await go(page, ROUTE)
    const dialog = await openTypeScalePreview(page)
    await expect(dialog.getByText('Every step is 12 px or more').first()).toBeVisible()
    for (const name of ['Docs page', 'Order tracking', 'Landing hero', 'Editorial article', 'Kettlebird']) {
      await dialog.locator('.ps-pick').click()
      await page.getByRole('tab', { name: new RegExp(`^${name}`) }).click()
      const title = dialog.locator('.ps-title b')
      await expect(title).toHaveText(name)
      expect(await title.evaluate((el) => el.scrollWidth <= el.clientWidth + 1 && el.getBoundingClientRect().bottom <= 60), `${name} fits`).toBe(true)
    }
    await ctx.close()
  })
}
