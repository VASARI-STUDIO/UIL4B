// The brand kit walkthrough on a phone, and its closing step.
//
//   · On a phone the bar takes the bottom edge (the tab bar is hidden) and holds the steps
//     trigger and Next; the steps panel opens upward from it and the name sheet sits on it, so
//     a tap on any of their controls lands on that control, across at least 44px.
//   · On a touch screen the name card does not raise the keyboard by itself,
//     and once the field is focused Save stays above the keyboard.
//   · On a phone the steps trigger is a visible, named button, and Escape on the
//     panel it opens returns focus to it.
//   · The last tool's Next opens "Name your project": one name saves the project
//     and names the kit, then the person lands on the project. The free cap
//     refuses without losing anything; signed out, saving asks for an account
//     and the work waits.
//   · Pressing Next counts a step as built, so accepting every default still
//     finishes at 5 of 5.
import { test, expect } from './base.js'
import { go, watch, signIn } from './helpers.js'
import { kitRail, helpCard, stepsTrigger, stepsPanel, stepLink, leaveWalkthrough, expectOnStep } from './kit-bar.js'

const GUIDE_KEY = 'vs-uikit-guide'
const SEEN_KEY = 'vs-uikit-guide-seen'
const DESIGN_KEY = 'vs-current-design'
const SEED_COLOURS = ['#1D3557', '#E63946', '#F1FAEE']

const rail = kitRail
// The orientation card at this width: the popover named "Step N of 5: ..." from 768px, the steps panel on a phone.
const introCard = helpCard
const nameCard = (page) => page.getByRole('dialog', { name: 'Name your project' })
// The closing step is one panel at every width: a sheet joined to the bar on a phone, a popover above it from 768px.
const nameForm = nameCard
const nameField = (page) => nameForm(page).getByRole('textbox', { name: 'Project name' })

/** Prior state, written once per tab so the app's own writes are not undone on the next load. */
async function seed(page, { guide = true, seen = true, colours = false } = {}) {
  await page.addInitScript(({ guide, seen, design, keys }) => {
    try {
      if (sessionStorage.getItem('__bkit_seeded') === '1') return
      sessionStorage.setItem('__bkit_seeded', '1')
      if (guide) localStorage.setItem(keys.guide, '1')
      if (seen) localStorage.setItem(keys.seen, '1')
      if (design) localStorage.setItem(keys.design, JSON.stringify(design))
    } catch { /* private mode */ }
  }, {
    guide,
    seen,
    design: colours ? { palette: { base: SEED_COLOURS[0], harmony: 'auto', colors: SEED_COLOURS, activeIdx: 0, extraColors: [] } } : null,
    keys: { guide: GUIDE_KEY, seen: SEEN_KEY, design: DESIGN_KEY },
  })
}

/** What a tap at the centre of this control would land on, after scrolling it into its strip. */
async function tapLands(locator) {
  await locator.evaluate((el) => el.scrollIntoView({ block: 'nearest', inline: 'nearest' }))
  return locator.evaluate((el) => {
    const r = el.getBoundingClientRect()
    const x = r.left + r.width / 2
    const y = r.top + r.height / 2
    const hit = document.elementFromPoint(x, y)
    const label = (n) => (n ? `${n.tagName.toLowerCase()}.${String(n.className || '').split(' ')[0]}` : 'nothing')
    return { ok: !!hit && (hit === el || el.contains(hit)), hit: label(hit), at: `${Math.round(x)},${Math.round(y)}` }
  })
}

// Polled: the Icons route re-renders the rail while the library is still
// arriving, and a node caught mid-remount measures zero.
async function expectTapsLand(locator, what) {
  let last = null
  await expect.poll(async () => {
    last = await tapLands(locator)
    return last.ok
  }, { timeout: 5000 }).toBe(true).catch(() => {
    throw new Error(`${what}: a tap at ${last?.at} lands on ${last?.hit}`)
  })
}

/** The points of a 44px square centred on this control where a tap would miss it. */
async function hitAreaMisses(locator) {
  await locator.evaluate((el) => el.scrollIntoView({ block: 'nearest', inline: 'nearest' }))
  return locator.evaluate((el) => {
    const r = el.getBoundingClientRect()
    const cx = r.left + r.width / 2
    const cy = r.top + r.height / 2
    const d = 21.75
    const misses = []
    for (const dx of [-d, 0, d]) {
      for (const dy of [-d, 0, d]) {
        const hit = document.elementFromPoint(cx + dx, cy + dy)
        if (!hit || !(hit === el || el.contains(hit))) misses.push(`${dx},${dy}`)
      }
    }
    return misses
  })
}

// Soft, so one run names every control that is short of the target. Polled, like
// expectTapsLand: a card that has just opened is still moving into place, and a
// single sample of its edge can land mid-move. A control that stays short of the
// target for the whole 5s still fails, with the misses from the last sample.
async function expectHitArea(locator, what) {
  let misses = []
  await expect.poll(async () => {
    misses = await hitAreaMisses(locator)
    return misses.length
  }, { timeout: 5000 }).toBe(0).catch(() => {})
  expect.soft(misses, `${what}: a tap within 22px of its centre misses it`).toEqual([])
}

