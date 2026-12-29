// The Pro popup a tool page opens when a Free or signed-out person tries a Pro
// action: one offer dialog at desktop widths, a bottom sheet under 768px.
//
// Behaviour, not pictures: which words are shown, where the pill goes, where
// focus lands and returns, what the sheet's geometry guarantees. Prices and
// day counts are read off the ladder module the popup reads, never typed.
//
// The wall is raised from the palette's colour-system menu (Analogous is a
// Pro system), the one gate every width reaches without extra setup.
import { test, expect } from './base.js'
import { chooseMenuOption, go, signIn, watch } from './helpers.js'
import { withAvailability } from './price-payload.js'
import { openPaletteTools } from './palette-helpers.js'
import { resolvePlanLadder, formatMoney } from '../../src/config/planLadder.js'

test.use({ locale: 'en-US' })

const PRICES = { monthly: { usd: 7 }, yearly: { usd: 48 } }
const LIVE = withAvailability({ source: { monthly: 'live', yearly: 'live' }, ...PRICES })
const LADDER = resolvePlanLadder({ prices: PRICES, currency: 'usd' })
const YEARLY = LADDER.find((p) => p.id === 'yearly')
const MONTHLY = LADDER.find((p) => p.id === 'monthly')

const GATE = 'palette-harmony-system'
const TITLE = /Keep your Analogous palette/i

const stubPrices = (page, body = LIVE, status = 200) =>
  page.route('**/api/get-prices*', (r) => r.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) }))

async function context(browser, [w, h], opts = {}) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, colorScheme: 'dark', ...opts })
  const page = await ctx.newPage()
  return { ctx, page }
}

// Raise the colour-system wall at whatever width the page is.
async function raiseWall(page) {
  const width = page.viewportSize().width
  if (width < 768) {
    const tools = await openPaletteTools(page)
    await chooseMenuOption(page, tools.getByRole('button', { name: 'Colour system' }), 'analogous')
  } else {
    const system = page.getByRole('button', { name: 'Colour system' }).first()
    if (!(await system.isVisible())) await page.getByRole('button', { name: /^Extra tools/ }).click()
    await chooseMenuOption(page, system, { label: 'Analogous, Pro' })
  }
  const dialog = page.getByRole('dialog', { name: TITLE })
  await expect(dialog).toBeVisible()
  return dialog
}

async function open(browser, size, { plan = 'free', prices = LIVE, status = 200 } = {}) {
  const { ctx, page } = await context(browser, size)
  watch(page, 'a person hitting the colour-system wall')
  await stubPrices(page, prices, status)
  if (plan) await signIn(page, { plan })
  await go(page, '/create/palette')
  const dialog = await raiseWall(page)
  return { ctx, page, dialog }
}

const pillOf = (dialog) => dialog.locator('.pg-go')
const insideDialog = (page) => page.evaluate(() => !!document.activeElement?.closest('[role="dialog"]'))
const DESK = [1440, 900]

