// THE HOMEPAGE'S BUTTONS STAY READABLE UNDER THE POINTER, AND A SECTION THAT NEVER ARRIVES SAYS SO.
//
//   1. A filled button keeps at least 4.5:1 between its words and its fill while hovered, in light and dark.
//      A button whose resting fill follows the theme had one fixed pale hover, so in light its words vanished. The filled Settings buttons were repainted in the colour of their own fill.
//   2. When the Plans file never downloads, the section says so, offers another try and the plans page, and
//      holds no empty space. Offline the reload is not offered, and a keyboard that was on it moves to the
//      heading. Trying again brings the section back. Its status line arrives empty, then fills, so it is read out.
//   3. Where the plan cards stack, the keyboard meets them in the order they are seen.
//   4. No sample line or status line in "Try the tools" is cut at any width from 768 to 1440.
//
// Seen to fail on the build before these changes: all four.
import { test, expect } from './base.js'
import { go, signIn, watch, openTryTool } from './helpers.js'
import { withAvailability } from './price-payload.js'

// The plans page pill renders only on a live price.
const PRICES = withAvailability({ source: { monthly: 'live', yearly: 'live' }, monthly: { aud: 10 }, yearly: { aud: 75 } })

test.use({ locale: 'en-AU' })

const FILLED = [
  ['/', '.ht-go[data-fill="true"]', 'the filled tool link'],
  ['/', '#try-index .mv-more-h a', 'See all tools'],
  ['/', '.hx-pill', 'the exports pill'],
  ['/plans#compare', '.pl-pill', 'the plans page pill'],
]

const ratioOf = (el) => el.evaluate((node) => {
  const cv = document.createElement('canvas').getContext('2d', { willReadFrequently: true })
  const paint = (stack) => {
    cv.clearRect(0, 0, 1, 1)
    for (const c of stack) { cv.fillStyle = c; cv.fillRect(0, 0, 1, 1) }
    return [...cv.getImageData(0, 0, 1, 1).data].slice(0, 3)
  }
  const lum = (rgb) => rgb.map((v) => { const c = v / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4 })
    .reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0)
  const grounds = []
  for (let n = node; n; n = n.parentElement) grounds.unshift(getComputedStyle(n).backgroundColor)
  const [a, b] = [lum(paint(grounds)), lum(paint([...grounds, getComputedStyle(node).color]))]
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)
})

/** Scroll until the button is the thing under its own middle, then point at it. The export cards stack
 *  as the page scrolls, so a card is covered once the next one has slid over it. */
async function bringUnderPointer(page, button) {
  const at = await button.evaluate(async (el) => {
    const middle = () => { const r = el.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 } }
    const clear = () => { const m = middle(); return el.contains(document.elementFromPoint(m.x, m.y)) }
    const start = (el.closest('section') || el).getBoundingClientRect().top + window.scrollY - 400
    for (let y = Math.max(0, start); !clear() && y < document.documentElement.scrollHeight; y += 120) {
      window.scrollTo({ top: y, behavior: 'instant' })
      // A scroll can start a change that plays on: read the button once it has stood still.
      for (let still = 0, was = '', t = 0; still < 4 && t < 240; t++) {
        await new Promise((r) => requestAnimationFrame(r))
        const now = JSON.stringify(middle())
        still = now === was ? still + 1 : 0
        was = now
      }
    }
    return middle()
  })
  await page.mouse.move(at.x, at.y)
}

/** Scroll the whole page once, so every section below the fold has mounted. */
async function mountAll(page) {
  await page.evaluate(() => window.scrollTo(0, 200))
  await expect(page.locator('[data-deferred-hold]')).toHaveCount(0, { timeout: 15000 })
}

