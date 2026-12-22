// A PHONE'S BACK BUTTON CLOSES A SHEET BUILT ON useModalDialog OR usePopover, and
// leaves the page, address and scroll position alone. The sign-in popup opts out.
//
// What breaks it, in the source:
//   - the useBackOnPhone call in useModalDialog.js or usePopover.js: Back leaves the page
//   - the replaceState wrapper in useCloseOnBack.js: a filter chosen in a sheet is lost
//     from the address on Back
//   - the pushState wrapper there: the jump from /info or a navigation leaves a spare entry
//   - `back: false` in LoginPopup.jsx: Back closes the popup instead of leaving the page
import { test, expect } from './base.js'
import { go, watch, openChosenDialog, overlaysSettled } from './helpers.js'

test.use({ hasTouch: true, isMobile: true })

const SHEETS = [
  { name: 'gradient filters', path: '/discover/gradients', opener: '.lbry-filtersbtn', sheet: '.lbry-sheet-layer [role="dialog"]' },
  { name: 'icon filters', path: '/create/icons', opener: 'button.ibub-chip:has-text("Filters")', sheet: '.ibub-sheet' },
  { name: 'type scale settings', path: '/create/type-scale', opener: '[aria-controls="tsc-sheet"]', sheet: '#tsc-sheet[role="dialog"]' },
  { name: 'Info centre jump menu', path: '/info', opener: '.ic-jump', sheet: '.menu-select-list' },
]

const entry = (page) => page.evaluate(() => ({ idx: history.state?.idx, overlays: (history.state?.__overlays || []).length }))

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
  expect(new URL(page.url()).pathname).toBe('/info')
})

test('an address written from the gradient filters survives closing the sheet by Back', async ({ page }) => {
  watch(page, 'someone filtering gradients on a phone')
  await page.setViewportSize({ width: 390, height: 844 })
  await go(page, '/discover/gradients')
  const plain = page.url()
  await open(page, SHEETS[0])
  await page.locator(`${SHEETS[0].sheet} [aria-pressed="false"], ${SHEETS[0].sheet} [aria-checked="false"]`).first().tap()
  await expect.poll(() => page.url()).not.toBe(plain)
  const filtered = page.url()
  await page.goBack()
  await expect(page.locator(SHEETS[0].sheet)).toBeHidden()
  await expect.poll(() => page.url()).toBe(filtered)
})

test('the sign-in popup opts out: it takes no history entry and Back leaves the page', async ({ page }) => {
  watch(page, 'someone signing in on a phone')
  await page.setViewportSize({ width: 390, height: 844 })
  await go(page, '/info')
  // Opened from inside the menu sheet, on /learn/help: one overlay handing over to another.
  await openChosenDialog(page)
  await expect(page.getByRole('dialog')).toBeVisible()
  await overlaysSettled(page, 'the menu sheet')
  await page.goBack()
  await expect.poll(() => new URL(page.url()).pathname).toBe('/info')
})
