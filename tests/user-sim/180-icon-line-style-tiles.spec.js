// ENDS AND CORNERS: TWO ROWS OF THREE CHOICES, BOTH ON SHOW.
//
// A person sees how a line ends (Round, Flat, Square) and how a corner turns (Round, Sharp, Bevel) without
// opening anything. For Pro, every one of the nine mixes is two presses at most. For Free, the other choices
// carry a lock; pressing one changes nothing and opens a prompt with two close-ups of this icon. A row that
// would change nothing on this icon says so.
//
// HOW TO SEE EACH FAIL (src/pages/IconLibrary.jsx, src/components/library/IconLineRows.jsx, src/utils/iconLineEffect.js):
//   pickEnds drops its `locked` guard                   -> "a locked choice changes nothing"
//   drop `data-opens-popup` from a locked choice        -> "arrow keys reach a locked choice without opening the prompt"
//   closeUp returns its input                           -> "the prompt zooms in on this icon"
//   sameFrame returns its input                         -> "a plain circle has no ends or corners to change"
//   CornerPic draws arms of two lengths                 -> "the corner pictures are true right angles"
import { test, expect } from './base.js'
import { go, signIn, watch } from './helpers.js'
import { ICONIFY_HOSTS, ICONIFY_STUB_HEADER, isLiveIconify } from './iconify-stub.js'

test.skip(isLiveIconify(), 'the artwork is served here so its ends and corners are known')

const drawing = (inner) => `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24"><g fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2">${inner}</g></svg>`
const CHECK = drawing('<path d="M4 13l5 5L20 7"/>')
const CIRCLE = drawing('<circle cx="12" cy="12" r="9"/>')

const PERSONA = 'someone choosing a line style for an icon'

/** Open the customiser as a signed-in free viewer, a signed-out one, or Pro. */
async function openAs(browser, plan, body = CHECK) {
  const ctx = await browser.newContext({ colorScheme: 'dark', viewport: { width: 1440, height: 900 } })
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write']).catch(() => {})
  const page = await ctx.newPage()
  watch(page, PERSONA)
  await page.addInitScript(() => {
    window.__clipboardWrites = []
    const orig = navigator.clipboard.writeText.bind(navigator.clipboard)
    navigator.clipboard.writeText = (text) => { window.__clipboardWrites.push(text); return orig(text) }
  })
  await page.route((u) => ICONIFY_HOSTS.includes(u.hostname) && /^\/[^/]+\/[^/]+\.svg$/.test(u.pathname), (route) => route.fulfill({
    status: 200, contentType: 'image/svg+xml; charset=utf-8', headers: { 'access-control-allow-origin': '*', [ICONIFY_STUB_HEADER]: '1' }, body,
  }).catch(() => { /* page closed mid-flight */ }))
  if (plan) await signIn(page, { plan })
  await go(page, '/create/icons')
  const cell = page.locator('.ig .ic').first()
  await expect(cell).toBeVisible({ timeout: 20_000 })
  await cell.click()
  await expect(page.locator('.ied-ground')).toBeVisible({ timeout: 20_000 })
  // The code sits in a closed disclosure; open it so its Copy can be reached.
  await page.locator('#ied-sec-code .ied-disc').click()
  await expect(page.locator('.ied-lns')).toBeVisible({ timeout: 20_000 })
  return { ctx, page }
}

const ends = (page, name) => page.getByRole('radiogroup', { name: 'Ends' }).getByRole('radio', { name: new RegExp(`^${name}`) })
const corners = (page, name) => page.getByRole('radiogroup', { name: 'Corners' }).getByRole('radio', { name: new RegExp(`^${name}`) })
const NAMES = { round: 'Round', butt: 'Flat', square: 'Square', miter: 'Sharp', bevel: 'Bevel' }
const primary = (page) => page.locator('.ied-pri.ied-pr')
const prompt = (page) => page.getByRole('dialog', { name: 'Mix any ends and corners', exact: true })
const drawn = (page) => page.locator('.ied-ground svg').first().evaluate((svg) => {
  const cs = getComputedStyle(svg.querySelector('path, line, polyline, polygon, circle, ellipse, rect'))
  return `${cs.strokeLinecap} ${cs.strokeLinejoin}`
})
const written = async (page) => {
  await primary(page).click()
  await expect.poll(() => page.evaluate(() => window.__clipboardWrites.length), { timeout: 10_000 }).toBeGreaterThan(0)
  return page.evaluate(() => window.__clipboardWrites.at(-1))
}

test('for Pro, all nine mixes are two presses at most, drawn on the icon and copied', async ({ browser }) => {
  const { ctx, page } = await openAs(browser, 'pro')
  for (const cap of ['round', 'butt', 'square']) {
    for (const join of ['round', 'miter', 'bevel']) {
      await ends(page, NAMES[cap]).click()
      await corners(page, NAMES[join]).click()
      await expect(ends(page, NAMES[cap])).toHaveAttribute('aria-checked', 'true')
      await expect(corners(page, NAMES[join])).toHaveAttribute('aria-checked', 'true')
      await expect.poll(() => drawn(page)).toBe(`${cap} ${join}`)
    }
  }
  await expect(page.locator('.ied-lns'), 'nothing is locked for Pro').not.toContainText('Pro')
  await expect(ends(page, 'Square')).toHaveAccessibleName('Square')
  const file = await written(page)
  expect(file).toMatch(/stroke-linecap="square"/)
  expect(file).toMatch(/stroke-linejoin="bevel"/)
  await ctx.close()
})