test.describe('desktop, 1440', () => {
  test('a Free account sees the offer: gate named, lock line, two panes', async ({ browser }) => {
    const { ctx, dialog } = await open(browser, DESK)
    await expect(dialog).toHaveAttribute('data-gate', GATE)
    await expect(dialog).toHaveAttribute('aria-modal', 'true')
    await expect(dialog.locator('[data-pane="system"]')).toBeVisible()
    await expect(dialog.locator('.pg-pane .pg-lock')).toContainText('Analogous comes with Pro')
    const box = await dialog.boundingBox()
    expect(Math.round(box.width), 'the two-pane dialog is 880px').toBe(880)
    const pane = await dialog.locator('.pg-pane').boundingBox()
    const main = await dialog.locator('.pg-main').boundingBox()
    expect(pane.x, 'the try-first catch puts its picture to the right of the offer').toBeGreaterThan(main.x)
    await expect(dialog.locator('.pg-pane .pg-cap')).toContainText('Also Pro:')
    await ctx.close()
  })

  test('prices, trial and dated stops come from the ladder', async ({ browser }) => {
    const { ctx, dialog } = await open(browser, DESK)
    const perMonth = formatMoney(YEARLY.perMonth, YEARLY.currency, { qualify: true })
    await expect(dialog.locator('[data-offer="yearly"] .pg-amt')).toHaveText(perMonth)
    await expect(dialog.locator('[data-seg="yearly"]')).toContainText(/Save \d+%/)
    await expect(pillOf(dialog)).toHaveText(`Start ${YEARLY.trialDays}-day free trial`)
    const stops = dialog.locator('[data-layer="yearly"] .pg-stops')
    await expect(stops).toContainText(formatMoney(YEARLY.total, YEARLY.currency, { qualify: true }))
    await expect(stops).toContainText('again each year until you cancel')
    expect(await dialog.innerText(), 'the yearly line must never say free').not.toMatch(/12 months[^.]*free/i)
    await ctx.close()
  })

  test('the trial pill closes the popup and opens the sign-up layer on the plan step', async ({ browser }) => {
    const { ctx, page, dialog } = await open(browser, DESK)
    await pillOf(dialog).click()
    await expect(page.locator('[data-pro-layer]')).toHaveAttribute('data-step', '3')
    await expect(page).toHaveURL(/\/create\/palette\?up=3$/)
    await expect(page.getByRole('dialog', { name: TITLE }), 'the popup stayed up under the layer').toHaveCount(0)
    await ctx.close()
  })

  test('a plan without a trial leaves for /plans and the pill shows the busy state', async ({ browser }) => {
    const { ctx, page, dialog } = await open(browser, DESK)
    await dialog.locator('[data-seg="monthly"]').click()
    const pill = pillOf(dialog)
    await pill.focus()
    // The router commits /plans about a tenth of a second after the press, whether or not the page's chunk has
    // arrived, and the dialog fades out then. Holding the chunk does not hold the dialog, so the busy state is
    // read inside the page, one frame after the press, rather than across several round trips that can land
    // after the fade.
    const busy = await pill.evaluate((el) => new Promise((resolve) => {
      el.click()
      requestAnimationFrame(() => resolve({
        text: el.textContent.trim(),
        ariaBusy: el.getAttribute('aria-busy'),
        ariaDisabled: el.getAttribute('aria-disabled'),
        disabled: el.disabled,
        focused: document.activeElement === el,
      }))
    }))
    expect(busy.text).toBe('Opening plans…')
    expect(busy.ariaBusy).toBe('true')
    expect(busy.ariaDisabled).toBe('true')
    expect(busy.disabled, 'a busy pill is never disabled').toBe(false)
    expect(busy.focused, 'a busy pill keeps focus').toBe(true)
    await page.waitForURL(/\/plans\?plan=monthly&gate=palette-harmony-system/)
    await ctx.close()
  })

  test('Monthly bills today and goes to /plans with the monthly cadence', async ({ browser }) => {
    const { ctx, page, dialog } = await open(browser, DESK)
    const monthly = dialog.locator('[data-seg="monthly"]')
    await monthly.click()
    await expect(monthly).toHaveAttribute('aria-checked', 'true')
    await expect(dialog.locator('[data-seg="yearly"]')).toHaveAttribute('aria-checked', 'false')
    await expect(dialog.locator('[data-offer="monthly"] .pg-amt')).toHaveText(formatMoney(MONTHLY.perMonth, MONTHLY.currency, { qualify: true }))
    await expect(dialog.locator('[data-layer="monthly"] .pg-stops')).toContainText('Monthly has no trial')
    await expect(pillOf(dialog)).toHaveText(MONTHLY.trialDays > 0 ? `Start ${MONTHLY.trialDays}-day free trial` : 'Get Pro')
    await pillOf(dialog).click()
    await page.waitForURL(/\/plans\?plan=monthly&gate=palette-harmony-system/)
    await ctx.close()
  })

  test('the billing switch moves by arrow key and has one tab stop', async ({ browser }) => {
    const { ctx, page, dialog } = await open(browser, DESK)
    const yearly = dialog.locator('[data-seg="yearly"]')
    await yearly.focus()
    await page.keyboard.press('ArrowLeft')
    await expect(dialog.locator('[data-seg="monthly"]')).toHaveAttribute('aria-checked', 'true')
    await expect(dialog.locator('[data-seg="monthly"]')).toBeFocused()
    await expect(yearly).toHaveAttribute('tabindex', '-1')
    await page.keyboard.press('ArrowRight')
    await expect(yearly).toHaveAttribute('aria-checked', 'true')
    await ctx.close()
  })

  test('What Pro adds opens and shuts, and lists the Pro points', async ({ browser }) => {
    const { ctx, dialog } = await open(browser, DESK)
    const fold = dialog.getByRole('button', { name: 'What Pro adds' })
    await expect(fold).toHaveAttribute('aria-expanded', 'false')
    await fold.click()
    await expect(fold).toHaveAttribute('aria-expanded', 'true')
    expect(await dialog.locator('.pg-pts li').count(), 'the fold lists points').toBeGreaterThan(0)
    await fold.click()
    await expect(fold).toHaveAttribute('aria-expanded', 'false')
    await ctx.close()
  })
})