for (const theme of ['light', 'dark']) {
  test(`filled buttons keep their words under the pointer, ${theme}`, async ({ page }) => {
    watch(page, 'someone pointing at a filled button')
    await page.route('**/api/get-prices*', (route) => route.fulfill({ json: PRICES }))
    await page.addInitScript((t) => localStorage.setItem('vs-t', t), theme)
    for (const path of ['/', '/plans#compare']) {
      await go(page, path)
      if (path === '/') {
        await mountAll(page)
        // The font tool's link fills once a font is picked.
        await page.locator('.ht-fn-list button[aria-label^="Pick"]').first().evaluate((el) => el.click())
      }
      await expect(page.locator('html')).toHaveAttribute('data-theme', theme)
      for (const [, selector, name] of FILLED.filter(([p]) => p === path)) {
        const button = page.locator(selector).filter({ hasText: /\S/ }).first()
        await expect(button, name).toBeAttached()
        // The pills appear after an action; show them where they sit, to read their own colours.
        await page.addStyleTag({ content: `${selector}{opacity:1!important;visibility:visible!important;transition:none!important}` })
        // One tool of the homepage's four shows at a time: open the one this button is in.
        const tool = await button.evaluate((el) => el.closest('.mv-tool')?.id.at(-1))
        if (tool) {
          await page.locator(`#ht-n-${tool}`).evaluate((el) => el.click())
          await expect(page.locator(`#ht-s-${tool}`)).toHaveJSProperty('inert', false)
          await page.waitForTimeout(600)
        }
        await bringUnderPointer(page, button)
        expect(await button.evaluate((el) => el.matches(':hover')), `POSITIVE CONTROL: ${name} is not hovered`).toBe(true)
        expect(await ratioOf(button), `${name} hovered in ${theme}`).toBeGreaterThanOrEqual(4.5)
      }
    }
  })
}

for (const theme of ['light', 'dark']) {
  test(`the filled Settings buttons keep their words under the pointer, ${theme}`, async ({ page }) => {
    watch(page, 'a Pro account pointing at a filled Settings button')
    await page.addInitScript((t) => localStorage.setItem('vs-t', t), theme)
    await signIn(page, { plan: 'pro', subscription: { status: 'active', interval: 'year', currentPeriodEnd: Date.now() + 90 * 86400e3, cancelAtPeriodEnd: false } })
    await go(page, '/settings')
    await expect(page.locator('html')).toHaveAttribute('data-theme', theme)
    for (const [tab, name] of [['support', 'Manage billing'], ['account', 'Update password']]) {
      await page.locator(`#settab-${tab}`).click()
      if (tab === 'account') await page.getByRole('button', { name: 'Change password' }).click()
      const button = page.locator(`#set-${tab}`).getByRole('button', { name })
      await button.scrollIntoViewIfNeeded()
      await button.hover()
      await page.waitForTimeout(250)
      expect(await button.evaluate((el) => el.matches('.btn-accent:hover')), `POSITIVE CONTROL: ${name} is not a hovered filled button`).toBe(true)
      expect(await ratioOf(button), `${name} hovered in ${theme}`).toBeGreaterThanOrEqual(4.5)
    }
  })
}