// `nameOpen`: on a phone the name sheet has its own Close and Save, so the bar
// hides its Next and its X while the sheet is up (one X on screen).
async function railControlsAllLand(page, { nameOpen = false } = {}) {
  const r = rail(page)
  const phone = (page.viewportSize()?.width ?? 1280) < 768
  if (phone) {
    // A phone's bar is the steps trigger and Next: the five steps, the help and Close are in the panel.
    await expect(r.locator('.bkit-rail-steps')).toHaveCount(1)
    await expectTapsLand(r.locator('.bkit-rail-steps'), 'steps trigger')
    await expectHitArea(r.locator('.bkit-rail-steps'), 'steps trigger')
  } else {
    const chips = r.locator('.bkit-step')
    // Waited for, not counted once: a navigation swaps the page, and the rail of
    // the page being left is still in the DOM until the new page has rendered its own.
    await expect(chips).toHaveCount(4)
    for (let i = 0; i < 4; i++) await expectTapsLand(chips.nth(i), `step chip ${i + 1}`)
    await expectTapsLand(r.getByRole('button', { name: /What.s this\?/ }), 'What’s this?')
    for (let i = 0; i < 4; i++) await expectHitArea(chips.nth(i), `step chip ${i + 1}`)
    await expectHitArea(r.getByRole('button', { name: /What.s this\?/ }), 'What’s this?')
  }
  if (nameOpen) {
    await expect(r.locator('.bkit-rail-next'), 'the bar keeps no Next under the name sheet').toBeHidden()
    await expect(r.getByRole('button', { name: 'Leave the walkthrough' }), 'only the sheet has an X').toBeHidden()
  } else {
    await expectTapsLand(r.locator('.bkit-rail-next'), 'Next')
    await expectHitArea(r.locator('.bkit-rail-next'), 'Next')
    if (!phone) {
      await expectTapsLand(r.getByRole('button', { name: 'Leave the walkthrough' }), 'Leave (X)')
      await expectHitArea(r.getByRole('button', { name: 'Leave the walkthrough' }), 'Leave (X)')
    }
  }
  // None of the old phone controls are drawn: Close, help and the step chips moved into the panel.
  if (phone) await expect(r.locator('.bkit-rail-close, .bkit-rail-help, .bkit-steps')).toHaveCount(0)
  // The walkthrough hides the tab bar and the rail takes the bottom edge; its
  // action row has not wrapped.
  const geo = await page.evaluate(() => {
    const railBox = document.querySelector('.bkit-rail').getBoundingClientRect()
    const bar = document.querySelector('.pnav-tabs')
    // Only what is drawn: the name sheet hides Next and the X, and a hidden node measures 0,0.
    const tops = [...document.querySelectorAll('.bkit-rail-actions > *')].map((n) => n.getBoundingClientRect()).filter((b) => b.width > 0)
    return {
      railBottom: railBox.bottom,
      viewportBottom: window.innerHeight,
      barDisplay: bar ? getComputedStyle(bar).display : 'none',
      spread: Math.max(...tops.map((b) => b.top + b.height / 2)) - Math.min(...tops.map((b) => b.top + b.height / 2)),
    }
  })
  expect(geo.barDisplay, 'the phone tab bar is still showing').toBe('none')
  expect(Math.abs(geo.railBottom - geo.viewportBottom), 'the rail is not on the bottom edge').toBeLessThan(1)
  expect(geo.spread, 'the rail actions wrapped onto two lines').toBeLessThan(4)
}

// Polled: the card's offset follows the rail a frame after a resize or scroll.
async function expectCardClearsRail(page, card, message) {
  await expect.poll(async () => {
    const cardBottom = await card.evaluate((el) => el.getBoundingClientRect().bottom)
    const railTop = await rail(page).evaluate((el) => el.getBoundingClientRect().top)
    return cardBottom <= railTop
  }, { message, timeout: 5000 }).toBe(true)
}

const PHONES = [
  { width: 360, height: 780 },
  { width: 390, height: 844 },
  { width: 430, height: 932 },
]

