// The sales page on a phone: the first screen, the colour rows, the hand-off to
// Palette and Back, no sideways scroll, and the wide page unchanged from 768.
import { test, expect } from './base.js'
import { go, goHoldingApp } from './helpers.js'

const rows = (page) => page.locator('.mh-first .mh-band')
const hexes = (page) => rows(page).locator('.mh-hex').allTextContents()
const randomise = (page) => page.locator('.mh-first').getByRole('button', { name: 'Randomise' })

for (const [height, limit] of [[600, 540], [560, 500]]) {
  test(`first screen at 390x${height}: the main button ends by ${limit}`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height })
    await go(page, '/')
    await expect(rows(page)).toHaveCount(5)
    const box = await page.locator('.mh-first .mh-go').boundingBox()
    expect(box.y + box.height).toBeLessThanOrEqual(limit)
  })
}

test('Randomise changes the page and a kept colour stays; Palette opens with the five and Back brings them back', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 664 })
  await go(page, '/')
  await rows(page).nth(1).click()
  await expect(rows(page).nth(1)).toHaveAttribute('aria-pressed', 'true')
  const before = await hexes(page)
  const poster = page.locator('.mh-poster')
  const colour = () => poster.evaluate((el) => getComputedStyle(el).backgroundColor)
  const was = await colour()
  await expect(async () => {
    await randomise(page).click()
    expect(await colour()).not.toBe(was)
  }).toPass()
  const after = await hexes(page)
  expect(after[1]).toBe(before[1])
  expect(after[0]).not.toBe(before[0])
  await expect(page.getByRole('heading', { name: 'This page is now in your colours.' })).toBeVisible()
  await expect(page.getByRole('status').filter({ hasText: 'New palette' })).toHaveCount(1)

  const link = page.getByRole('link', { name: 'Open these colours in Palette' })
  await link.scrollIntoViewIfNeeded()
  const y = await page.evaluate(() => window.scrollY)
  await link.click()
  await expect(page).toHaveURL(/\/create\/palette/)
  for (const hex of after) await expect(page.getByText(hex, { exact: false }).first()).toBeVisible()

  await page.goBack()
  expect(await hexes(page)).toEqual(after)
  await expect(rows(page).nth(1)).toHaveAttribute('aria-pressed', 'true')
  await expect.poll(async () => Math.abs((await page.evaluate(() => window.scrollY)) - y)).toBeLessThan(80)
})

for (const width of [320, 360, 390, 430]) {
  test(`no sideways scroll at ${width}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 700 })
    await go(page, '/')
    await expect(rows(page)).toHaveCount(5)
    await page.locator('#start').scrollIntoViewIfNeeded()
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0)
  })
}

test('768 shows the wide page and asks for none of the phone files', async ({ page }) => {
  const asked = []
  page.on('request', (r) => asked.push(r.url()))
  await page.setViewportSize({ width: 768, height: 1000 })
  await go(page, '/')
  await expect(page.locator('.hh-hero h1')).toBeVisible()
  await expect(page.locator('.mh')).toHaveCount(0)
  expect(asked.filter((u) => /\/home-phone\/|PhoneHome/.test(u))).toEqual([])
})

test('the export picture and the closing button open the toolkit, and the prices read as two lines', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 664 })
  await go(page, '/')
  const phone = page.locator('.mh:not(.mh-shell)')
  await expect(phone.locator('a.mh-see')).toHaveAttribute('href', '/projects')
  await expect(phone.locator('.hm-close a')).toHaveAttribute('href', '/projects')
  await expect(phone.locator('.hm-close p')).toHaveText('Free to start. No account needed.')
  await phone.locator('#plans').scrollIntoViewIfNeeded()
  await expect(phone.locator('.mh-terms > span').last()).toHaveText(/^Or US\$\d+ a month, paid monthly\.$/)
})

test('the served first screen and React\u2019s put the headline and the main button on the same pixels at 390', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  const geometry = (scope) => page.evaluate((sel) => Object.fromEntries(['.mh-h1', '.mh-go', '.mh-poster .mh-h2'].map((c) => {
    const el = document.querySelector(`${sel} ${c}`)
    const b = el.getBoundingClientRect()
    return [c, { text: el.textContent, x: Math.round(b.x), y: Math.round(b.y), width: Math.round(b.width), height: Math.round(b.height) }]
  })), scope)
  let shell
  await goHoldingApp(page, '/', async () => {
    await page.waitForSelector('#boot-shell .mh-go')
    await page.waitForFunction(() => [...document.querySelectorAll('link[rel="stylesheet"]')].every((l) => !!l.sheet)
      && document.fonts.check('600 40px Geist', document.querySelector('#boot-shell .mh-h1').textContent))
    shell = await geometry('#boot-shell')
  })
  await expect(page.locator('#boot-shell')).toHaveCount(0)
  await expect(page.locator('.mh #examples h2')).toBeAttached()
  expect(await geometry('.mh:not(.mh-shell)')).toEqual(shell)
})

test('/#plans opens the phone page at its plans, under the header', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await go(page, '/#plans')
  await expect(page.locator('.mh:not(.mh-shell) #plans h2')).toBeAttached()
  // Its distance below the header's bottom edge: not under it, and not far down the screen.
  const gap = () => page.evaluate(() => Math.round(document.querySelector('#plans').getBoundingClientRect().top - document.querySelector('nav.pnav').getBoundingClientRect().bottom))
  await expect.poll(gap).toBeGreaterThanOrEqual(-1)
  expect(await gap()).toBeLessThanOrEqual(60)
})