for (const width of [1440, 768, 390]) {
  test(`a plans section that never downloads says so and holds no empty space, ${width}`, async ({ page, context }) => {
    watch(page, 'a visitor whose plans file never downloads')
    await page.setViewportSize({ width, height: 800 })
    let blocked = true
    await page.addInitScript(() => {
      window.__said = []
      new MutationObserver(() => {
        const line = document.querySelector('[data-deferred-failed] [role="status"]')
        if (line && window.__said.at(-1) !== line.textContent) window.__said.push(line.textContent)
      }).observe(document, { childList: true, subtree: true, characterData: true })
    })
    await page.route(/\/assets\/(HomeExports|PhonePlans)-[\w-]+\.js(\?.*)?$/, (route) => (blocked ? route.abort('failed') : route.continue()))
    await go(page, '/#plans')
    const box = page.locator('#plans[data-deferred-failed]')
    await expect(box).toBeAttached({ timeout: 20000 })
    await expect(box.getByRole('heading', { name: 'The plans didn’t load' })).toBeVisible()
    await expect(box.getByRole('link', { name: 'See the plans page' })).toHaveAttribute('href', '/plans')
    expect((await box.boundingBox()).height, 'no space is held open for a section that is not coming').toBeLessThan(420)

    await expect(box.getByRole('status')).toContainText('Trying again')
    expect((await page.evaluate(() => window.__said))[0], 'a status line that arrives with its words in it is not read out').toBe('')

    const again = box.getByRole('button', { name: 'Try again' })
    await again.focus()
    await context.setOffline(true)
    await expect(again, 'a reload with no connection would lose the page').toHaveCount(0)
    await expect(box.getByRole('status')).toContainText('offline')
    await expect(box.getByRole('heading'), 'the keyboard keeps its place').toBeFocused()
    await context.setOffline(false)

    blocked = false
    await again.click()
    await expect(page.locator('#plans :is(.hpl-pro, .pho-act)')).toBeVisible({ timeout: 20000 })
    await expect(page).toHaveURL(/\/#plans$/)
    await expect(page.locator('#plans h2'), 'the page comes back at the plans').toBeInViewport({ timeout: 15000 })
  })
}

for (const width of [768, 1024, 1440]) {
  test(`the plan cards are read in the order they are seen, ${width}`, async ({ page }) => {
    watch(page, 'a keyboard visitor comparing the plans')
    await page.setViewportSize({ width, height: 900 })
    await go(page, '/#plans')
    await expect(page.locator('#plans .hpl-card')).toHaveCount(2)
    const cards = await page.locator('#plans .hpl-card').evaluateAll((els) => els.map((el) => {
      const r = el.getBoundingClientRect()
      return { x: r.x, y: r.y, pro: el.classList.contains('hpl-pro') }
    }))
    expect(cards[0].pro, width < 1200 ? 'stacked, Pro leads' : 'side by side, Free leads').toBe(width < 1200)
    expect(cards[1].y > cards[0].y || (cards[1].y === cards[0].y && cards[1].x > cards[0].x), 'the second card in the document is seen second').toBe(true)
  })
}

// Every 16px from 768 to 1440. Each new width lays the whole homepage out again, so one test that took all 43 ran
// up to its time limit on a busy machine. In three parts, each has its own.
const WIDTHS = Array.from({ length: 43 }, (_, i) => 768 + i * 16)
const PARTS = [WIDTHS.slice(0, 15), WIDTHS.slice(15, 29), WIDTHS.slice(29)]

/** The font tool open, with a family's own face on show. */
async function openFonts(page) {
  await go(page, '/#try')
  await mountAll(page)
  await openTryTool(page, 2)
  await expect(page.locator('#ht-s-2 .ht-fn-row:not([data-load="true"]) .ht-fn-spec').nth(1)).toBeVisible()
}

for (const widths of PARTS) test(`no line in Try the tools is cut from ${widths[0]} to ${widths.at(-1)}`, async ({ page }) => {
  watch(page, 'a visitor reading the tools at any window width')
  await page.setViewportSize({ width: 1024, height: 800 })
  await openFonts(page)
  const cut = []
  for (const width of widths) {
    await page.setViewportSize({ width, height: 800 })
    cut.push(...await page.evaluate(async (w) => {
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
      const shown = (what) => [...document.querySelectorAll(what)].filter((el) => el.offsetWidth)
      const samples = shown('.ht-fn-spec')
      const status = shown('.ht-ln')
      // Each of the four tools has a status line. The list of sample lines is on show above 1024.
      const missing = [status.length !== 4 && `${w}: ${status.length} status lines`, w > 1024 && !samples.length && `${w}: no sample line`]
      return [...missing.filter(Boolean), ...[...samples, ...status]
        .filter((el) => el.scrollWidth > el.clientWidth)
        .map((el) => `${w}: ${el.innerText.trim()} (${getComputedStyle(el).fontFamily.split(',')[0]})`)]
    }, width))
  }
  expect(cut).toEqual([])
})

test('the narrowest tool cards take slightly wider letters without a cut line', async ({ page }) => {
  watch(page, 'a visitor whose letters are drawn a little wider')
  await page.setViewportSize({ width: 1024, height: 800 })
  await openFonts(page)
  // A little wider than this machine draws them.
  await page.addStyleTag({ content: '.ht-ln { letter-spacing: .02em }' })
  const lines = await page.locator('.ht-ln').evaluateAll((els) => els.filter((el) => el.offsetWidth).map((el) => ({
    text: el.innerText.trim(), cut: el.scrollWidth > el.clientWidth, foot: el.parentElement.offsetHeight, height: el.offsetHeight,
  })))
  expect(lines.length).toBeGreaterThan(2)
  expect(lines.filter((l) => l.cut || l.height > 36), 'a wider letter cuts a line').toEqual([])
  expect([...new Set(lines.map((l) => l.foot))], 'a wrapped line makes its bar taller').toEqual([60])
})

test('a damaged photo in the File Converter leaves the sample on show and says so', async ({ page }) => {
  await go(page, '/#try')
  await mountAll(page)
  await page.locator('#ht-n-3').click()
  const tool = page.locator('#ht-s-3')
  await tool.locator('input.ht-cv-file').setInputFiles([{ name: 'holiday.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('not a picture') }])
  await expect(tool.getByText('“holiday.jpg” won’t open. Try another photo.')).toBeVisible()
  await expect(tool.locator('.ht-cv-name'), 'the sample is not called by the other file’s name').not.toHaveText('holiday.jpg')
  // Mutation: draw the chosen photo whether or not it opened.
  await expect(tool.getByRole('img', { name: 'The photo you chose' })).toHaveCount(0)
  await expect.poll(() => tool.locator('.ht-cv-thumb img').evaluate((el) => el.naturalWidth)).toBeGreaterThan(0)
})

for (const widths of PARTS) test(`three picked fonts are named in full from ${widths[0]} to ${widths.at(-1)}`, async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 900 })
  await openFonts(page)
  const third = page.locator('.ht-fn-pick[aria-pressed="false"]').first()
  await third.click()
  const line = page.locator('.ht-fn-tray .ht-fn-trn')
  await expect(line).toHaveText(/, .+ and /)
  const cut = []
  for (const width of widths) {
    await page.setViewportSize({ width, height: 900 })
    // Mutation: keep the line on one row.
    const [over, height] = await line.evaluate((el) => [el.scrollWidth - el.clientWidth, el.offsetHeight])
    if (over > 0 || !height || height > 36) cut.push(width)
  }
  expect(cut).toEqual([])
})

for (const width of [768, 1440]) {
  test(`a link to a section focuses its heading without drawing a box round it, ${width}px`, async ({ context }) => {
    let page
    const box = () => page.evaluate(() => getComputedStyle(document.activeElement).outlineStyle)
    for (const [hash, heading] of [['top', '#top'], ['bookmarks', '#bm-h'], ['try', '#try-h'], ['exports', '#exports-h'], ['examples', '#examples-h'], ['plans', '#plans-h'], ['start', '#start-h']]) {
      // A page of its own each time, so every link is an arrival.
      await page?.close()
      page = await context.newPage()
      await page.setViewportSize({ width, height: 900 })
      await go(page, `/#${hash}`)
      await expect(page.locator(heading)).toBeFocused({ timeout: 15000 })
      // Mutation: drop the :focus rule in home-tokens.css.
      expect(await box(), `#${hash} draws a box`).toBe('none')
    }
    // The ring still shows on something you can press.
    await page.keyboard.press('Tab')
    expect(await page.evaluate(() => document.activeElement.matches('a, button'))).toBe(true)
    expect(await box(), 'a control lost its ring').not.toBe('none')
  })
}