test.describe('Brand kit walkthrough on a phone', () => {
  // A phone is a coarse pointer: the 44px tap pads on the bar's round buttons apply there.
  test.use({ hasTouch: true })
  for (const vp of PHONES) {
    test(`${vp.width}px: every rail and card control takes its own tap`, async ({ page }) => {
      watch(page, 'designer building a brand kit on a phone')
      await page.setViewportSize(vp)
      await seed(page, { seen: false })
      await go(page, '/create/palette')
      await expect(rail(page)).toBeVisible()

      // The card opens itself on step one; its controls must take taps too.
      await expect(introCard(page)).toBeVisible()
      await introCard(page).evaluate((el) => Promise.all(el.getAnimations({ subtree: true }).map((a) => a.finished.catch(() => {}))))
      // The panel's own controls: the five step links and the Close row.
      const panelLinks = introCard(page).getByRole('link')
      await expect(panelLinks).toHaveCount(5)
      for (let i = 0; i < 5; i++) await expectTapsLand(panelLinks.nth(i), `panel step link ${i + 1}`)
      await expectTapsLand(introCard(page).getByRole('button', { name: /^Close the walkthrough/ }), 'panel Close')
      for (let i = 0; i < 5; i++) await expectHitArea(panelLinks.nth(i), `panel step link ${i + 1}`)
      await expectHitArea(introCard(page).getByRole('button', { name: /^Close the walkthrough/ }), 'panel Close')
      // The panel's foot is the bar's top edge (its own 1px hairline may overlap by a pixel).
      const cardBottom = await introCard(page).evaluate((el) => el.getBoundingClientRect().bottom)
      const railTop = await rail(page).evaluate((el) => el.getBoundingClientRect().top)
      expect(cardBottom, 'the panel overlaps the rail').toBeLessThanOrEqual(railTop + 2)
      // Closed with the trigger that opened it.
      await stepsTrigger(page).click()
      await expect(introCard(page)).toBeHidden()

      await railControlsAllLand(page)

      // The tallest step, and the one with the longest Next label.
      await (await stepLink(page, /Icons/)).click()
      await expect(page).toHaveURL(/\/create\/icons$/)
      // The URL changes before the page does, so the rail on screen at this
      // point can still be the Colours page's. Wait for the Icons page's own.
      await expectOnStep(page, 'Icons', 5)
      await expect(rail(page)).toBeVisible()
      await railControlsAllLand(page)

      // The closing card docks above the rail at its tallest, on this step.
      await rail(page).getByRole('button', { name: /^Name your project/ }).click()
      await expect(nameCard(page)).toBeVisible()
      await expectCardClearsRail(page, nameCard(page), 'the name card overlaps the rail')
      await expectTapsLand(nameCard(page).getByRole('button', { name: 'Close' }), 'name card Close')
      await expectTapsLand(nameCard(page).getByRole('textbox', { name: 'Project name' }), 'Project name')
      await expectTapsLand(nameCard(page).getByRole('button', { name: 'Save project' }), 'Save project')
      await expectHitArea(nameCard(page).getByRole('button', { name: 'Close' }), 'name card Close')
      await expectHitArea(nameCard(page).getByRole('textbox', { name: 'Project name' }), 'Project name')
      await expectHitArea(nameCard(page).getByRole('button', { name: 'Save project' }), 'Save project')
      await railControlsAllLand(page, { nameOpen: true })

      // At the end of the page the card still sits clear of the rail.
      await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
      await expectCardClearsRail(page, nameCard(page), 'at the end of the page the name card overlaps the rail')
    })
  }

  // From 1024px the bar is a pill floating 16px above the viewport foot and the
  // popover hangs 74px above it (16 + 50 + 8). The help label is visually hidden
  // there (absolute, clipped; the icon shows). On Colours
  // the bar rides on the Adjust-all row, so both offsets rise by its height.
  // gap is measured between the popover's foot and the bar's top edge.
  const desktopOffsets = (page) => page.evaluate(() => ({
    rail: getComputedStyle(document.querySelector('.bkit-rail')).bottom,
    card: getComputedStyle(document.querySelector('.bkit-card')).bottom,
    help: getComputedStyle(document.querySelector('.bkit-rail-help-text')).position,
    gap: Math.round(document.querySelector('.bkit-rail').getBoundingClientRect().top - document.querySelector('.bkit-card').getBoundingClientRect().bottom),
  }))

  test('1440px: the rail and card keep their desktop offsets', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await seed(page, { seen: true })
    await go(page, '/create/font-pair')
    await rail(page).getByRole('button', { name: /What.s this\?/ }).click()
    await expect(introCard(page)).toBeVisible()
    // Font Pair has a fixed bottom dock (.fpr-dock, BOTTOM_TOOLBAR in UIKitGuide.jsx), so the bar rides on
    // top of it exactly as it rides on Colours' Adjust-all row: both offsets rise by the dock's height.
    const dockH = await page.locator('.fpr-dock').evaluate((el) => el.getBoundingClientRect().height)
    expect(dockH, 'the Font Pair dock has no height').toBeGreaterThan(0)
    await expect.poll(async () => {
      const o = await desktopOffsets(page)
      return { rail: Math.round(parseFloat(o.rail) - dockH), card: Math.round(parseFloat(o.card) - dockH), help: o.help, gap: o.gap }
    }).toEqual({ rail: 16, card: 74, help: 'absolute', gap: 8 })

    // Each close button animates only what its own states change: both
    // hover colours and the 97% press scale (transform), and never `all`.
    const transitions = await page.evaluate(() => ['.bkit-card-close', '.bkit-rail-close']
      .map((sel) => getComputedStyle(document.querySelector(sel)).transitionProperty))
    expect(transitions).toEqual(['background-color, border-color, color, transform', 'background-color, border-color, color, transform'])
  })

  test('1440px: on Colours the rail and card sit on top of the Adjust-all row', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await seed(page, { seen: false })
    await go(page, '/create/palette')
    await expect(introCard(page)).toBeVisible()
    const toolbarH = await page.locator('.plb-adjust').evaluate((el) => el.getBoundingClientRect().height)
    expect(toolbarH, 'the Adjust-all row has no height').toBeGreaterThan(0)
    await expect.poll(async () => {
      const o = await desktopOffsets(page)
      return { rail: Math.round(parseFloat(o.rail) - toolbarH), card: Math.round(parseFloat(o.card) - toolbarH), help: o.help, gap: o.gap }
    }).toEqual({ rail: 16, card: 74, help: 'absolute', gap: 8 })
  })

  test('390px: the steps trigger is a visible, named button and Escape on its panel returns focus to it', async ({ page }) => {
    watch(page, 'keyboard user on a narrow screen')
    await page.setViewportSize({ width: 390, height: 844 })
    await seed(page, { seen: false })
    await go(page, '/create/palette')

    const trigger = stepsTrigger(page)
    await expect(trigger).toBeVisible()
    await expect(trigger).toHaveAccessibleName('Colours, step 1 of 5, 0 built. Steps and help.')
    const box = await trigger.boundingBox()
    expect(box.height, 'the trigger is under 44px high').toBeGreaterThanOrEqual(44)
    expect(await hitAreaMisses(trigger), 'a tap within 22px of the trigger centre misses it').toEqual([])

    // Opened by itself on arrival: the trigger says so, and focus is in the panel, on its heading.
    await expect(introCard(page)).toBeVisible()
    await expect(trigger).toHaveAttribute('aria-expanded', 'true')
    await expect(introCard(page).getByRole('heading', { name: 'Brand kit' })).toBeFocused()
    // Escape must not drop focus on <body>.
    await page.keyboard.press('Escape')
    await expect(introCard(page)).toBeHidden()
    await expect(trigger).toHaveAttribute('aria-expanded', 'false')
    await expect(trigger).toBeFocused()

    // Reopened from the trigger, and closed again with Escape.
    await trigger.click()
    await expect(introCard(page)).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(introCard(page)).toBeHidden()
    await expect(trigger).toBeFocused()
  })

  test('390px: Close the walkthrough ends it in place and the tab bar is there', async ({ page }) => {
    watch(page, 'designer leaving the walkthrough on a phone')
    await page.setViewportSize({ width: 390, height: 844 })
    await seed(page)
    await go(page, '/create/palette')
    await expect(rail(page)).toBeVisible()
    await expect(page.locator('.pnav-tabs'), 'the tab bar is hidden while the walkthrough is on').toBeHidden()

    const before = page.url()
    await leaveWalkthrough(page)

    await expect(rail(page)).toBeHidden()
    expect(page.url()).toBe(before)
    await expect(page).toHaveURL(/\/create\/palette$/)
    await expect(page.locator('.pnav-tabs')).toBeVisible()
    // Focus lands on the page's main landmark, not <body>.
    await expect(page.locator('#main')).toBeFocused()
  })

  test('390px: the current step is named on the bar and is the current link in view in the panel', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await seed(page)
    await go(page, '/create/icons')
    await expectOnStep(page, 'Icons', 5)
    await expect(stepsTrigger(page).locator('.bkit-rail-steps-name')).toHaveText('Icons')
    await expect(stepsTrigger(page).locator('.bkit-rail-steps-count')).toHaveText('Step 5 of 5')
    // Five segments in the strip, the fifth the current one.
    await expect(rail(page).locator('.bkit-progress-seg')).toHaveCount(5)
    await expect(rail(page).locator('.bkit-progress-seg').nth(4)).toHaveClass(/is-current/)

    await stepsTrigger(page).click()
    const current = stepsPanel(page).locator('a[aria-current="step"]')
    await expect(current).toContainText('Icons')
    await expect.poll(() => current.evaluate((el) => {
      const p = el.closest('.bkit-card').getBoundingClientRect()
      const c = el.getBoundingClientRect()
      return c.top >= p.top - 1 && c.bottom <= p.bottom + 1 && c.top >= 0
    }), { message: 'the Icons link is scrolled out of the panel', timeout: 3000 }).toBe(true)
  })
})

