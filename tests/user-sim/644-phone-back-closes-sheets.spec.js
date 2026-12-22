// A PHONE'S BACK BUTTON CLOSES A SHEET BUILT ON useModalDialog OR usePopover, and
// leaves the page, address and scroll position alone. The sign-in popup opts out.
//
// What breaks it, in the source:
//   - the useBackOnPhone call in useModalDialog.js or usePopover.js: Back leaves the page
//   - the replaceState wrapper in useCloseOnBack.js: an address written while a sheet is open is lost
//     from the address on Back
//   - the overlay marker kept in the popstate listener there: an address written from a menu inside a
//     sheet takes the sheet's entry away
//   - the pushState wrapper there: the jump from /info or a navigation leaves a spare entry
//   - `hold` there: a page change made just after a sheet closes is undone
//   - `back: false` in LoginPopup.jsx: the popup takes its own entry, and the first Back
//     closes it instead of the sheet under it
//   - `back: false` in ProUpgradeModal.jsx or ProUpgradeLayer.jsx: the dialog takes an entry
import { test, expect } from './base.js'
import { go, watch, openChosenDialog, overlaysSettled, signIn } from './helpers.js'

test.use({ hasTouch: true, isMobile: true })

const SHEETS = [
  { name: 'gradient filters', path: '/discover/gradients', opener: '.lbry-filtersbtn', sheet: '.lbry-sheet-layer [role="dialog"]' },
  { name: 'icon filters', path: '/create/icons', opener: 'button.ibub-chip:has-text("Filters")', sheet: '.ibub-sheet' },
  { name: 'type scale settings', path: '/create/type-scale', opener: '[aria-controls="tsc-sheet"]', sheet: '#tsc-sheet[role="dialog"]' },
  { name: 'Info centre jump menu', path: '/info', opener: '.ic-jump', sheet: '.menu-select-list' },
]

const entry = (page) => page.evaluate(() => ({ idx: history.state?.idx, overlays: (history.state?.__overlays || []).length }))
const path = (page) => new URL(page.url()).pathname

async function open(page, s) {
  await page.locator(s.opener).first().tap()
  await expect(page.locator(s.sheet)).toBeVisible()
  await expect.poll(async () => (await entry(page)).overlays, `${s.name} has no history entry`).toBe(1)
}

for (const [width, height] of [[390, 844], [360, 640]]) {
  for (const s of SHEETS) {
    test(`${s.name} at ${width}x${height}: Back twice over two openings stays on the page`, async ({ page }) => {
      watch(page, 'someone on a phone pressing Back with a sheet open')
      await page.setViewportSize({ width, height })
      await go(page, s.path)
      const before = { url: page.url(), y: await page.evaluate(() => window.scrollY), ...(await entry(page)) }
      for (let i = 0; i < 2; i += 1) {
        await open(page, s)
        await page.goBack()
        await expect(page.locator(s.sheet)).toBeHidden()
        await expect.poll(async () => ({ url: page.url(), y: await page.evaluate(() => window.scrollY), ...(await entry(page)) })).toEqual(before)
        await expect(page.locator(s.opener).first()).toBeFocused()
      }
      await open(page, s)
      await page.keyboard.press('Escape')
      await expect(page.locator(s.sheet)).toBeHidden()
      await overlaysSettled(page, s.name)
      expect((await entry(page)).idx).toBe(before.idx)
    })
  }
}

test('jumping from the Info centre sheet adds one entry, so one Back returns', async ({ page }) => {
  watch(page, 'someone jumping to a section on a phone')
  await page.setViewportSize({ width: 390, height: 844 })
  await go(page, '/discover/gradients')
  await go(page, '/info')
  await open(page, SHEETS[3])
  await page.getByRole('option').nth(2).tap()
  await expect.poll(() => new URL(page.url()).hash).not.toBe('')
  await page.goBack()
  await expect.poll(() => new URL(page.url()).hash).toBe('')
  expect(path(page)).toBe('/info')
})

