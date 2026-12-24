// /plans chrome that sits over or beside the page content:
//   · the comparison's sticky head sits flush under the header, which never hides (D10)
//   · the quietest text on the light theme reads at 4.5:1 or better
//   · the docked bar stays on screen from the Retry press until the price lands
//   · the headline states no price, so it stays true on any currency, and fits the screen
import { test, expect } from './base.js'
import { go, watch, signIn, openComparison } from './helpers.js'
import { withAvailability } from './price-payload.js'

test.use({ locale: 'en-AU' })

const LIVE = {
  source: { monthly: 'live', yearly: 'live' },
  monthly: { aud: 10 }, yearly: { aud: 75 },
}
const answer = (body, status = 200) => (route) => route.fulfill({
  status, contentType: 'application/json', body: JSON.stringify(status === 200 ? withAvailability(body) : body),
})
const stubLive = (page) => page.route('**/api/get-prices*', answer(LIVE))

const lightPage = async (browser, options = {}) => {
  const context = await browser.newContext({ colorScheme: 'light', locale: 'en-AU', ...options })
  await context.addInitScript(() => { try { localStorage.setItem('vs-t', 'light') } catch { /* private mode */ } })
  return { context, page: await context.newPage() }
}

test('the comparison head sits flush under the header, going down and coming back up', async ({ page }) => {
  watch(page, 'someone reading the comparison table on a desktop')
  await page.setViewportSize({ width: 1440, height: 900 })
  await stubLive(page)
  await go(page, '/plans')
  await openComparison(page)
  const nav = page.locator('nav.pnav')
  const head = page.locator('.pl-t thead th').first()
  const headTop = async () => Math.round((await head.boundingBox()).y)
  const navBottom = async () => Math.round((await nav.boundingBox()).y + (await nav.boundingBox()).height)
  const tableTop = await page.locator('.pl-t').evaluate((el) => el.getBoundingClientRect().top + window.scrollY)

  expect(await navBottom(), 'the header band is --nav-h').toBe(64)
  // The header never hides, so the sticky head has one resting place: under it.
  for (const y of [tableTop + 600, tableTop + 500, tableTop + 650]) {
    await page.evaluate((to) => window.scrollTo(0, to), y)
    await expect.poll(async () => Math.abs((await headTop()) - (await navBottom())), { message: `the head is not flush under the header at scroll ${y}` }).toBeLessThanOrEqual(1)
    expect(await navBottom(), 'the header moved').toBe(64)
  }
})