// Simulates an on-screen keyboard that shrinks the visual viewport only, as
// iOS Safari and Chrome on Android do: the layout viewport, and with it every
// fixed element, stays put. Headless Chromium has no keyboard, so the
// visualViewport's height is overridden and its resize event fired.
async function simulateKeyboard(page, height) {
  await page.evaluate((kb) => {
    const vv = window.visualViewport
    if (kb) Object.defineProperty(vv, 'height', { configurable: true, get: () => window.innerHeight - kb })
    else delete vv.height
    vv.dispatchEvent(new Event('resize'))
  }, height)
}

// Save is inside the visual viewport, not clipped by the card, and every edge of
// it takes a tap (nothing, such as the nav, covers part of it).
async function expectSaveInView(page, when) {
  const save = page.locator('.bkit-name-save')
  // The card re-docks on the next frame; reading before then sees where it was.
  await page.evaluate(() => new Promise((done) => {
    let n = 0
    const tick = () => { if (++n >= 3) done(); else requestAnimationFrame(tick) }
    requestAnimationFrame(tick)
  }))
  let last = null
  await expect.poll(async () => {
    last = await save.evaluate((el) => {
      const vv = window.visualViewport
      const r = el.getBoundingClientRect()
      const card = el.closest('.bkit-card').getBoundingClientRect()
      const cx = r.left + r.width / 2
      const cy = r.top + r.height / 2
      const points = [[cx, cy], [cx, r.top + 2], [cx, r.bottom - 2], [r.left + 2, cy], [r.right - 2, cy]]
      const takes = points.every(([x, y]) => {
        const hit = document.elementFromPoint(x, y)
        return !!hit && (hit === el || el.contains(hit))
      })
      return {
        ok: r.top >= vv.offsetTop && r.bottom <= vv.offsetTop + vv.height
          && r.top >= card.top && r.bottom <= card.bottom
          && takes,
        save: `${Math.round(r.top)}-${Math.round(r.bottom)}`,
        card: `${Math.round(card.top)}-${Math.round(card.bottom)}`,
        view: `${Math.round(vv.offsetTop)}-${Math.round(vv.offsetTop + vv.height)}`,
      }
    })
    return last.ok
  }, { timeout: 5000 }).toBe(true).catch(() => {
    throw new Error(`${when}: Save at ${last?.save} is not in view (card ${last?.card}, visual viewport ${last?.view})`)
  })
}

const SHORT = [
  { width: 360, height: 640, keyboard: 280 },
  { width: 740, height: 360, keyboard: 170 },
]

test.describe('Brand kit walkthrough: naming the kit on a touch screen', () => {
  test.use({ hasTouch: true })
  for (const vp of SHORT) {
    test(`${vp.width}x${vp.height}: the keyboard waits for a tap, then Save stays above it`, async ({ page }) => {
      watch(page, 'designer naming a kit on a phone')
      await page.setViewportSize({ width: vp.width, height: vp.height })
      await seed(page, { colours: true })
      await go(page, '/create/icons')
      await rail(page).getByRole('button', { name: /^Name your project/ }).click()
      const card = nameCard(page)
      await expect(card).toBeVisible()

      // Focus goes to the heading, so no keyboard rises before the card is read.
      await expect(card.getByRole('heading', { name: 'Name your project' })).toBeFocused()
      const field = card.getByRole('textbox', { name: 'Project name' })
      await expect(field).not.toBeFocused()

      await field.tap()
      await expect(field).toBeFocused()
      await simulateKeyboard(page, vp.keyboard)
      await expectSaveInView(page, 'keyboard over the visual viewport')
      await expect(field).toBeFocused()
      await simulateKeyboard(page, 0)

      // A keyboard that resizes the page instead.
      await page.setViewportSize({ width: vp.width, height: vp.height - vp.keyboard })
      await expectSaveInView(page, 'keyboard resizing the page')
      await expect(field).toBeFocused()
    })
  }
})