test.describe('closing, focus and the keyboard', () => {
  test('Escape closes the popup and focus is not left inside it', async ({ browser }) => {
    const { ctx, page, dialog } = await open(browser, DESK)
    await page.keyboard.press('Escape')
    await expect(dialog).toHaveCount(0)
    expect(await insideDialog(page), 'focus is still inside the closed popup').toBe(false)
    await ctx.close()
  })

  test('a click on the scrim closes it; a click inside does not', async ({ browser }) => {
    const { ctx, page, dialog } = await open(browser, DESK)
    await dialog.locator('.pg-title').click()
    await expect(dialog).toBeVisible()
    await page.mouse.click(8, 8)
    await expect(dialog).toHaveCount(0)
    await ctx.close()
  })

  test('Undo, the catch\'s dismiss, closes it', async ({ browser }) => {
    const { ctx, dialog } = await open(browser, DESK)
    await dialog.getByRole('button', { name: 'Undo' }).click()
    await expect(dialog).toHaveCount(0)
    await ctx.close()
  })

  test('Tab and Shift+Tab stay inside the popup', async ({ browser }) => {
    const { ctx, page, dialog } = await open(browser, DESK)
    for (let i = 0; i < 12; i++) {
      await page.keyboard.press('Tab')
      expect(await insideDialog(page), `Tab ${i + 1} left the popup`).toBe(true)
    }
    for (let i = 0; i < 12; i++) {
      await page.keyboard.press('Shift+Tab')
      expect(await insideDialog(page), `Shift+Tab ${i + 1} left the popup`).toBe(true)
    }
    await expect(dialog).toBeVisible()
    await ctx.close()
  })

  test('Escape is ignored while the pill is busy', async ({ browser }) => {
    const { ctx, page, dialog } = await open(browser, DESK)
    // The route changes within a frame of the click and fades the popup out on
    // its own, so the history entry is not written: the location stays put and
    // the pill stays busy until its give-up timer, long after these checks.
    await page.evaluate(() => { window.history.pushState = () => {} })
    // Only a plan without a trial leaves for /plans and goes busy.
    await dialog.locator('[data-seg="monthly"]').click()
    await pillOf(dialog).click()
    await expect(pillOf(dialog)).toHaveAttribute('aria-busy', 'true')
    await page.keyboard.press('Escape')
    // The key is a discrete event, so a close it started would already show as the fade-out class.
    await expect(page.locator('.pg-layer'), 'Escape started closing a busy popup').not.toHaveClass(/is-closing/)
    await expect(pillOf(dialog)).toHaveAttribute('aria-busy', 'true')
    await ctx.close()
  })
})