for (const [width, height] of [[1440, 900], [390, 844]]) {
  test(`at ${width} on the light theme the quiet text reads at 4.5:1 or better`, async ({ browser }) => {
    const { context, page } = await lightPage(browser, { viewport: { width, height } })
    watch(page, 'someone reading the plans in daylight')
    await stubLive(page)
    await go(page, '/plans')
    await openComparison(page)
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
    await expect(page.locator('.hpl-pro .pa-amt')).toHaveText(/A\$/)

    // The quiet ink is a custom property, so each element's resolved colour is
    // laid over the nearest opaque surface behind it.
    const rows = await page.evaluate(() => {
      const parse = (css) => {
        const m = css.match(/rgba?\(([^)]+)\)/)
        if (!m) throw new Error(`unreadable colour ${css}`)
        const [r, g, b, a = 1] = m[1].split(/[ ,/]+/).filter(Boolean).map(Number)
        return { r, g, b, a }
      }
      const over = (top, under) => ({
        r: top.r * top.a + under.r * (1 - top.a),
        g: top.g * top.a + under.g * (1 - top.a),
        b: top.b * top.a + under.b * (1 - top.a),
        a: 1,
      })
      const surface = (el) => {
        const layers = []
        for (let node = el; node; node = node.parentElement) {
          const bg = parse(getComputedStyle(node).backgroundColor)
          if (bg.a > 0) layers.push(bg)
          if (bg.a === 1) break
        }
        return layers.reverse().reduce((under, layer) => over(layer, under), { r: 255, g: 255, b: 255, a: 1 })
      }
      const lum = ({ r, g, b }) => {
        const [R, G, B] = [r, g, b].map((v) => { const x = v / 255; return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4 })
        return 0.2126 * R + 0.7152 * G + 0.0722 * B
      }
      const ratio = (a, b) => { const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x); return (hi + 0.05) / (lo + 0.05) }
      const quiet = parseFloat(getComputedStyle(document.querySelector('.pricing')).getPropertyValue('--pa-quiet'))
      const probes = [
        ['the switch, an unselected cadence', '.pl-seg:not(.pl-on)'],
        ['the Free card footnote', '.hpl-freefoot p'],
        ['the comparison head, first cell', '.pl-t thead th:first-child'],
        ['the stacked comparison value label', '.pl-vl'],
        ['Free’s values in the comparison', '.pl-t .pl-f, .pl-val--free .pl-vv'],
        ['Free’s numbers in the comparison', '.pl-t .pl-f .pl-n, .pl-val--free .pl-n'],
      ]
      const out = [{ what: '--pa-quiet', quiet, ratio: null }]
      for (const [what, selector] of probes) {
        const el = [...document.querySelectorAll(selector)].find((node) => node.getClientRects().length && node.textContent.trim())
        if (!el) { out.push({ what, missing: true }); continue }
        const bg = surface(el)
        const fg = over(parse(getComputedStyle(el).color), bg)
        out.push({ what, ratio: ratio(fg, bg) })
      }
      return out
    })

    const measured = rows.filter((row) => !row.missing && row.ratio != null)
    expect(measured.length, `no quiet text was on screen at ${width}`).toBeGreaterThanOrEqual(2)
    for (const row of measured) expect(row.ratio, `${row.what} on the light theme`).toBeGreaterThanOrEqual(4.5)
    await context.close()
  })
}

test('at 390 the docked bar stays on screen from the Retry press until the price lands', async ({ page }) => {
  watch(page, 'someone on a phone pressing Retry from the docked bar')
  await page.setViewportSize({ width: 390, height: 844 })
  let release
  const held = new Promise((resolve) => { release = resolve })
  let calls = 0
  await page.route('**/api/get-prices*', async (route) => {
    calls += 1
    if (calls === 1) return answer({}, 503)(route)
    await held
    return answer(LIVE)(route)
  })
  await go(page, '/plans')
  await expect(page.locator('.hpl-pro .pa-amt')).toHaveText('Price not loaded')

  const bar = page.locator('.pl-bar')
  await page.evaluate(() => window.scrollTo(0, document.querySelector('.pl-panel, .pl-srow')?.getBoundingClientRect().top + window.scrollY))
  await expect(bar).toHaveAttribute('data-on', 'true')
  const onScreen = async (what) => {
    const box = await bar.boundingBox()
    const viewport = page.viewportSize()
    expect(box, `${what}: the bar has no box`).not.toBeNull()
    // The phone bottom bar owns the screen's foot; the docked bar rests on it (--dock-gap above it), not under it.
    const tabsTop = (await page.locator('nav.pnav-tabs').boundingBox()).y
    expect(tabsTop + (await page.locator('nav.pnav-tabs').boundingBox()).height, 'the tab bar is at the bottom of the screen').toBeCloseTo(viewport.height, 0)
    const gap = tabsTop - (box.y + box.height)
    expect(gap, `${what}: the docked bar is covered by, or floats away from, the tab bar`).toBeGreaterThanOrEqual(0)
    expect(gap, `${what}: the docked bar is not resting on the tab bar`).toBeLessThanOrEqual(12)
    await expect(bar, `${what}: the bar is hidden`).toBeVisible()
    await expect(bar, `${what}: the bar faded out`).toHaveAttribute('data-on', 'true')
  }
  await onScreen('before Retry')

  await expect(bar.locator('.pl-bar-say'), 'the bar does not say what failed').toHaveText('We couldn’t load the Pro price.')
  await bar.getByRole('button', { name: 'Try again' }).click()
  const pressed = bar.getByRole('button')
  await expect(pressed, 'the press has no answer in the bar').toHaveAttribute('aria-busy', 'true')
  await onScreen('while Retry checks')
  await page.waitForTimeout(400)
  await onScreen('400 ms into Retry')

  release()
  await expect(page.locator('.hpl-pro .pa-amt')).toHaveText(/A\$/)
  await expect(bar.getByRole('link')).toBeVisible()
  await onScreen('after the price lands')
  expect(calls, 'Retry made no request').toBe(2)
})

