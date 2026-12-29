// Semantic Colour: pressing a colour moves the view of the shop into that colour's message.
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'
import { button } from './semantic-page.js'

async function open(page, { width = 1440, height = 900 } = {}) {
  watch(page, 'a designer picking status colours')
  await page.setViewportSize({ width, height })
  await go(page, '/create/semantic-color')
  await expect(page.locator('#sc-edit-error')).toBeVisible()
}

const PLACE = { error: '.sc-order-error', warning: '.sc-stock', success: '.sc-shipment', info: '.sc-deliveries' }
const scale = (page) => page.locator('.sc-orders-inner').evaluate((el) => new DOMMatrix(getComputedStyle(el).transform).a)
const settled = (page) => expect(page.locator('.sc-orders[data-moving]')).toHaveCount(0)
const whole = (page, place) => page.locator('.sc-orders').evaluate((view, sel) => {
  const v = view.getBoundingClientRect()
  const r = view.querySelector(sel).getBoundingClientRect()
  return r.left >= v.left - 1 && r.right <= v.right + 1 && r.top >= v.top - 1 && r.bottom <= v.bottom + 1
}, place)

test('each colour fills the view with its own message, and All four goes back', async ({ page }) => {
  await open(page)
  for (const role of ['error', 'warning', 'success', 'info']) {
    await page.locator(`#sc-edit-${role}`).click()
    await settled(page)
    expect(await scale(page), role).toBeGreaterThan(1.3)
    expect(await whole(page, PLACE[role]), `${role} is seen whole`).toBe(true)
  }
  await button(page, 'All four').click()
  await expect(page.locator('.sc-editor')).toHaveCount(0)
  await settled(page)
  expect(await page.locator('.sc-orders-inner').evaluate((el) => el.style.transform)).toBe('')
  await expect(page.locator('#sc-edit-info')).toBeFocused()
})

test('Escape and Done also go back', async ({ page }) => {
  await open(page)
  for (const leave of [() => page.keyboard.press('Escape'), () => button(page, 'Done').click()]) {
    await page.locator('#sc-edit-warning').click()
    await settled(page)
    expect(await scale(page)).toBeGreaterThan(1.3)
    await leave()
    await expect.poll(() => scale(page)).toBe(1)
  }
})

test('the words are drawn at the size they are shown, never stretched', async ({ page }) => {
  await open(page)
  await page.locator('#sc-edit-warning').click()
  await settled(page)
  const layers = await page.locator('.sc-orders-inner').evaluate((el) => { const s = getComputedStyle(el); return [s.willChange, s.backfaceVisibility, s.transitionProperty.includes('transform'), s.transform.startsWith('matrix(')] })
  expect(layers).toEqual(['auto', 'visible', false, true])
})

test('a neighbour in the shop can be pressed to move to it', async ({ page }) => {
  await open(page)
  await page.locator('#sc-edit-warning').click()
  await settled(page)
  await page.locator('.sc-shipment').click({ position: { x: 60, y: 20 } })
  await expect(page.getByLabel('Success hex')).toBeVisible()
  await settled(page)
  expect(await whole(page, PLACE.success)).toBe(true)
})

test('Tab never lands on a message the view has moved past', async ({ page }) => {
  await open(page)
  await page.locator('#sc-edit-warning').click()
  await settled(page)
  expect(await page.locator('.sc-orders button').evaluateAll((els) => els.filter((el) => el.tabIndex === 0).map((el) => el.className))).toEqual(['sc-alert sc-stock'])
})

test('with reduced motion the view jumps', async ({ browser }) => {
  const page = await browser.newPage({ reducedMotion: 'reduce', viewport: { width: 1440, height: 900 } })
  await open(page)
  const first = await page.evaluate(() => { document.getElementById('sc-edit-warning').click(); return new Promise((done) => { requestAnimationFrame(() => requestAnimationFrame(() => done(document.querySelector('.sc-orders-inner').style.transform))) }) })
  await page.waitForTimeout(700)
  expect(first).toContain('scale')
  expect(await page.locator('.sc-orders-inner').evaluate((el) => el.style.transform)).toBe(first)
  await page.close()
})

for (const [width, height] of [[320, 480], [390, 500], [320, 568], [390, 600], [390, 664], [430, 932]]) {
  test(`phone ${width}x${height}: the pressed colour is on top and nothing is cut`, async ({ page }) => {
    await open(page, { width, height })
    for (const role of ['error', 'warning', 'success', 'info']) {
      await page.locator(`#sc-edit-${role}`).click()
      await expect(page.locator('.sc-rows > :first-child')).toHaveAttribute('data-role', role)
      await page.waitForTimeout(500)
      const faults = await page.locator('.sc-rows').evaluate((rows) => {
        const box = rows.getBoundingClientRect()
        const tiles = [...rows.children].slice(1).map((el) => el.getBoundingClientRect())
        const top = rows.firstElementChild.querySelector('.sc-phone-code').getBoundingClientRect()
        const card = rows.firstElementChild.querySelector('.sc-phone-message').getBoundingClientRect()
        const out = []
        if (tiles.some((r) => r.height < 44 || r.width < 44 || r.bottom > box.bottom + 1)) out.push('a tile is small or cut')
        if (card.top < top.bottom || card.bottom > tiles[0].top) out.push(`the message is cut: ${Math.round(card.top - top.bottom)} ${Math.round(tiles[0].top - card.bottom)}`)
        if (document.documentElement.scrollWidth > innerWidth) out.push('sideways scroll')
        return out
      })
      expect(faults, role).toEqual([])
    }
    await page.locator('#sc-edit-info').getByText('All four').click()
    await expect(page.locator('.sc-editor')).toHaveCount(0)
    await expect(page.locator('.sc-rows > :first-child')).toHaveAttribute('data-role', 'error')
  })
}
