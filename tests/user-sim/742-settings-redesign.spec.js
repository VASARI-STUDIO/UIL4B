// /settings: the chosen option shows in dark, a focused control is never under a
// bar on a phone, large text does not push the page sideways, failures are said
// out loud, and a signed-out visitor is offered no purchase.
import { test, expect } from './base.js'
import { go, signIn, watch } from './helpers.js'
import { withAvailability } from './price-payload.js'

const PRICES = withAvailability({ monthly: { usd: 7 }, quarterly: { usd: 18 }, yearly: { usd: 48 } })
const stubPrices = (page) => page.route('**/api/get-prices*', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(PRICES) }))

test('dark, 1440: the chosen menu item, theme, billing period and spelling each look different from the others', async ({ page }) => {
  watch(page, 'someone choosing settings in the dark theme')
  await page.addInitScript(() => { try { localStorage.setItem('vs-t', 'dark') } catch { /* private mode */ } })
  await stubPrices(page)
  await signIn(page, { plan: 'free' })
  await go(page, '/settings')
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  // Read settled colours: a fill still fading out would count as a difference.
  await page.addStyleTag({ content: '*, *::before, *::after { transition: none !important }' })

  const fill = (selector) => page.locator(selector).first().evaluate((el) => getComputedStyle(el).backgroundColor)
  const differs = async (what, chosen, other) => {
    await expect(page.locator(chosen).first(), `${what}: a chosen option`).toBeVisible()
    await expect(page.locator(other).first(), `${what}: another option`).toBeVisible()
    await page.mouse.move(0, 0) // a hover fill would count as a difference
    await expect.poll(async () => (await fill(chosen)) !== (await fill(other)), { message: `${what}: chosen and unchosen share one background` }).toBe(true)
  }

  await page.locator('#settab-accessibility').click()
  await differs('menu', '.settings-nav-item[aria-selected="true"]', '.settings-nav-item[aria-selected="false"]')
  await differs('theme', '.theme-seg-btn[aria-pressed="true"]', '.theme-seg-btn[aria-pressed="false"]')
  await page.locator('#settab-support').click()
  await differs('billing', '.sub-billing-toggle button[aria-selected="true"]', '.sub-billing-toggle button[aria-selected="false"]')
  await page.locator('#settab-language').click()
  await differs('spelling', '.lang-tile[aria-pressed="true"]', '.lang-tile[aria-pressed="false"]')
})

// Where the focused control sits against the bars: '' when it is clear of all three.
const covered = () => {
  const el = document.activeElement
  const box = el.getBoundingClientRect()
  const sticky = document.querySelector('.stg-bar')
  const under = sticky.contains(el)
    ? document.querySelector('.pnav').getBoundingClientRect().bottom
    : Math.max(document.querySelector('.pnav').getBoundingClientRect().bottom, sticky.getBoundingClientRect().bottom)
  const over = document.querySelector('.pnav-tabs').getBoundingClientRect().top
  const name = el.getAttribute('aria-label') || el.textContent.trim().slice(0, 40) || el.tagName
  if (box.top < under - 1) return `${name}: top ${Math.round(box.top)} is under the bar ending at ${Math.round(under)}`
  if (box.bottom > over + 1) return `${name}: bottom ${Math.round(box.bottom)} is under the tab bar starting at ${Math.round(over)}`
  return ''
}

for (const [section, id] of [['Account', 'account'], ['Plan and billing', 'support']]) {
  test(`390x664: tabbing through ${section} and back never leaves the focused control under a bar`, async ({ page }) => {
    watch(page, 'a keyboard user on a small phone')
    await page.setViewportSize({ width: 390, height: 664 })
    await stubPrices(page)
    await signIn(page, { plan: 'free' })
    await go(page, '/settings')
    await page.locator(`#settab-${id}`).click()
    const panel = page.locator(`#set-${id}`)
    await expect(panel).toBeVisible()
    if (id === 'support') await expect(panel.locator('.sub-tier-pro .sub-tier-amount')).toContainText('US$4')
    await expect(page.locator('.pnav-tabs')).toBeVisible()

    const inPanel = () => page.evaluate((sel) => !!document.activeElement?.closest(sel), `#set-${id}`)
    const check = async () => { await expect.poll(() => page.evaluate(covered), { timeout: 2000 }).toBe('') }

    await panel.locator('h2').first().focus()
    let count = 0
    for (let i = 0; i < 60; i++) {
      await page.keyboard.press('Tab')
      if (!(await inPanel())) break
      await check()
      count++
    }
    expect(count, 'controls reached going forward').toBeGreaterThanOrEqual(2)

    await page.keyboard.press('Shift+Tab') // back onto the last control
    let back = 0
    while (back < 60 && await inPanel()) {
      await check()
      back++
      await page.keyboard.press('Shift+Tab')
    }
    expect(back, 'the same controls on the way back').toBeGreaterThanOrEqual(count)
  })
}