// The write is made the way the router makes it, with state that knows nothing of
// overlays. No sheet's own control serves: the pages whose sheets write the
// address also write it again from their own state, which hides a lost write.
test('an address written while a sheet is open survives closing it by Back', async ({ page }) => {
  watch(page, 'someone filtering on a phone')
  await page.setViewportSize({ width: 390, height: 844 })
  await go(page, '/info')
  await go(page, '/discover/gradients')
  await open(page, SHEETS[0])
  await page.evaluate(() => {
    const state = { ...history.state }
    delete state.__overlays
    history.replaceState(state, '', '?written=1')
  })
  await page.goBack()
  await expect(page.locator(SHEETS[0].sheet)).toBeHidden()
  await overlaysSettled(page, 'the gradient filters')
  await expect.poll(() => new URL(page.url()).search).toBe('?written=1')
  expect(path(page)).toBe('/discover/gradients')
})

// The Escape key and an in-app link, both pressed from inside the page, so that
// the time between them is exact.
const pressEscape = `document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))`
const clickTools = `document.querySelector('a[href="/tools"]').click()`

async function landsOnTools(page, from, what) {
  await expect.poll(() => path(page), what).toBe('/tools')
  await overlaysSettled(page, what)
  // Long enough for a step back still on its way to undo the page change.
  await page.waitForTimeout(400)
  expect(path(page), what).toBe('/tools')
  await page.goBack()
  await expect.poll(() => path(page), what).toBe(from)
  expect((await entry(page)).overlays, `${what}: a spare overlay entry is left`).toBe(0)
}

// A menu opened inside the type scale's settings sheet: two entries.
async function openNested(page) {
  await go(page, '/create/type-scale')
  await open(page, SHEETS[2])
  await page.locator('#tsc-sheet [aria-haspopup]:visible').first().tap()
  await expect.poll(async () => (await entry(page)).overlays).toBe(2)
}

for (const delay of [0, 1, 3, 8, 20]) {
  test(`a page change ${delay}ms after a sheet closes is kept`, async ({ page }) => {
    test.setTimeout(120000)
    watch(page, 'someone closing a sheet and moving on')
    await page.setViewportSize({ width: 390, height: 844 })
    for (let i = 0; i < 10; i += 1) {
      await go(page, '/discover/gradients')
      await open(page, SHEETS[0])
      await page.evaluate(`{ ${pressEscape}; setTimeout(() => ${clickTools}, ${delay}) }`)
      await landsOnTools(page, '/discover/gradients', `delay ${delay}, round ${i + 1}`)
    }
  })

  test(`a page change ${delay}ms after two overlays close is kept`, async ({ page }) => {
    test.setTimeout(120000)
    watch(page, 'someone closing a menu and a sheet and moving on')
    await page.setViewportSize({ width: 390, height: 844 })
    for (let i = 0; i < 10; i += 1) {
      await openNested(page)
      await page.evaluate(`{ ${pressEscape}; setTimeout(() => { ${pressEscape}; setTimeout(() => ${clickTools}, ${delay}) }, 0) }`)
      await landsOnTools(page, '/create/type-scale', `delay ${delay}, round ${i + 1}`)
    }
  })
}

test('nested overlays close one for each Back', async ({ page }) => {
  watch(page, 'someone backing out of a menu inside a sheet')
  await page.setViewportSize({ width: 390, height: 844 })
  await openNested(page)
  await page.goBack()
  await expect.poll(async () => (await entry(page)).overlays).toBe(1)
  await expect(page.locator(SHEETS[2].sheet)).toBeVisible()
  await page.goBack()
  await expect(page.locator(SHEETS[2].sheet)).toBeHidden()
  expect(path(page)).toBe('/create/type-scale')
})