test.describe('Brand kit walkthrough: ticks', () => {
  test('pressing Next through every step with the defaults ticks all five and reads Step 5 of 5', async ({ page }) => {
    watch(page, 'designer happy with the defaults')
    await seed(page)
    await go(page, '/create/palette')
    // The count says where the person is; the ticks say what is built.
    const ticks = rail(page).locator('.bkit-step.is-done')
    await expect(rail(page)).toContainText('Step 1 of 5')
    await expect(ticks).toHaveCount(0)

    await rail(page).getByRole('button', { name: /^Next: Semantic colours/ }).click()
    await expect(page).toHaveURL(/\/create\/semantic-color$/)
    await expect(rail(page)).toContainText('Step 2 of 5')
    await expect(ticks).toHaveCount(1)
    await expect(rail(page).getByRole('link', { name: /Colours/ })).toHaveClass(/is-done/)

    await rail(page).getByRole('button', { name: /^Next: Fonts/ }).click()
    await expect(page).toHaveURL(/\/create\/font-pair$/)
    await expect(rail(page)).toContainText('Step 3 of 5')
    await expect(ticks).toHaveCount(2)
    await expect(rail(page).getByRole('link', { name: /Colours/ })).toHaveClass(/is-done/)

    await rail(page).getByRole('button', { name: /^Next: Type scale/ }).click()
    await expect(page).toHaveURL(/\/create\/type-scale$/)
    await expect(rail(page)).toContainText('Step 4 of 5')
    await expect(ticks).toHaveCount(3)

    await rail(page).getByRole('button', { name: /^Next: Icons/ }).click()
    await expect(page).toHaveURL(/\/create\/icons$/)
    await expect(rail(page)).toContainText('Step 5 of 5')
    await expect(ticks).toHaveCount(4)

    await rail(page).getByRole('button', { name: /^Name your project/ }).click()
    await expect(rail(page)).toContainText('Step 5 of 5')
    await expect(ticks).toHaveCount(5)
    await expect(nameField(page)).toBeVisible()
  })
})