test('320 with double-size text: the list, Account and Plan do not scroll sideways', async ({ page }) => {
  watch(page, 'someone with large text on a small phone')
  await page.setViewportSize({ width: 320, height: 700 })
  await stubPrices(page)
  await signIn(page, { plan: 'free' })
  await go(page, '/settings')
  await page.addStyleTag({ content: 'html { font-size: 200% !important }' })

  // The page's own width, and the furthest right edge inside Settings, since a clipping parent would hide the first.
  const over = () => page.evaluate(() => {
    const boxes = [...document.querySelectorAll('.stg *')].filter((el) => !el.closest('.sr-only')).map((el) => el.getBoundingClientRect()).filter((r) => r.width > 1)
    return Math.round(Math.max(document.documentElement.scrollWidth, ...boxes.map((r) => r.right)) - window.innerWidth)
  })

  await expect(page.locator('#settab-account')).toBeVisible()
  await expect.poll(over, { message: 'the section list' }).toBeLessThanOrEqual(0)
  for (const id of ['account', 'support']) {
    await page.locator(`#settab-${id}`).click()
    await expect(page.locator(`#set-${id}`)).toBeVisible()
    await expect.poll(over, { message: id }).toBeLessThanOrEqual(0)
    await page.locator('.stg-back').click()
  }
})

test('a photo that cannot be read says so in an alert', async ({ page }) => {
  watch(page, 'someone choosing a damaged photo')
  await signIn(page, { plan: 'free' })
  await go(page, '/settings')
  await page.locator('#settab-account').click()
  const account = page.locator('#set-account')
  await account.locator('input[type="file"]').setInputFiles({ name: 'broken.png', mimeType: 'image/png', buffer: Buffer.from('not a picture') })
  await expect(account.getByRole('alert')).toContainText(/image/i)
})

test('a download that fails says so in an alert and offers another try', async ({ page }) => {
  watch(page, 'someone whose data file cannot be made')
  await page.addInitScript(() => { URL.createObjectURL = () => { throw new Error('no file') } })
  await signIn(page, { plan: 'free' })
  await go(page, '/settings')
  await page.locator('#settab-data').click()
  await page.getByRole('button', { name: 'Download my data' }).click()
  const alert = page.locator('#set-data').getByRole('alert')
  await expect(alert).toContainText('We couldn’t make your file.')
  await expect(alert.getByRole('button', { name: 'Try again' })).toBeVisible()
})

test('signed out, Plan shows both plans and two ways on, with nothing to buy', async ({ page }) => {
  watch(page, 'a signed-out visitor looking at plans in settings')
  await stubPrices(page)
  await go(page, '/settings')
  await page.locator('#settab-support').click()
  const plan = page.locator('#set-support')
  await expect(plan.locator('.sub-tier-pro')).toBeVisible()
  await expect(plan.locator('.sub-tier-free')).toBeVisible()
  await expect(plan.locator('.sub-tier-pro .sub-tier-amount')).toContainText('US$4')
  await expect(plan.getByRole('link', { name: 'Log in' })).toBeVisible()
  await expect(plan.getByRole('link', { name: 'See Free and Pro' })).toBeVisible()
  await expect(plan.getByRole('button', { name: /trial|get pro|buy|upgrade|subscribe/i })).toHaveCount(0)
  await expect(plan.getByRole('link', { name: /trial|get pro|buy|upgrade|subscribe/i })).toHaveCount(0)
  await expect(plan.locator('a[href*="/checkout"]')).toHaveCount(0)
})

