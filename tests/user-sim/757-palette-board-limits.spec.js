// The Palette board holds what the plan includes: a bigger shared palette opens at the free size and says so, and a colour being
// tried shows without its code until the plan has it.
import { test, expect } from './base.js'
import { go, signIn, watch } from './helpers.js'
import { kitRail } from './kit-bar.js'
import { openColourMenu } from './palette-helpers.js'

const TEN = ['14224A', '249EAF', 'F2C14E', '2563EB', 'C0392B', '6B7280', '10B981', 'F97316', 'D651A6', '7C3AED']
const link = (n) => `/create/palette?c=${TEN.slice(0, n).join(',')}`
const cols = (page) => page.locator('.pal-col')
const codes = (page) => page.locator('.pal-hex').allTextContents()
const saved = (page) => page.evaluate(() => (JSON.parse(localStorage.getItem('vs-current-design') || '{}').palette?.colors || []).length)
const start = async (page, who, path) => {
  watch(page, `${who} on the Palette page`)
  if (who !== 'signed out') await signIn(page, { plan: who })
  await go(page, path)
  await expect(cols(page).first()).toBeVisible()
}
// Every code the page says out loud or shows, in words, names and tips.
const said = (page) => page.locator('.plb').evaluate((el) => [...new Set(([el.innerText, ...[...el.querySelectorAll('[aria-label],[title]')]
  .flatMap((n) => [n.getAttribute('aria-label') || '', n.title || ''])].join(' ').match(/#[0-9A-Fa-f]{6}\b/g) || []).map((c) => c.toUpperCase()))])

for (const who of ['signed out', 'free']) {
  test.describe(who, () => {
    // MUTATION: keep the trim for saved palettes only.
    test('a shared palette of ten opens with eight, says so, and stays at eight', async ({ page }) => {
      await start(page, who, link(10))
      await expect(cols(page)).toHaveCount(8)
      const note = page.locator('.plb-trimmed')
      await expect(note).toContainText('The first 8 of 10 colours are here. Pro shows all 10.')
      await expect.poll(() => saved(page)).toBe(8)
      await note.getByRole('button', { name: 'See what Pro adds' }).click()
      const offer = page.getByRole('dialog', { name: /Room for 10 colours/ })
      await expect(offer).toBeVisible()
      if (who === 'signed out') await expect(offer).toContainText('You were about to open all 10 colours.')
      await page.keyboard.press('Escape')
      await expect(page.getByRole('dialog')).toHaveCount(0)
      await page.getByRole('button', { name: /^Randomise/ }).first().click()
      await expect(note, 'the line stays after the palette has changed').toHaveCount(0)
      await expect(cols(page)).toHaveCount(8)
      await page.keyboard.press('Control+z')
      await expect(cols(page)).toHaveCount(8)
      await expect(note, 'the line came back with Undo').toHaveCount(0)
    })

    // MUTATION: draw every code whatever is being tried.
    test('a ninth colour being tried shows without its code, and goes on closing', async ({ page }) => {
      await start(page, who, link(8))
      const before = await codes(page)
      await page.getByRole('button', { name: 'Add a colour' }).first().click()
      const offer = page.getByRole('dialog', { name: /Keep all 9 colours/ })
      await expect(offer).toBeVisible()
      await expect(cols(page)).toHaveCount(9)
      await expect(cols(page).filter({ has: page.getByLabel('Code comes with Pro') })).toHaveCount(1)
      expect((await said(page)).filter((c) => !before.includes(c)), 'a tried code is on the page').toEqual([])
      await page.keyboard.press('Escape')
      await expect(cols(page)).toHaveCount(8)
      expect(await codes(page)).toEqual(before)
    })

    test('a colour system being tried shows without its codes, with a colour panel open too', async ({ page }) => {
      await page.setViewportSize({ width: 1440, height: 900 })
      await start(page, who, link(5))
      const before = await codes(page)
      await (await openColourMenu(page, 1)).getByRole('menuitem', { name: /^Tints/ }).click()
      await expect(page.locator('.pal-dock.one')).toBeVisible()
      // Without a pointer: a press on the control would close the panel by itself.
      await page.locator('.pal-bar').getByRole('button', { name: /^System|Colour system/ }).focus()
      await page.keyboard.press('Enter')
      const system = page.getByRole('menuitemradio', { name: /^Triadic/ }).or(page.getByRole('option', { name: /^Triadic/ })).first()
      await expect(system).toBeVisible()
      await expect(page.locator('.pal-dock.one'), 'the panel is still open here').toBeVisible()
      await system.evaluate((el) => el.click()) // chosen without a pointer press
      const offer = page.getByRole('dialog', { name: /Keep your Triadic palette/ })
      await expect(offer).toBeVisible()
      await expect(page.getByLabel('Code comes with Pro').first()).toBeAttached()
      await expect(page.locator('.pal-dock.one')).toHaveCount(0)
      expect((await said(page)).filter((c) => !before.includes(c)), 'a tried code is on the page').toEqual([])
      await page.keyboard.press('Escape')
      await expect(offer).toHaveCount(0)
      await expect.poll(() => codes(page)).toEqual(before)
    })
  })
}

const keepTen = (page) => page.addInitScript((c) => {
  if (sessionStorage.getItem('seeded')) return
  sessionStorage.setItem('seeded', '1')
  localStorage.setItem('vs-current-design', JSON.stringify({ palette: { base: c[0], harmony: 'auto', extraColors: [], locked: [], activeIdx: 0, colors: c, baseColors: c } }))
}, TEN.map((c) => `#${c}`))

// MUTATION: write the board to the project whatever it is showing.
test('free: a saved palette of ten keeps all ten saved after going to Check contrast', async ({ page }) => {
  await keepTen(page)
  await start(page, 'free', '/create/palette')
  await expect(cols(page)).toHaveCount(8)
  await cols(page).first().click({ button: 'right' })
  await page.getByRole('menuitem', { name: 'Check contrast' }).click()
  await page.waitForURL(/contrast/)
  await page.waitForTimeout(800)
  expect(await saved(page)).toBe(10)
})

// MUTATION: let Next keep a board that is only being shown.
test('free: a saved palette of ten keeps all ten saved after Next in the walkthrough', async ({ page }) => {
  await keepTen(page)
  await page.addInitScript(() => { localStorage.setItem('vs-uikit-guide', '1'); localStorage.setItem('vs-uikit-guide-seen', '1') })
  await start(page, 'free', '/create/palette')
  await expect(cols(page)).toHaveCount(8)
  await kitRail(page).getByRole('button', { name: /^Next/ }).click()
  await page.waitForURL((url) => !url.pathname.endsWith('/palette'))
  await page.waitForTimeout(800)
  expect(await saved(page)).toBe(10)
})

// MUTATION: let the save after the trim run again once something tried is closed.
test('free: a saved palette of ten keeps all ten saved after trying a colour or a system and closing it', async ({ page }) => {
  await keepTen(page)
  await start(page, 'free', '/create/palette')
  await expect(cols(page)).toHaveCount(8)
  await page.getByRole('button', { name: 'Add a colour' }).first().click()
  await expect(page.getByRole('dialog', { name: /Keep all 9 colours/ })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(cols(page)).toHaveCount(8)
  await page.waitForTimeout(900)
  expect(await saved(page), 'closing the offer shortened the saved palette').toBe(10)
  await page.getByRole('button', { name: /^Lock/ }).first().click()
  await page.waitForTimeout(900)
  expect(await saved(page), 'a lock shortened the saved palette').toBe(10)
  // A change of their own is saved as usual.
  await page.getByRole('button', { name: /^Randomise/ }).first().click()
  await expect.poll(() => saved(page)).toBe(8)
})

// MUTATION: let the trim run while something is being tried.
test('a colour added before the plan is known leaves a free palette at eight', async ({ page }) => {
  watch(page, 'a free member pressing Add before the plan has loaded')
  await signIn(page, { plan: 'free', authDelay: 2500 })
  await go(page, `/create/palette?c=${TEN.slice(0, 9).join(',')}`)
  await page.getByRole('button', { name: 'Add a colour' }).first().click()
  await expect(cols(page)).toHaveCount(10)
  await page.waitForTimeout(3500)
  await page.keyboard.press('Escape')
  await expect(cols(page)).toHaveCount(8)
})

test('Pro: a shared palette of ten opens whole, with every code and no line', async ({ page }) => {
  await start(page, 'pro', link(10))
  await page.waitForTimeout(1500)
  await expect(cols(page)).toHaveCount(10)
  expect(await codes(page)).toEqual(TEN.map((c) => `#${c}`))
  await expect(page.locator('.plb-trimmed')).toHaveCount(0)
})

// Pro can begin with the page open: a purchase in another tab, or signing in to a Pro account from here.
const goPro = (page) => page.evaluate((uid) => window.__UIL4B_TEST_STORE__.set(`users/${uid}`, {
  subscription: { status: 'active', interval: 'monthly', currentPeriodEnd: Date.now() + 30 * 86_400_000, cancelAtPeriodEnd: false },
}, true), 'test-uid-free')
const HEX = TEN.map((c) => `#${c}`)
const randomise = (page) => page.getByRole('button', { name: /^Randomise/ }).first()

test.describe('Pro begins with the page open', () => {
  // MUTATION: leave the board at eight when the plan changes.
  for (const [what, path] of [['a saved palette', '/create/palette'], ['a shared palette', link(10)]]) {
    test(`${what} of ten shows all ten, and the next change saves ten`, async ({ page }) => {
      if (!path.includes('?')) await keepTen(page)
      await start(page, 'free', path)
      await expect(cols(page)).toHaveCount(8)
      await page.waitForTimeout(500)
      await goPro(page)
      await expect.poll(() => codes(page)).toEqual(HEX)
      await expect(page.locator('.plb-trimmed')).toHaveCount(0)
      await page.waitForTimeout(500)
      expect(await saved(page)).toBe(10)
      await randomise(page).click()
      await expect(cols(page)).toHaveCount(10)
      await page.waitForTimeout(500)
      expect(await saved(page), 'the first change on Pro saved fewer').toBe(10)
      await page.keyboard.press('Control+z')
      await expect.poll(() => codes(page), 'Undo did not go back to all ten').toEqual(HEX)
    })
  }

  test('signing in to a Pro account on the page opens the other two colours', async ({ page }) => {
    watch(page, 'a Pro member who opened a shared palette before signing in')
    await signIn(page, { plan: 'pro', lateSignIn: true })
    await go(page, link(10))
    await expect(cols(page)).toHaveCount(8)
    await page.waitForFunction(() => window.__UIL4B_TEST_AUTH__, null, { timeout: 20000 })
    await page.evaluate(() => window.__UIL4B_TEST_AUTH__.signInNow())
    await expect.poll(() => codes(page)).toEqual(HEX)
  })

  test('a lock on a hidden colour comes back with it, and one set meanwhile stays', async ({ page }) => {
    await page.addInitScript((c) => { if (!localStorage.getItem('vs-current-design')) localStorage.setItem('vs-current-design', JSON.stringify({ palette: { base: c[0], harmony: 'auto', extraColors: [], locked: [9], activeIdx: 0, colors: c } })) }, HEX)
    await start(page, 'free', '/create/palette')
    await expect(cols(page)).toHaveCount(8)
    await page.getByRole('button', { name: /^Lock/ }).first().click()
    await goPro(page)
    await expect(cols(page)).toHaveCount(10)
    await randomise(page).click()
    await expect.poll(async () => (await codes(page))[4]).not.toBe(HEX[4])
    const now = await codes(page)
    expect([now[0], now[9]]).toEqual([HEX[0], HEX[9]])
  })

  // MUTATION: put the hidden colours back whatever has been done since.
  test('a palette changed on Free stays as the person left it', async ({ page }) => {
    await start(page, 'free', link(10))
    await expect(cols(page)).toHaveCount(8)
    await randomise(page).click()
    await expect(page.locator('.plb-trimmed')).toHaveCount(0)
    const left = await codes(page)
    await goPro(page)
    await page.waitForTimeout(1200)
    expect(await codes(page)).toEqual(left)
  })

  // MUTATION: put the hidden colours back under the colour being tried.
  test('while a colour is being tried, all ten come back once the offer closes', async ({ page }) => {
    await start(page, 'free', link(10))
    await expect(cols(page)).toHaveCount(8)
    await page.getByRole('button', { name: 'Add a colour' }).first().click()
    await expect(page.getByRole('dialog', { name: /Keep all 9 colours/ })).toBeVisible()
    await goPro(page)
    await page.waitForTimeout(600)
    await page.keyboard.press('Escape')
    await expect.poll(() => codes(page)).toEqual(HEX)
  })
})

// MUTATION: stop the line wrapping on a phone.
for (const [width, large] of [[320, false], [390, false], [320, true], [390, true]]) {
  test(`the line reads across a ${width}px phone${large ? ' with text at 200%' : ''}`, async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width, height: 664 }, isMobile: true, hasTouch: true })
    const page = await context.newPage()
    watch(page, 'someone on a phone opening a shared palette')
    if (large) await page.addInitScript(() => document.addEventListener('DOMContentLoaded', () => { document.head.insertAdjacentHTML('beforeend', '<style>html{-webkit-text-size-adjust:200%!important;text-size-adjust:200%!important}</style>') }))
    await go(page, link(10))
    const note = page.locator('.plb-trimmed')
    await expect(note).toBeVisible()
    const size = () => note.evaluate((el) => ({ line: el.offsetHeight, words: el.firstElementChild.offsetWidth / el.offsetWidth, over: el.scrollWidth - el.clientWidth }))
    await expect.poll(async () => (await size()).line).toBeLessThanOrEqual(large ? 220 : 72)
    if (large) expect((await size()).words, 'the words are squeezed beside the button').toBeGreaterThan(0.8)
    expect((await size()).over).toBeLessThanOrEqual(0)
    await context.close()
  })
}