for (const how of ['Back', 'Escape']) {
  test(`an address written from a menu inside a sheet survives closing both by ${how}`, async ({ page }) => {
    watch(page, 'someone changing a setting in a menu inside a sheet')
    await page.setViewportSize({ width: 390, height: 844 })
    await openNested(page)
    const { idx } = await entry(page)
    await page.evaluate(() => {
      const state = { ...history.state }
      delete state.__overlays
      history.replaceState(state, '', '?written=1')
    })
    const shut = () => (how === 'Back' ? page.goBack() : page.evaluate(pressEscape))
    await shut()
    await expect.poll(async () => (await entry(page)).overlays, 'the sheet under the menu keeps its entry').toBe(1)
    await expect(page.locator(SHEETS[2].sheet)).toBeVisible()
    expect(new URL(page.url()).search).toBe('?written=1')
    await shut()
    await expect(page.locator(SHEETS[2].sheet)).toBeHidden()
    await overlaysSettled(page, 'the sheet')
    await expect.poll(() => new URL(page.url()).search).toBe('?written=1')
    expect(path(page)).toBe('/create/type-scale')
    expect((await entry(page)).idx).toBe(idx)
  })
}

// Both tools fit a 390x844 phone without scrolling, so these use a phone on its side.
// The browser saves a scroll position when an overlay's entry is added and puts it back when
// the entry goes; the page has to end where it was before the sheet opened.
const scrollTop = (page) => page.evaluate(() => Math.round(window.scrollY))
const scrollPage = async (page, top) => {
  await page.evaluate((y) => window.scrollTo({ top: y, behavior: 'instant' }), top)
  await expect.poll(() => scrollTop(page), 'the page is tall enough to scroll').toBe(top)
}
// Not a tap: Playwright scrolls the page to a control before tapping it.
const press = (page, selector) => page.locator(selector).first().evaluate((el) => el.click())

for (const s of [
  { name: 'font family', path: '/create/font-pair', size: [664, 390], y: 200, opener: '.fpr-pill', sheet: '[role="dialog"]:has([aria-label="Close heading family"])', close: '[aria-label="Close heading family"]' },
  { name: 'type scale settings', path: '/create/type-scale', size: [664, 390], y: 40, opener: '.tsc-dock-ratio', sheet: '#tsc-sheet[role="dialog"]', close: '.tsc-sheet-done' },
  // The page moves up when this one opens, and nothing in the app moves it back.
  { name: 'gradient colour', path: '/create/gradient', size: [390, 664], y: 170, opener: '.grd-stop-swatch', moves: true },
]) {
  for (const how of s.close ? ['the close button', 'Back'] : ['Escape', 'Back']) {
    test(`the ${s.name} sheet closed by ${how} leaves the page where it was`, async ({ page }) => {
      watch(page, 'someone opening and closing a sheet part way down a page')
      await page.setViewportSize({ width: s.size[0], height: s.size[1] })
      await go(page, s.path)
      await scrollPage(page, s.y)
      await press(page, s.opener)
      if (s.sheet) await expect(page.locator(s.sheet)).toBeVisible()
      await expect.poll(async () => (await entry(page)).overlays).toBe(1)
      if (s.moves) await expect.poll(() => scrollTop(page), 'the page moves to keep the swatch in view').toBeGreaterThan(s.y)
      if (how === 'Back') await page.goBack()
      else if (how === 'Escape') await page.keyboard.press('Escape')
      else await press(page, s.close)
      await overlaysSettled(page, s.name)
      await expect.poll(() => scrollTop(page)).toBe(s.y)
      // Long enough for a late restore to show.
      await page.waitForTimeout(400)
      expect(await scrollTop(page)).toBe(s.y)
      expect(path(page)).toBe(s.path)
      expect(await page.evaluate(() => history.scrollRestoration)).toBe('auto')
    })
  }
}