// Contrast of an element's words on what is painted behind them.
const contrast = (el) => {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 1
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  const paint = (colours) => {
    ctx.clearRect(0, 0, 1, 1)
    for (const c of colours) { ctx.fillStyle = c; ctx.fillRect(0, 0, 1, 1) }
    return [...ctx.getImageData(0, 0, 1, 1).data].slice(0, 3)
  }
  const light = (rgb) => {
    const [r, g, b] = rgb.map((v) => (v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4))
    return 0.2126 * r + 0.7152 * g + 0.0722 * b
  }
  const grounds = []
  for (let n = el; n; n = n.parentElement) grounds.unshift(getComputedStyle(n).backgroundColor)
  const [hi, lo] = [light(paint(grounds)), light(paint([...grounds, getComputedStyle(el).color]))].sort((a, b) => b - a)
  return (hi + 0.05) / (lo + 0.05)
}

for (const theme of ['light', 'dark']) {
  test(`${theme}: the red buttons stay readable and red under the mouse`, async ({ page }) => {
    watch(page, `someone about to delete something in the ${theme} theme`)
    await page.addInitScript((t) => { try { localStorage.setItem('vs-t', t) } catch { /* private mode */ } }, theme)
    await signIn(page, { plan: 'free' })
    await go(page, '/settings?section=data')
    await page.addStyleTag({ content: '*, *::before, *::after { transition: none !important }' })
    const check = async (button) => {
      await page.mouse.move(0, 0)
      const rest = await button.evaluate((el) => getComputedStyle(el).backgroundColor)
      await button.hover()
      expect(await button.evaluate((el) => getComputedStyle(el).backgroundColor), 'the red fill went away on hover').toBe(rest)
      expect(await button.evaluate(contrast), 'the words fade on hover').toBeGreaterThanOrEqual(4.5)
    }
    await page.getByRole('button', { name: 'Clear this browser', exact: true }).click()
    await check(page.locator('#set-data .settings-danger-go'))
    await go(page, '/settings?section=account')
    await page.addStyleTag({ content: '*, *::before, *::after { transition: none !important }' })
    await page.locator('#set-account').getByRole('button', { name: 'Delete account' }).click()
    await check(page.getByRole('button', { name: 'Permanently delete' }))
  })
}

test.describe('on a 320px touch phone', () => {
  test.use({ viewport: { width: 320, height: 568 }, isMobile: true, hasTouch: true })

  test('each password box is named once, and the length hint is shown whole', async ({ page }) => {
    watch(page, 'someone changing their password on a small phone')
    await signIn(page, { plan: 'free' })
    await go(page, '/settings?section=account')
    await page.getByRole('button', { name: 'Change password' }).click()
    const fields = page.locator('#set-account input[type="password"]')
    await expect(fields).toHaveCount(3)
    for (const name of ['Current password', 'New password', 'Confirm new password']) {
      const box = page.locator('#set-account').getByRole('textbox', { name, exact: true })
      await expect(box).toHaveAttribute('type', 'password')
      await expect(page.locator('#set-account label', { hasText: new RegExp(`^${name}$`) })).toBeVisible()
    }
    expect(await fields.evaluateAll((els) => els.map((el) => el.placeholder)), 'a hint repeats the label above it').toEqual(['', 'Min. 6 characters', ''])
    await page.evaluate(() => document.fonts.ready)
    const cut = await fields.evaluateAll((els) => els.map((el) => {
      const box = getComputedStyle(el)
      const hint = getComputedStyle(el, '::placeholder')
      const ctx = document.createElement('canvas').getContext('2d')
      ctx.font = `${hint.fontWeight} ${hint.fontSize} ${hint.fontFamily}`
      const room = el.clientWidth - parseFloat(box.paddingLeft) - parseFloat(box.paddingRight)
      return { hint: el.placeholder, needs: ctx.measureText(el.placeholder).width, room }
    }).filter((f) => f.needs > f.room))
    expect(cut).toEqual([])
  })
})