for (const width of [320, 390]) {
  test(`at ${width} the headline states no price and fits the screen`, async ({ page }) => {
    watch(page, 'someone on a small phone reading the headline')
    await page.setViewportSize({ width, height: 640 })
    await stubLive(page)
    await go(page, '/plans')
    const h1 = page.getByRole('heading', { level: 1 })
    await expect(h1).toHaveText('Start free. Upgrade to Pro when you need more.')
    const fit = await h1.evaluate((el) => ({
      overflowX: el.scrollWidth - el.clientWidth,
      right: Math.round(el.getBoundingClientRect().right),
      vw: window.innerWidth,
    }))
    expect(fit.overflowX, 'the headline is wider than its box').toBeLessThanOrEqual(0)
    expect(fit.right, 'the headline runs past the screen edge').toBeLessThanOrEqual(fit.vw)
  })
}

const compareButton = (page) => page.getByRole('button', { name: 'Compare Free and Pro line by line' })
const nearTop = (page) => page.locator('#compare').evaluate((el) => {
  const gap = el.getBoundingClientRect().top - document.querySelector('nav.pnav').getBoundingClientRect().bottom
  return gap >= 0 && gap <= 40
})
for (const [width, height] of [[1440, 900], [390, 664]]) {
  test(`at ${width} the homepage's "Compare every limit" lands on the comparison, already open`, async ({ page }) => {
    watch(page, 'someone on the homepage who wants the details')
    await page.setViewportSize({ width, height })
    await stubLive(page)
    await go(page, '/')
    const link = page.locator('#plans').getByRole('link', { name: 'Compare every limit' })
    // The section arrives as it is scrolled to.
    await page.locator('#plans').scrollIntoViewIfNeeded()
    await link.scrollIntoViewIfNeeded()
    await link.click()
    await expect(page).toHaveURL(/\/plans#compare$/)
    await expect(compareButton(page)).toHaveAttribute('aria-expanded', 'true')
    await expect(page.locator(width < 768 ? '.pl-stack' : '.pl-t')).toBeVisible()
    await expect.poll(() => nearTop(page), { message: 'the comparison is not at the top of the screen' }).toBe(true)
  })
}

test('the comparison opens by keyboard, keeps its controls out of Tab while closed, and find-in-page reaches it', async ({ page }) => {
  watch(page, 'someone using a keyboard on the plans page')
  await page.setViewportSize({ width: 1440, height: 900 })
  await stubLive(page)
  await go(page, '/plans')
  const button = compareButton(page)
  const body = page.locator('#pl-cmp-body')
  await expect(button).toHaveAttribute('aria-expanded', 'false')
  expect(await body.getAttribute('hidden'), 'closed text is out of reach of find-in-page')
    .toBe(await page.evaluate(() => ('onbeforematch' in document.body ? 'until-found' : '')))
  await button.focus()
  await page.keyboard.press('Tab')
  expect(await body.evaluate((el) => el.contains(document.activeElement)), 'Tab went into the closed comparison').toBe(false)
  await button.focus()
  await page.keyboard.press('Enter')
  await expect(button).toHaveAttribute('aria-expanded', 'true')
  await expect(page.locator('.pl-t')).toBeVisible()
  await page.keyboard.press('Space')
  await expect(button).toHaveAttribute('aria-expanded', 'false')
  await expect(page.locator('.pl-t')).toBeHidden()
  await body.evaluate((el) => el.dispatchEvent(new Event('beforematch', { bubbles: true })))
  await expect(button).toHaveAttribute('aria-expanded', 'true')
})

test('adding #compare to the address of an open plans page opens the comparison, and so does Forward', async ({ page }) => {
  watch(page, 'someone who pastes a link into the tab they already have')
  await page.setViewportSize({ width: 390, height: 664 })
  await stubLive(page)
  await go(page, '/plans')
  const button = compareButton(page)
  await expect(button).toHaveAttribute('aria-expanded', 'false')
  await page.evaluate(() => { window.location.hash = 'compare' })
  await expect(button).toHaveAttribute('aria-expanded', 'true')
  await button.click()
  await expect(button).toHaveAttribute('aria-expanded', 'false')
  await page.goBack()
  await expect(page).toHaveURL(/\/plans$/)
  await expect(button).toHaveAttribute('aria-expanded', 'false')
  await page.goForward()
  await expect(button).toHaveAttribute('aria-expanded', 'true')
})

for (const theme of ['light', 'dark']) {
  for (const who of ['a visitor', 'a Pro customer']) test(`the Pro card's button dims instead of shrinking for ${who} with less motion, in ${theme}`, async ({ page }) => {
    watch(page, who)
    if (who === 'a Pro customer') await signIn(page, { plan: 'pro' })
    await page.addInitScript((t) => { localStorage.setItem('vs-t', t) }, theme)
    await go(page, '/plans')
    await page.emulateMedia({ reducedMotion: 'reduce' })
    const button = page.locator('.hpl-pro .pa-cta').locator('a, button').first()
    await expect(button).toHaveCSS('-webkit-tap-highlight-color', 'rgba(0, 0, 0, 0)')
    await expect(button).toHaveCSS('opacity', '1')
    await button.scrollIntoViewIfNeeded()
    await button.hover()
    await page.mouse.down()
    await expect(button).toHaveCSS('opacity', '0.7')
    await expect(button).toHaveCSS('transform', 'none')
    // Let go away from the button, so nothing opens.
    await page.mouse.move(2, 300)
    await page.mouse.up()
  })

  for (const who of ['a visitor while prices are down', 'a visitor with no price in their currency']) {
    test(`the docked bar's button can be read by ${who}, in ${theme}`, async ({ page }) => {
      watch(page, who)
      await page.setViewportSize({ width: 390, height: 664 })
      await page.addInitScript((t) => { localStorage.setItem('vs-t', t) }, theme)
      await page.route('**/api/get-prices*', who === 'a visitor while prices are down'
        ? answer({}, 503)
        : answer({ source: { monthly: 'live', yearly: 'live' }, monthly: { usd: 7 }, yearly: { usd: 48 } }))
      await go(page, '/plans')
      await compareButton(page).evaluate((el) => el.scrollIntoView({ block: 'center' }))
      const button = page.locator('.pl-bar :is(.pl-bar-go, .pl-bar-ghost)')
      await expect(button).toBeInViewport()
      const ratio = await button.evaluate((el) => {
        const px = document.createElement('canvas').getContext('2d', { willReadFrequently: true })
        const over = (colours) => { px.clearRect(0, 0, 1, 1); for (const c of colours) { px.fillStyle = c; px.fillRect(0, 0, 1, 1) } return [...px.getImageData(0, 0, 1, 1).data] }
        const lum = (c) => { const [r, g, b] = c.map((v) => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4 }); return 0.2126 * r + 0.7152 * g + 0.0722 * b }
        const grounds = []
        for (let n = el; n; n = n.parentElement) grounds.unshift(getComputedStyle(n).backgroundColor)
        const [a, b] = [lum(over(grounds)), lum(over([...grounds, getComputedStyle(el).color]))].sort((x, y) => y - x)
        return (a + 0.05) / (b + 0.05)
      })
      expect(ratio, 'the button text is too faint on the bar').toBeGreaterThanOrEqual(4.5)
    })
  }
}