test.describe('Brand kit walkthrough: Name your project', () => {
  test('signed in: one name saves the project and names the kit, then opens the project', async ({ page }) => {
    watch(page, 'designer finishing a brand kit')
    await signIn(page, { plan: 'free', projects: 0 })
    await seed(page, { colours: true })
    await go(page, '/create/icons')

    // The old ending claimed the work was saved; it is not, until it is named.
    const leave = rail(page).getByRole('button', { name: 'Leave the walkthrough' })
    expect(await leave.getAttribute('title')).not.toMatch(/work is saved/i)

    await rail(page).getByRole('button', { name: /^Name your project/ }).click()
    await expect(nameField(page)).toBeVisible()
    const field = nameField(page)
    await expect(field).toBeFocused()

    // A blank name is refused in place.
    await nameForm(page).getByRole('button', { name: 'Save project' }).click()
    await expect(nameForm(page).getByRole('alert')).toHaveText('Give your project a name to save it.')

    await field.fill('Harbour Studio')
    await nameForm(page).getByRole('button', { name: 'Save project' }).click()
    await expect(page).toHaveURL(/\/projects\/[a-z0-9]+\/export$/)
    await expect(page.getByRole('heading', { level: 1, name: 'Export Harbour Studio' })).toBeVisible()

    const stored = await page.evaluate(([dk, gk]) => ({
      projects: JSON.parse(localStorage.getItem('vs-projects') || '{}'),
      design: JSON.parse(localStorage.getItem(dk) || '{}'),
      guide: localStorage.getItem(gk),
    }), [DESIGN_KEY, GUIDE_KEY])
    const mine = Object.values(stored.projects).flat()
    expect(mine).toHaveLength(1)
    expect(mine[0].name).toBe('Harbour Studio')
    expect(mine[0].design.identity?.name, 'the saved project does not carry the kit name').toBe('Harbour Studio')
    expect(mine[0].design.palette.colors).toEqual(SEED_COLOURS)
    expect(stored.design.identity?.name, 'the working design does not carry the kit name').toBe('Harbour Studio')
    expect(stored.guide, 'the walkthrough is still running after the save').toBeNull()
  })

  test('at the free cap: the refusal shows and nothing is lost', async ({ page }) => {
    watch(page, 'free designer with three projects already')
    await signIn(page, { plan: 'free', projects: 3 })
    await seed(page, { colours: true })
    await go(page, '/create/icons')

    await rail(page).getByRole('button', { name: /^Name your project/ }).click()
    await nameField(page).fill('Fourth Kit')
    await nameForm(page).getByRole('button', { name: 'Save project' }).click()

    const refusal = page.getByTestId('brand-kit-save-refusal')
    await expect(refusal).toBeVisible()
    await expect(refusal).toContainText('Free plan saves up to 3 projects')
    await expect(refusal.getByRole('link', { name: 'See what Pro adds' })).toHaveAttribute('href', '/plans')
    await expect(page).toHaveURL(/\/create\/icons$/)
    await expect(rail(page)).toBeVisible()
    await expect(nameField(page)).toHaveValue('Fourth Kit')

    const stored = await page.evaluate(([dk, gk]) => ({
      count: Object.values(JSON.parse(localStorage.getItem('vs-projects') || '{}')).flat().length,
      colours: JSON.parse(localStorage.getItem(dk) || '{}').palette?.colors,
      guide: localStorage.getItem(gk),
    }), [DESIGN_KEY, GUIDE_KEY])
    expect(stored.count).toBe(3)
    expect(stored.colours).toEqual(SEED_COLOURS)
    expect(stored.guide).not.toBeNull()
  })

  test('signed out: saving asks for an account, and the work is there when they come back signed in', async ({ page }) => {
    watch(page, 'visitor finishing a brand kit with no account')
    await seed(page, { colours: true })
    await go(page, '/create/icons')

    // Every tool step ran without an account.
    await expect(page.locator('#ui-login-title')).toHaveCount(0)
    await rail(page).getByRole('button', { name: /^Name your project/ }).click()
    await expect(nameForm(page)).toContainText('Saving needs a free account')
    await nameField(page).fill('Harbour Studio')
    await nameForm(page).getByRole('button', { name: 'Save project' }).click()

    await expect(page.locator('#ui-login-title')).toBeVisible()
    // Saved work is a project; the kit is what gets exported.
    await expect(page.locator('#ui-login-promise')).toContainText('You were about to save your project.')
    // Save cannot be pressed twice while the sign-in it asked for is open.
    const save = page.locator('.bkit-name-save')
    await expect(save).toBeDisabled()
    await expect(save).toHaveText('Saving…')
    await expect(page.locator('.bkit-card--name form')).toHaveAttribute('aria-busy', 'true')
    await expect(page).toHaveURL(/\/create\/icons$/)
    const held = await page.evaluate((dk) => JSON.parse(localStorage.getItem(dk) || '{}'), DESIGN_KEY)
    expect(held.palette?.colors).toEqual(SEED_COLOURS)
    expect(held.identity?.name).toBe('Harbour Studio')

    // Dismissing the sign-in hands Save back.
    await page.keyboard.press('Escape')
    await expect(page.locator('#ui-login-title')).toBeHidden()
    await expect(save).toBeEnabled()
    await expect(save).toHaveText('Save project')
    await expect(page.locator('.bkit-card--name form')).not.toHaveAttribute('aria-busy', /.*/)

    // Back signed in (the test double cannot complete the form itself): the
    // flow, the design and the name are all still there, and saving works.
    await signIn(page, { plan: 'free', projects: 0 })
    await go(page, '/create/icons')
    await expect(rail(page)).toBeVisible()
    await rail(page).getByRole('button', { name: /^Name your project/ }).click()
    await expect(nameField(page)).toHaveValue('Harbour Studio')
    await nameForm(page).getByRole('button', { name: 'Save project' }).click()
    await expect(page).toHaveURL(/\/projects\/[a-z0-9]+\/export$/)
    const saved = await page.evaluate(() => Object.values(JSON.parse(localStorage.getItem('vs-projects') || '{}')).flat())
    expect(saved).toHaveLength(1)
    expect(saved[0].design.palette.colors).toEqual(SEED_COLOURS)
    expect(saved[0].design.identity?.name).toBe('Harbour Studio')
  })

  // The sign-in completes inside the page, so there is no reload to hand the
  // work over: the save has to run by itself, once, when the account is there.
  const storedProjects = (page) => page.evaluate(
    () => Object.values(JSON.parse(localStorage.getItem('vs-projects') || '{}')).flat(),
  )
  // The test double exists once the sign-in form has started the SDK, a moment after the form is on screen.
  const completeSignIn = async (page) => {
    await page.waitForFunction(() => !!window.__UIL4B_TEST_AUTH__)
    await page.evaluate(() => window.__UIL4B_TEST_AUTH__.signInNow())
  }
  async function nameAndAskToSave(page, name) {
    await rail(page).getByRole('button', { name: /^Name your project/ }).click()
    await nameField(page).fill(name)
    await nameForm(page).getByRole('button', { name: 'Save project' }).click()
    await expect(page.locator('#ui-login-title')).toBeVisible()
  }

  test('signed out: signing in on the page saves the named project once, with no reload', async ({ page }) => {
    watch(page, 'visitor who signs in part-way through finishing a kit')
    await signIn(page, { plan: 'free', projects: 0, lateSignIn: true, returning: false })
    await seed(page, { colours: true })
    await go(page, '/create/icons')
    await nameAndAskToSave(page, 'Harbour Studio')
    expect(await storedProjects(page)).toHaveLength(0)

    await completeSignIn(page)
    await expect(page).toHaveURL(/\/projects\/[a-z0-9]+\/export$/)
    await expect(page.getByTestId('brand-kit-save-refusal')).toHaveCount(0)

    // Let any second save show itself before counting.
    await page.waitForTimeout(600)
    const saved = await storedProjects(page)
    expect(saved, 'the hand-off saved the project other than exactly once').toHaveLength(1)
    expect(saved[0].name).toBe('Harbour Studio')
    expect(saved[0].design.identity?.name).toBe('Harbour Studio')
    expect(saved[0].design.palette.colors).toEqual(SEED_COLOURS)
    expect(await page.evaluate((gk) => localStorage.getItem(gk), GUIDE_KEY)).toBeNull()
  })

  test('signed out: a Pro account over the free cap signs in on the page and the project saves', async ({ page }) => {
    watch(page, 'pro designer with three projects who signs in part-way through')
    await signIn(page, { plan: 'pro', projects: 3, lateSignIn: true, returning: false })
    await seed(page, { colours: true })
    await go(page, '/create/icons')
    await nameAndAskToSave(page, 'Fourth Kit')

    await completeSignIn(page)
    await expect(page).toHaveURL(/\/projects\/[a-z0-9]+\/export$/)
    await expect(page.getByTestId('brand-kit-save-refusal'), 'a Pro account was told to go Pro').toHaveCount(0)

    await page.waitForTimeout(600)
    const saved = await storedProjects(page)
    expect(saved, 'three existing projects and the new one').toHaveLength(4)
    expect(saved.filter((p) => p.name === 'Fourth Kit')).toHaveLength(1)
  })

  // The name step is a panel, never a form inside the bar: the bar keeps its one
  // height and its steps, and the panel is a popover 8px above it from 768px and
  // a sheet whose foot sits on the bar's top edge on a phone.
  const NAME_PANEL_WIDTHS = [
    { width: 1440, height: 900, barHeight: 50, gap: 8, float: 16 },
    { width: 1024, height: 900, barHeight: 50, gap: 8, float: 16 },
    { width: 768, height: 900, barHeight: 60, gap: 8, float: 0 },
    { width: 390, height: 844, barHeight: 60, gap: 0, float: 0 },
  ]
  for (const { width, height, barHeight, gap, float } of NAME_PANEL_WIDTHS) {
    test(`${width}px: the name step is a panel ${gap ? `${gap}px above` : 'joined to'} the bar, and the bar does not change`, async ({ page }) => {
      watch(page, 'designer naming a project')
      await page.setViewportSize({ width, height })
      await seed(page, { colours: true })
      await go(page, '/create/icons')
      const r = rail(page)
      const next = r.getByRole('button', { name: /^Name your project/ })
      // The five steps are a row of links from 768px; on a phone the bar shows the steps trigger.
      const stepsControl = width < 768 ? r.locator('.bkit-rail-steps') : r.locator('.bkit-steps')
      await expect(stepsControl).toBeVisible()
      await expect(next).toHaveClass(/btn-accent/)
      await next.click()

      // The panel is open and focus is in its field.
      const panel = nameCard(page)
      const field = nameField(page)
      await expect(panel).toBeVisible()
      await expect(panel).toHaveClass(/bkit-card--name/)
      await expect(field).toBeVisible()
      await expect(field).toBeFocused()
      await expect(panel.locator('label.bkit-name-label')).toHaveText('Project name')
      await expect(panel.getByRole('button', { name: 'Save project' })).toBeVisible()
      await expect(panel.getByRole('button', { name: 'Back' }), 'the panel has a Back').toHaveCount(0)
      await expect(page.getByRole('dialog'), 'more than the one panel is open').toHaveCount(1)

      // The bar is untouched: the same steps, the same buttons, and nothing in it
      // is a form. Its Next is the outline pill and says it opened the panel.
      await expect(stepsControl).toBeVisible()
      await expect(r.locator('form')).toHaveCount(0)
      await expect(r.getByRole('button', { name: 'Save project' })).toHaveCount(0)
      await expect(r.getByRole('button', { name: 'Back' })).toHaveCount(0)
      // By class, not by role: under 768px the sheet hides this button, and a
      // hidden button has no role to find.
      const nextEl = r.locator('.bkit-rail-next')
      if (width < 768) {
        // The phone's bar hides Next under the sheet (the sheet has its own Save), so the
        // outline would never be seen; Next keeps its fill for when the sheet closes.
        await expect(nextEl).toBeHidden()
      } else {
        await expect(nextEl).toHaveClass(/is-outline/)
        await expect(nextEl).not.toHaveClass(/btn-accent/)
      }
      // Help: its own button from 768px, the steps trigger on a phone.
      await expect(width < 768 ? stepsControl : r.getByRole('button', { name: /What.s this\?/ })).toBeVisible()
      if (width < 768) {
        // The sheet has its own Close and Save: one X, and no Next, on the bar.
        await expect(next).toBeHidden()
        await expect(r.getByRole('button', { name: 'Leave the walkthrough' })).toBeHidden()
        await expect(page.getByRole('button', { name: /^(Close|Leave the walkthrough)$/ }), 'exactly one X while naming').toHaveCount(1)
      } else {
        await expect(next).toHaveAttribute('aria-expanded', 'true')
        await expect(r.getByRole('button', { name: 'Leave the walkthrough' })).toBeVisible()
      }

      // One bar at its one height, in place (flat on the foot of the viewport
      // below 1024px; a glass pill floating 16px above it from 1024px), the
      // spacer that clears the end of the tool matching it plus the gap around
      // the pill, and the panel in place.
      await expect.poll(() => page.evaluate((lift) => {
        const bar = document.querySelector('.bkit-rail')
        const box = bar.getBoundingClientRect()
        const panelBox = document.querySelector('.bkit-card--name').getBoundingClientRect()
        const cs = getComputedStyle(bar)
        const flat = cs.backdropFilter === 'none' && cs.boxShadow === 'none' && cs.borderRadius === '0px'
        const glass = cs.backdropFilter !== 'none' && cs.boxShadow !== 'none' && parseFloat(cs.borderTopLeftRadius) >= 25
        return {
          height: Math.round(box.height),
          onBottom: Math.abs(window.innerHeight - box.bottom - lift) < 1,
          spacer: Math.abs(document.querySelector('.bkit-rail-space').getBoundingClientRect().height - box.height - 2 * lift) < 1,
          noOverflow: bar.scrollWidth <= bar.clientWidth,
          look: lift ? (glass ? 'pill' : 'other') : (flat ? 'flat' : 'other'),
          gap: Math.round(box.top - panelBox.bottom),
        }
      }, float)).toEqual({ height: barHeight, onBottom: true, spacer: true, noOverflow: true, look: float ? 'pill' : 'flat', gap })

      // Escape closes the panel, and focus goes back to the button that opened it.
      await page.keyboard.press('Escape')
      await expect(panel).toBeHidden()
      await expect(next).toBeFocused()
      await expect(next).toHaveClass(/btn-accent/)
      await expect(next).toHaveAttribute('aria-expanded', 'false')
      await expect.poll(() => page.evaluate(() => Math.round(document.querySelector('.bkit-rail').getBoundingClientRect().height))).toBe(barHeight)

      // So does the panel's Close.
      await next.click()
      await panel.getByRole('button', { name: 'Close' }).click()
      await expect(panel).toBeHidden()
      await expect(next).toBeFocused()

      // A blank name is refused in the panel, under the field.
      await next.click()
      await panel.getByRole('button', { name: 'Save project' }).click()
      await expect(panel.getByRole('alert')).toHaveText('Give your project a name to save it.')
      await expect(field).toHaveAttribute('aria-invalid', 'true')
      // Focus goes back to the field so the person can type at once.
      await expect(field).toBeFocused()
    })
  }
})