test.describe('who is asking, and what the money lines say', () => {
  // Typed by hand from the stubbed prices above: US$48 a year with 7 free days, US$7 a month with none.
  for (const [who, plan] of [['signed out', null], ['signed in', 'free']]) {
    test(`${who}: each cadence says exactly what is charged and that it can be cancelled`, async ({ browser }) => {
      const { ctx, dialog } = await open(browser, DESK, { plan })
      const offer = dialog.locator('.pg-offer .pg-ly:not(.is-off)')
      await expect(offer.locator('.pg-price')).toHaveText('US$4 a month')
      await expect(offer.locator('.pg-terms')).toHaveText('Billed yearly at US$48. 7 days free, cancel any time.')
      await dialog.locator('[data-seg="monthly"]').click()
      await expect(offer.locator('.pg-price')).toHaveText('US$7 a month')
      await expect(offer.locator('.pg-terms')).toHaveText('Billed monthly, no trial. Cancel any time.')
      await ctx.close()
    })
  }

  test('signed out: says what they were about to do and that they can cancel, without naming Settings', async ({ browser }) => {
    const { ctx, dialog } = await open(browser, DESK, { plan: null })
    await expect(dialog.locator('.pg-sub')).toContainText('You were about to build with the Analogous colour system')
    await expect(dialog.locator('.pg-sub')).toContainText('you’ll come back to this page')
    await expect(dialog.locator('[data-offer="yearly"] .pg-terms')).toContainText('cancel any time.')
    await expect(dialog.locator('.pg-main')).not.toContainText('Settings')
    await expect(dialog.locator('.pg-link').filter({ visible: true })).toHaveAttribute('href', '/plans')
    await ctx.close()
  })

  test('signed in: the price block says they can cancel and See all plans goes to plain /plans', async ({ browser }) => {
    const { ctx, page, dialog } = await open(browser, DESK)
    await expect(dialog.locator('[data-offer="yearly"] .pg-terms')).toContainText('cancel any time.')
    await dialog.getByRole('link', { name: 'See all plans' }).click()
    await page.waitForURL((u) => u.pathname === '/plans' && !u.search.includes('gate='))
    await ctx.close()
  })

  test('prices down: a status line, Try again, no amounts, a way to /plans', async ({ browser }) => {
    const { ctx, dialog } = await open(browser, DESK, { prices: {}, status: 503 })
    await expect(dialog.locator('.pg-out')).toContainText('We couldn’t load current prices just now.')
    await expect(dialog.locator('.pg-out')).toHaveAttribute('role', 'status')
    await expect(pillOf(dialog)).toHaveText('Try again')
    expect(await dialog.locator('.pg-blk').innerText(), 'no amount beside the error').not.toMatch(/[$€£]\s?\d/)
    expect(await dialog.innerText(), 'a raw network error must not reach the screen').not.toMatch(/failed to fetch/i)
    await expect(dialog.getByRole('link', { name: 'See all plans' })).toBeVisible()
    await expect(dialog.locator('.pg-note').filter({ visible: true }), 'no charge line without a live price').toHaveText('See all plans')
    expect(await dialog.innerText(), 'no amount anywhere in the popup').not.toMatch(/[$€£]\s?\d/)
    await ctx.close()
  })

  test('prices down then back: Try again fetches again and the offer returns', async ({ browser }) => {
    const { ctx, page, dialog } = await open(browser, DESK, { prices: {}, status: 503 })
    await expect(pillOf(dialog)).toHaveText('Try again')
    await page.unroute('**/api/get-prices*')
    await stubPrices(page)
    await pillOf(dialog).click()
    await expect(pillOf(dialog)).toHaveText(`Start ${YEARLY.trialDays}-day free trial`)
    await expect(dialog.locator('.pg-out')).toHaveText('')
    await ctx.close()
  })

  test('phone: the price, what is billed, the button and the way out are on screen without scrolling', async ({ browser }) => {
    for (const size of [[390, 664], [390, 600], [320, 568]]) {
      const { ctx, dialog } = await open(browser, size)
      const terms = dialog.locator('[data-offer="yearly"] .pg-terms')
      await expect(terms).toContainText('Billed yearly at')
      for (const [what, el] of [['price', dialog.locator('[data-offer="yearly"] .pg-price')], ['billing line', terms], ['button', pillOf(dialog)], ['dismiss', dialog.locator('.pg-later')]]) {
        await expect(el, `${what} at ${size.join('x')}`).toBeInViewport({ ratio: 1 })
      }
      expect((await terms.boundingBox()).y, 'the billing line comes before the button').toBeLessThan((await pillOf(dialog).boundingBox()).y)
      expect(await dialog.locator('.pg-bd').evaluate((el) => el.scrollTop), 'nothing had to be scrolled').toBe(0)
      await ctx.close()
    }
  })

  test('phone: the heading covers nothing at rest and stays beside the close button on scroll', async ({ browser }) => {
    for (const size of [[390, 664], [320, 568]]) {
      const { ctx, dialog } = await open(browser, size)
      await dialog.evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)))
      const box = (sel) => dialog.locator(sel).boundingBox()
      const title = await box('.pg-title')
      expect((await box('.pg-sub')).y, `the heading covers the line under it at ${size[0]}`).toBeGreaterThanOrEqual(title.y + title.height)
      await dialog.locator('.pg-bd').evaluate((el) => { el.scrollTop = el.scrollHeight })
      const after = await box('.pg-title')
      const close = await box('.pg-x')
      expect(Math.abs(after.y - title.y), 'the heading moved').toBeLessThanOrEqual(1)
      expect(after.y + after.height, 'text can slide under the close button').toBeGreaterThanOrEqual(close.y + close.height - 1)
      await ctx.close()
    }
  })

  test('sideways phone: the billing line and the way out can be reached, at normal and double text size', async ({ browser }) => {
    for (const scale of [1, 2]) {
      const { ctx, page, dialog } = await open(browser, [390, 664])
      await page.setViewportSize({ width: 664, height: 360 })
      await dialog.evaluate((el, n) => {
        const sizes = [...el.querySelectorAll('*')].map((node) => [node, parseFloat(getComputedStyle(node).fontSize)])
        for (const [node, px] of sizes) node.style.fontSize = `${px * n}px`
      }, scale)
      // The sheet itself clips and nobody can scroll it, so nothing may run past its edge.
      const hidden = await dialog.evaluate((el) => el.scrollHeight - el.clientHeight)
      expect(hidden, `content out of reach at ${scale}x text`).toBeLessThanOrEqual(1)
      for (const el of [dialog.locator('[data-offer="yearly"] .pg-terms'), dialog.locator('.pg-later')]) {
        await el.scrollIntoViewIfNeeded()
        await expect(el, `in reach at ${scale}x text`).toBeInViewport({ ratio: 0.99 })
        const [n, d] = [await el.boundingBox(), await dialog.boundingBox()]
        expect(n.y + n.height, 'cut by the sheet').toBeLessThanOrEqual(d.y + d.height + 1)
      }
      if (scale === 1) await expect(pillOf(dialog)).toBeInViewport({ ratio: 1 })
      await ctx.close()
    }
  })

  for (const width of [320, 360, 390]) {
    test(`phone ${width}: text at twice the size is never cut off`, async ({ browser }) => {
      const { ctx, dialog } = await open(browser, [width, 664])
      await dialog.evaluate((el) => {
        const sizes = [...el.querySelectorAll('*')].map((node) => [node, parseFloat(getComputedStyle(node).fontSize)])
        for (const [node, px] of sizes) node.style.fontSize = `${px * 2}px`
      })
      const cut = await dialog.evaluate((el) => {
        const bad = []
        for (const n of el.querySelectorAll('.pg-title, .pg-sub, .pg-fold-btn, .pg-sg, .pg-price, .pg-terms, .pg-stop > *, .pg-go, .pg-later, .pg-note')) {
          if (!n.checkVisibility({ checkVisibilityCSS: true })) continue
          const range = document.createRange(); range.selectNodeContents(n)
          const text = range.getBoundingClientRect(); const box = n.getBoundingClientRect()
          const tall = n.matches('.pg-go, .pg-sg') && text.height > box.height + 1
          if (text.right > Math.min(box.right, innerWidth) + 1 || text.left < Math.max(box.left, 0) - 1 || tall) bad.push(n.textContent.trim().slice(0, 40))
        }
        return bad
      })
      expect(cut).toEqual([])
      expect(await dialog.locator('.pg-bd').evaluate((el) => el.scrollWidth - el.clientWidth), 'the body scrolls sideways').toBeLessThanOrEqual(1)
      await ctx.close()
    })
  }

  test('tablet: the lock line and every colour code show in full', async ({ browser }) => {
    const { ctx, dialog } = await open(browser, [768, 1024])
    const cut = await dialog.locator('.pg-lock span, .pg-hex span').evaluateAll((els) => els.filter((el) => el.scrollWidth > el.clientWidth).map((el) => el.textContent))
    expect(cut).toEqual([])
    await ctx.close()
  })

  test('reduced motion: the popup enters on opacity alone', async ({ browser }) => {
    const { ctx, page } = await context(browser, DESK, { reducedMotion: 'reduce' })
    await stubPrices(page)
    await signIn(page, { plan: 'free' })
    await go(page, '/create/palette')
    const dialog = await raiseWall(page)
    const name = await dialog.evaluate((el) => getComputedStyle(el).animationName)
    expect(name, 'reduced motion uses the fade, not the slide').toBe('pg-fade')
    await ctx.close()
  })
})