test('for Pro, arrows, Home and End move through a row and choose', async ({ browser }) => {
  const { ctx, page } = await openAs(browser, 'pro')
  await corners(page, 'Round').focus()
  for (const [key, name] of [['ArrowRight', 'Sharp'], ['End', 'Bevel'], ['ArrowRight', 'Round'], ['ArrowLeft', 'Bevel'], ['Home', 'Round']]) {
    await page.keyboard.press(key)
    await expect(corners(page, name), key).toBeFocused()
    await expect(corners(page, name), key).toHaveAttribute('aria-checked', 'true')
  }
  await expect(ends(page, 'Round'), 'the other row stays as it was').toHaveAttribute('aria-checked', 'true')
  await ctx.close()
})

for (const [who, plan] of [['a signed-in free viewer', 'free'], ['a signed-out viewer', null]]) {
  test(`${who}: a locked choice changes nothing, and Copy SVG writes the round file`, async ({ browser }) => {
    const { ctx, page } = await openAs(browser, plan)
    await expect(page.getByText('More in Pro', { exact: true }), 'each row says it once').toHaveCount(2)
    for (const [row, name] of [[ends, 'Flat'], [ends, 'Square'], [corners, 'Sharp'], [corners, 'Bevel']]) {
      await expect(row(page, name)).toHaveAccessibleName(`${name}, Pro`)
      await expect(row(page, name).locator('.ied-ln-n svg'), `${name} has a lock`).toBeVisible()
      await row(page, name).click()
      await expect(prompt(page)).toBeVisible()
      await page.keyboard.press('Escape')
      await expect(prompt(page)).toHaveCount(0)
      await expect(row(page, name), 'focus did not come back').toBeFocused()
      await expect(row(page, name)).toHaveAttribute('aria-checked', 'false')
      await expect(row(page, 'Round')).toHaveAttribute('aria-checked', 'true')
    }
    expect(await drawn(page)).toBe('round round')
    const file = await written(page)
    expect(file).toMatch(/stroke-linecap="round"/)
    expect(file).not.toMatch(/stroke-linecap="(square|butt)"/)
    await ctx.close()
  })
}

test('arrow keys reach a locked choice without opening the prompt', async ({ browser }) => {
  const { ctx, page } = await openAs(browser, 'free')
  await ends(page, 'Round').focus()
  await page.keyboard.press('ArrowRight')
  await expect(ends(page, 'Flat')).toBeFocused()
  await page.waitForTimeout(300)
  await expect(prompt(page)).toHaveCount(0)
  await page.keyboard.press('Enter')
  await expect(prompt(page)).toBeVisible()
  await ctx.close()
})

test('the prompt zooms in on this icon: now, and with the choice pressed', async ({ browser }) => {
  const { ctx, page } = await openAs(browser, null)
  await corners(page, 'Sharp').click()
  await expect(prompt(page)).toContainText('With sharp corners')
  const imgs = page.locator('.pg-pair-art img')
  await expect(imgs).toHaveCount(2)
  const text = async (n) => page.evaluate(async (s) => (await fetch(s)).text(), await imgs.nth(n).getAttribute('src'))
  const [now, next] = [await text(0), await text(1)]
  const frame = (svg) => /viewBox="([^"]+)"/.exec(svg)[1]
  expect(Number(frame(now).split(' ')[2]), 'half of the icon’s 24 units').toBe(12)
  expect(frame(next), 'both pictures show the same spot').toBe(frame(now))
  expect(now).toContain('stroke-linejoin="round"')
  expect(next).toContain('stroke-linejoin="miter"')
  await ctx.close()
})

test('the corner pictures are true right angles with equal arms and the point in the middle', async ({ browser }) => {
  const { ctx, page } = await openAs(browser, null)
  const pics = await page.locator('.ied-ln[data-line="corners"] .ied-ln-pic').evaluateAll((els) => els.map((svg) => {
    const [ax, ay, px, py, bx, by] = svg.querySelector('path').getAttribute('d').match(/[\d.]+/g).map(Number)
    return { dot: (ax - px) * (bx - px) + (ay - py) * (by - py), arms: Math.hypot(ax - px, ay - py) - Math.hypot(bx - px, by - py), middle: px - svg.viewBox.baseVal.width / 2 }
  }))
  expect(pics).toEqual([0, 1, 2].map(() => ({ dot: 0, arms: 0, middle: 0 })))
  await ctx.close()
})

test('a plain circle has no ends or corners to change, and its rows keep their height', async ({ browser }) => {
  const heights = (page) => page.locator('.ied-ln').evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().height)))
  const other = await openAs(browser, null)
  await expect(other.page.locator('.ied-ln-b')).toHaveCount(6)
  const before = await heights(other.page)
  await other.ctx.close()
  const { ctx, page } = await openAs(browser, null, CIRCLE)
  await expect(page.getByText('No open ends on this icon', { exact: true })).toBeVisible({ timeout: 20_000 })
  await expect(page.getByText('Drawn as curves, so no corners to change', { exact: true })).toBeVisible()
  await expect(page.locator('.ied-ln-b')).toHaveCount(0)
  expect(await heights(page)).toEqual(before)
  await ctx.close()
})