test.describe('Brand kit walkthrough: rail polish and leaving', () => {
  test('a later step link keeps what is on screen like Next; a step behind writes nothing', async ({ page }) => {
    watch(page, 'designer jumping ahead with the bar')
    await seed(page)
    await go(page, '/create/palette')
    await expect(rail(page).locator('.bkit-step.is-done')).toHaveCount(0)
    await rail(page).getByRole('link', { name: /Fonts/ }).click()
    await expect(page).toHaveURL(/\/create\/font-pair$/)
    // Colours was moved past, so it is ticked and recorded in the flag.
    await expect(rail(page).getByRole('link', { name: /Colours/ })).toHaveClass(/is-done/)
    expect(await page.evaluate((k) => localStorage.getItem(k), GUIDE_KEY)).toBe('1:color')
    // Going back to a step behind records nothing for the one left.
    await rail(page).getByRole('link', { name: /Colours/ }).click()
    await expect(page).toHaveURL(/\/create\/palette$/)
    expect(await page.evaluate((k) => localStorage.getItem(k), GUIDE_KEY)).toBe('1:color')
  })

  test('1440px: the current-step line sits under its label, inside the bar', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await seed(page)
    await go(page, '/create/palette')
    const geo = await page.evaluate(() => {
      const bar = document.querySelector('.bkit-rail').getBoundingClientRect()
      const chip = document.querySelector('.bkit-step.is-current')
      const label = chip.querySelector('.bkit-step-label').getBoundingClientRect()
      const line = getComputedStyle(chip, '::before')
      return { barTop: bar.top, chipBottom: chip.getBoundingClientRect().bottom, labelBottom: label.bottom, lineBottom: line.bottom, position: line.position, height: line.height }
    })
    expect(geo.position).toBe('absolute')
    expect(geo.height).toBe('2px')
    expect(geo.lineBottom, 'the line is anchored 3px above the foot of the chip inside the pill, not the bar edge').toBe('3px')
  })

  test('768px: Help and Close are 44px with 8px clear of Next', async ({ page }) => {
    await page.setViewportSize({ width: 768, height: 900 })
    await seed(page)
    await go(page, '/create/palette')
    const boxes = await page.evaluate(() => {
      const r = (s) => document.querySelector(s).getBoundingClientRect()
      return { close: r('.bkit-rail-close'), help: r('.bkit-rail-help'), next: r('.bkit-rail-next') }
    })
    expect(Math.round(boxes.close.width)).toBe(44)
    expect(Math.round(boxes.help.height)).toBe(44)
    expect(boxes.next.left - boxes.help.right).toBeGreaterThanOrEqual(8)
  })

  test('744px: Next keeps a button width instead of stretching across the bar', async ({ page }) => {
    await page.setViewportSize({ width: 744, height: 1133 })
    await seed(page)
    await go(page, '/create/palette')
    const w = await rail(page).locator('.bkit-rail-next').evaluate((el) => el.getBoundingClientRect().width)
    expect(w).toBeLessThanOrEqual(288)
  })

  test('two fast presses on the X end the walkthrough and press nothing behind it', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await seed(page)
    await go(page, '/create/palette')
    const before = await page.locator('.plb-col').count()
    const x = rail(page).getByRole('button', { name: 'Leave the walkthrough' })
    const box = await x.boundingBox()
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
    await expect(rail(page)).toBeHidden()
    expect(await page.locator('.plb-col').count(), 'the second press added a colour').toBe(before)
    await expect(page.locator('.bkit-exit-shield')).toHaveCount(0, { timeout: 3000 })
  })

  test('Enter on the X leaves no ring round the page', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await seed(page)
    await go(page, '/create/palette')
    await rail(page).getByRole('button', { name: 'Leave the walkthrough' }).focus()
    await page.keyboard.press('Enter')
    await expect(rail(page)).toBeHidden()
    await expect(page.locator('#main')).toBeFocused()
    expect(await page.locator('#main').evaluate((el) => getComputedStyle(el).outlineStyle)).toBe('none')
  })

  test('390px: an open panel closes with Close the walkthrough and the tab bar comes back', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await seed(page, { seen: false })
    await go(page, '/create/palette')
    await expect(introCard(page)).toBeVisible()
    await leaveWalkthrough(page)
    await expect(introCard(page)).toBeHidden()
    await expect(nameCard(page)).toBeHidden()
    await expect(rail(page)).toBeHidden()
    await expect(page.locator('.pnav-tabs')).toBeVisible()
  })
})