// Under 768px the same dialog is a bottom sheet.
for (const size of [[390, 844], [320, 568]]) {
  const [w, h] = size
  test.describe(`phone sheet, ${w}x${h}`, () => {
    test('sits on the bottom edge, under the 64px ceiling gap, with the foot in view', async ({ browser }) => {
      const { ctx, dialog } = await open(browser, size)
      await dialog.locator('.pg-ft').waitFor()
      await expect.poll(async () => { const b = await dialog.boundingBox(); return Math.round(b.y + b.height) }, { message: 'the sheet rests on the bottom edge' }).toBe(h)
      const box = await dialog.boundingBox()
      expect(box.height, 'the sheet leaves 64px above it').toBeLessThanOrEqual(h - 64 + 1)
      expect(Math.round(box.width), 'the sheet is the full width').toBe(w)
      const foot = await dialog.locator('.pg-ft').boundingBox()
      expect(foot.y + foot.height, 'the foot is inside the screen').toBeLessThanOrEqual(h + 1)
      await ctx.close()
    })

    test('every control is at least 44px tall and nothing scrolls sideways', async ({ browser }) => {
      const { ctx, dialog } = await open(browser, size)
      const targets = [
        dialog.locator('.pg-go'), dialog.locator('.pg-later'), dialog.locator('.pg-x'),
        dialog.locator('[data-seg="yearly"]'), dialog.locator('[data-seg="monthly"]'),
        dialog.locator('.pg-fold-btn'), dialog.locator('.pg-link').filter({ visible: true }),
      ]
      for (const t of targets) {
        const b = await t.boundingBox()
        expect(b.height, `${await t.getAttribute('class') || 'target'} height`).toBeGreaterThanOrEqual(43.5)
      }
      const over = await dialog.evaluate((el) => el.scrollWidth - el.clientWidth)
      expect(over, 'the sheet must not scroll sideways').toBeLessThanOrEqual(0)
      await ctx.close()
    })

    test('the trial pill still opens the sign-up layer', async ({ browser }) => {
      const { ctx, page, dialog } = await open(browser, size)
      await pillOf(dialog).click()
      await expect(page.locator('[data-pro-layer]')).toHaveAttribute('data-step', '3')
      await expect(page).toHaveURL(/\/create\/palette\?up=3$/)
      await ctx.close()
    })

    test('the sheet contains its own scroll (overscroll) and Escape closes it', async ({ browser }) => {
      const { ctx, page, dialog } = await open(browser, size)
      const oc = await dialog.evaluate((el) => {
        const own = [el, ...el.querySelectorAll('*')].filter((n) => { const o = getComputedStyle(n).overflowY; return o === 'auto' || o === 'scroll' })
        return own.length ? own.map((n) => getComputedStyle(n).overscrollBehaviorY) : ['none-scrolling']
      })
      expect(oc.every((v) => v === 'contain' || v === 'none-scrolling'), `overscroll ${oc.join(',')}`).toBe(true)
      await page.keyboard.press('Escape')
      await expect(dialog).toHaveCount(0)
      await ctx.close()
    })
  })
}

