// CONTRAST CHECKER: the pair a person is on is kept in the address (CON-06).
//
// A reload, Back after leaving and the address opened elsewhere all show the same two colours. The write
// replaces the entry and happens a few times a second at most, however fast the colour changes. A pair
// that arrives in the address wins over the saved palette's own worst pair.
//
// BREAK: remove the useAddressPair(...) call from src/pages/ContrastChecker.jsx; every test here fails
// but the arrival one. Raise no write on popstate (drop `resync`); the sheet test fails.
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'

const PALETTE = ['#1E3A8A', '#F59E0B', '#0F766E', '#F7F7F4', '#0B1220']
const fg = (page) => page.locator('#cc-fg')
const bg = (page) => page.locator('#cc-bg')
const pairIn = (url) => ['fg', 'bg'].map((k) => new URL(url).searchParams.get(k))
const expectPair = async (page) => {
  await expect(fg(page)).toHaveValue('#112233')
  await expect(bg(page)).toHaveValue('#EEDDCC')
}

test('both colours changed: reload, Back and the copied address keep them', async ({ page, context }) => {
  watch(page, 'someone checking their own two colours')
  await go(page, '/create/contrast')
  const entries = await page.evaluate(() => history.length)
  await fg(page).fill('#112233')
  await bg(page).fill('#EEDDCC')
  await expect.poll(() => pairIn(page.url())).toEqual(['112233', 'EEDDCC'])
  expect(await page.evaluate(() => history.length), 'replaced, never pushed').toBe(entries)

  await page.reload()
  await expectPair(page)
  const address = page.url()
  await go(page, '/learn/colour-contrast')
  await page.goBack()
  await expectPair(page)

  const other = await context.newPage()
  await go(other, address)
  await expectPair(other)
})

test('a fast run of changes writes the address a few times, not once per change', async ({ page }) => {
  await go(page, '/create/contrast?fg=1F2937&bg=F8FAFC')
  await page.evaluate(() => {
    const real = history.replaceState.bind(history)
    window.__writes = 0
    history.replaceState = (...args) => { window.__writes += 1; return real(...args) }
  })
  const started = Date.now()
  for (let i = 10; i < 40; i++) await fg(page).fill(`#0000${i}`)
  await expect.poll(() => pairIn(page.url())[0]).toBe('000039')
  const writes = await page.evaluate(() => window.__writes)
  expect(writes).toBeGreaterThan(0)
  expect(writes).toBeLessThanOrEqual(Math.ceil((Date.now() - started) / 250) + 1)
})

test('a pair in the address wins over the saved palette on arrival, and is left as it came', async ({ page }) => {
  await page.addInitScript((colors) => {
    localStorage.setItem('vs-current-design', JSON.stringify({ palette: { base: colors[0], harmony: 'auto', extraColors: [], locked: [], activeIdx: 0, colors } }))
  }, PALETTE)
  await go(page, '/create/contrast?fg=112233&bg=EEDDCC')
  await expectPair(page)
  expect(new URL(page.url()).search).toBe('?fg=112233&bg=EEDDCC')
})

test('390x844: a colour changed in the Details sheet is still in the address after the sheet closes', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })
  const page = await ctx.newPage()
  await go(page, '/create/contrast?fg=9CA3AF&bg=FFFFFF')
  await page.locator('.cc .cc-details').click()
  const sheet = page.getByRole('dialog', { name: 'Details' })
  await sheet.getByRole('button', { name: /^Use #[0-9A-F]{6} for the text$/ }).click()
  const chosen = (await fg(page).inputValue()).slice(1)
  expect(chosen).not.toBe('9CA3AF')
  await expect.poll(() => pairIn(page.url())[0]).toBe(chosen)
  await sheet.getByRole('button', { name: 'Close details' }).click()
  await expect(sheet).toHaveCount(0)
  await page.waitForTimeout(500) // the sheet's own history step back lands after it has gone
  expect(pairIn(page.url())).toEqual([chosen, 'FFFFFF'])
  await ctx.close()
})

// BREAK: drop the effect on the router's key; the bare address stays and a reload shows the default pair.
test('choosing Contrast Checker again from the Tools menu keeps the pair in the address', async ({ page }) => {
  watch(page, 'someone picking the tool they are already on')
  await page.setViewportSize({ width: 1440, height: 900 })
  await go(page, '/create/contrast?fg=112233&bg=EEDDCC')
  await page.getByRole('button', { name: 'Tools menu', exact: true }).click()
  await page.getByRole('region', { name: 'Tools menu' }).getByRole('link', { name: /Contrast/ }).first().click()
  await expect.poll(() => pairIn(page.url())).toEqual(['112233', 'EEDDCC'])
  await page.reload()
  await expectPair(page)
})