// From 768px the bar keeps its X while the name card is open (below that the
// sheet has the only close control). Pressing it from inside the form has to
// close both, leave no ring round the tool, and hand Tab on from the page.
for (const width of [768, 1440]) {
  test(`${width}px: the X pressed from the name field closes the card and the bar`, async ({ page }) => {
    watch(page, 'keyboard designer leaving while naming the kit')
    await page.setViewportSize({ width, height: 900 })
    await seed(page, { colours: true })
    await go(page, '/create/icons')

    await rail(page).getByRole('button', { name: /^Name your project/ }).click()
    await expect(nameField(page)).toBeVisible()
    await nameField(page).focus()
    await nameField(page).fill('Draft name')

    const leave = rail(page).getByRole('button', { name: 'Leave the walkthrough' })
    await leave.focus()
    await page.keyboard.press('Enter')

    await expect(rail(page)).toBeHidden()
    await expect(nameCard(page)).toHaveCount(0)
    await expect(page).toHaveURL(/\/create\/icons$/)
    await expect(page.locator('#main')).toBeFocused()
    expect(await page.locator('#main').evaluate((el) => getComputedStyle(el).outlineStyle)).toBe('none')

    // The next Tab moves into the tool, not back up to the site header.
    await page.keyboard.press('Tab')
    expect(await page.evaluate(() => {
      const el = document.activeElement
      return !!el && el !== document.body && !!document.getElementById('main')?.contains(el)
    }), 'Tab after the X left the tool').toBe(true)
  })
}