test('a page tap above the sheet closes it', async ({ browser }) => {
  const { ctx, page, dialog } = await open(browser, [390, 844])
  await page.mouse.click(195, 20)
  await expect(dialog).toHaveCount(0)
  await ctx.close()
})

test('the price is part of the dialog’s description, and picking Monthly says the new one', async ({ browser }) => {
  const { ctx, dialog } = await open(browser, DESK)
  await expect(dialog).toHaveAccessibleDescription(/US\$4 a month\. Billed yearly at US\$48\. 7 days free, cancel any time\./)
  await dialog.locator('[data-seg="monthly"]').click()
  await expect(dialog.locator('.pg-main > [role="status"]')).toHaveText('US$7 a month. Billed monthly, no trial. Cancel any time.')
  await ctx.close()
})

for (const [width, height] of [[844, 390], [740, 360], [667, 375]]) {
  test(`a sideways phone shows the yearly total, the button and the way out together, ${width}x${height}`, async ({ browser }) => {
    const { ctx, page, dialog } = await open(browser, width < 768 ? [390, 664] : [width, height])
    await page.setViewportSize({ width, height })
    const terms = dialog.locator('[data-offer="yearly"] .pg-terms')
    const foot = await dialog.locator('.pg-ft').boundingBox()
    const line = await terms.boundingBox()
    expect(line.y + line.height, 'the buttons cover the yearly total').toBeLessThanOrEqual(foot.y + 1)
    for (const el of [pillOf(dialog), dialog.locator('.pg-later')]) await expect(el).toBeInViewport({ ratio: 1 })
    // The column scrolls under the buttons, so the switch comes up clear of them.
    const main = dialog.locator('.pg-main')
    await main.evaluate((el) => { el.scrollTop = el.scrollHeight })
    await dialog.locator('[data-seg="monthly"]').evaluate((el) => el.scrollIntoView({ block: 'center' }))
    await dialog.locator('[data-seg="monthly"]').click()
    await expect(dialog.locator('[data-seg="monthly"]')).toHaveAttribute('aria-checked', 'true')
    // The browser leaves a control alone when it counts as on screen, even under the
    // buttons. Put the next stop there, Tab to it, and it has to come up clear of them.
    const under = await main.evaluate((el) => {
      const next = el.querySelector('.pg-fold-btn')
      const top = () => el.querySelector('.pg-ft').getBoundingClientRect().top
      el.querySelector('[role="radio"][tabindex="0"]').focus({ preventScroll: true })
      el.scrollTop = 0
      el.scrollTop = Math.max(0, next.getBoundingClientRect().top - top() - 20)
      return next.getBoundingClientRect().bottom - top()
    })
    expect(under, 'the next stop did not start under the buttons').toBeGreaterThan(0)
    await page.keyboard.press('Tab')
    await expect(dialog.locator('.pg-fold-btn')).toBeFocused()
    await expect.poll(() => main.evaluate((el) => el.querySelector('.pg-fold-btn').getBoundingClientRect().bottom - el.querySelector('.pg-ft').getBoundingClientRect().top), { message: 'a control reached by Tab sits under the buttons' }).toBeLessThanOrEqual(1)
    await ctx.close()
  })
}