for (const delay of [0, 400]) {
  test(`a page opened ${delay}ms after a sheet closes starts at the top, and Back returns to the place left`, async ({ page }) => {
    watch(page, 'someone closing a sheet part way down a page and moving on')
    await page.setViewportSize({ width: 390, height: 844 })
    await go(page, '/discover/gradients')
    await scrollPage(page, 1500)
    await press(page, SHEETS[0].opener)
    await expect.poll(async () => (await entry(page)).overlays).toBe(1)
    await page.evaluate(`{ ${pressEscape}; setTimeout(() => ${clickTools}, ${delay}) }`)
    await expect.poll(() => path(page)).toBe('/tools')
    await overlaysSettled(page, 'the gradient filters')
    await page.waitForTimeout(400)
    expect(await scrollTop(page)).toBe(0)
    await page.goBack()
    await expect.poll(() => path(page)).toBe('/discover/gradients')
    await expect.poll(() => scrollTop(page)).toBe(1500)
  })
}

test('a page change from stacked overlays leaves no spare entry', async ({ page }) => {
  watch(page, 'someone following a link from a menu inside a sheet')
  await page.setViewportSize({ width: 390, height: 844 })
  await openNested(page)
  await page.evaluate(clickTools)
  await landsOnTools(page, '/create/type-scale', 'both open')
})

test('the sign-in popup takes no history entry, so Back leaves the page', async ({ page }) => {
  watch(page, 'someone signing in on a phone')
  await page.setViewportSize({ width: 390, height: 844 })
  await go(page, '/info')
  // Opened from inside the menu sheet, on /learn/help: one overlay handing over to another.
  await openChosenDialog(page)
  await expect(page.getByRole('dialog')).toBeVisible()
  await overlaysSettled(page, 'the menu sheet')
  await page.goBack()
  await expect.poll(() => path(page)).toBe('/info')
})

test('with sign-in open over a sheet, Back closes the sheet and then leaves the page', async ({ page }) => {
  watch(page, 'someone asked to sign in with a sheet open')
  await page.setViewportSize({ width: 390, height: 844 })
  await go(page, '/info')
  await go(page, '/discover/gradients')
  await open(page, SHEETS[0])
  // The sheet covers the header's button, so it is pressed from inside the page.
  await page.evaluate(() => [...document.querySelectorAll('button, a')]
    .find((el) => el.getClientRects().length && /^\s*log in\s*$/i.test(el.textContent)).click())
  const signInDialog = page.getByRole('dialog').filter({ has: page.locator('input[type="email"]') })
  await expect(signInDialog).toBeVisible()
  await page.goBack()
  await expect(page.locator(SHEETS[0].sheet)).toBeHidden()
  await expect(signInDialog).toBeVisible()
  expect(path(page)).toBe('/discover/gradients')
  await page.goBack()
  await expect.poll(() => path(page)).toBe('/info')
})

test('the Pro sign-up layer takes no overlay entry', async ({ page }) => {
  watch(page, 'someone looking at Pro sign-up on a phone')
  await page.setViewportSize({ width: 390, height: 844 })
  await go(page, '/plans?up=1')
  await expect(page.getByRole('dialog')).toBeVisible()
  expect((await entry(page)).overlays).toBe(0)
})

test('the upgrade dialog takes no overlay entry', async ({ page }) => {
  watch(page, 'someone on the free plan pressing a Pro control on a phone')
  await page.setViewportSize({ width: 390, height: 844 })
  await signIn(page, { plan: 'free' })
  await go(page, '/create/icons')
  await page.locator('.ig .ic').first().click()
  await expect(page.locator('.ied-ground')).toBeVisible({ timeout: 20_000 })
  const before = await entry(page)
  await page.getByRole('radiogroup', { name: 'Line style' }).getByRole('radio', { name: /^Sharp/ }).click()
  await expect(page.getByRole('dialog', { name: 'The Sharp line style is Pro', exact: true })).toBeVisible()
  expect(await entry(page)).toEqual(before)
})
