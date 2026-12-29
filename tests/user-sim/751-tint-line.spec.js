// /create/tint: the lightness line. Everyone sees and can try it; Pro keeps it. Your colour never moves.
import { test, expect } from './base.js'
import { go, signIn, watch } from './helpers.js'

const SIZES = [[1440, 900], [768, 1024], [390, 664], [320, 568]]
const MINE = '#2563EB'

async function open(page, { width = 1440, height = 900, plan } = {}) {
  watch(page)
  await page.setViewportSize({ width, height })
  if (plan) await signIn(page, { plan })
  await go(page, '/create/tint')
  await expect(page.locator('.tn-c')).toHaveCount(11)
  if (width < 768) await page.locator('#tn-adjust').click()
  await expect(point(page, 2)).toBeVisible()
}
const point = (page, i) => page.locator(`[role="slider"][data-i="${i}"]`)
const hexes = (page) => page.locator('.tn-c').evaluateAll((els) => els.map((el) => el.style.getPropertyValue('--c').toUpperCase()))
const value = (page, i) => point(page, i).getAttribute('aria-valuenow').then(Number)
const pro = (page) => page.getByRole('dialog', { name: 'Shape the lightness line' })

/** Drag one point darker: down the columns, or left along the rows. */
async function drag(page, i, by = 30, let_go = true) {
  const b = await point(page, i).locator('.tn-knob').boundingBox()
  const x = b.x + b.width / 2
  const y = b.y + b.height / 2
  const rows = await page.locator('.tn').getAttribute('data-layout') === 'tab'
  await page.mouse.move(x, y)
  await page.mouse.down()
  for (let n = 1; n <= 6; n++) await page.mouse.move(rows ? x - (by * n) / 6 : x, rows ? y : y + (by * n) / 6)
  if (let_go) await page.mouse.up()
}

for (const [width, height] of SIZES) {
  test(`free ${width}: the line can be tried, and closing the Pro window puts it back`, async ({ page }) => {
    await open(page, { width, height })
    const before = await hexes(page)
    await drag(page, 2, 30, false)
    const during = await hexes(page)
    expect(during[2]).not.toBe(before[2])
    expect(during[5]).toBe(MINE)
    expect(during.slice(5)).toEqual(before.slice(5))
    await page.mouse.up()
    await expect(pro(page)).toBeVisible()
    await pro(page).getByRole('button', { name: 'Undo' }).click()
    await expect(pro(page)).toBeHidden()
    expect(await hexes(page)).toEqual(before)
  })

  test(`Pro ${width}: the line stays, Undo takes back the whole drag, Reset clears it`, async ({ page }) => {
    await open(page, { width, height, plan: 'pro' })
    const before = await hexes(page)
    await drag(page, 2)
    await drag(page, 8)
    const after = await hexes(page)
    await expect(pro(page)).toBeHidden()
    expect(after[2]).not.toBe(before[2])
    expect(after[8]).not.toBe(before[8])
    expect(after[5]).toBe(MINE)
    await expect(page.getByText('Your own shape')).toBeVisible()
    await expect(page.getByRole('radiogroup', { name: 'Curve' }).getByRole('radio', { checked: true })).toHaveCount(0)
    await page.getByRole('button', { name: 'Undo the last change to the line' }).click()
    const one = await hexes(page)
    expect(one[2]).toBe(after[2])
    expect(one[8]).toBe(before[8])
    await page.getByRole('button', { name: 'Reset the line' }).click()
    expect(await hexes(page)).toEqual(before)
    await page.keyboard.press('Control+z')
    expect(await hexes(page)).toEqual(one)
  })
}

test('the arrow keys move a point one per cent at a time and reach every other point', async ({ page }) => {
  await open(page, { plan: 'pro' })
  await point(page, 2).focus()
  const was = await value(page, 2)
  await page.keyboard.press('ArrowUp')
  await page.keyboard.press('ArrowUp')
  await expect.poll(() => value(page, 2)).toBe(was + 2)
  await page.keyboard.press('Control+z')
  await expect.poll(() => value(page, 2)).toBe(was)
  for (const i of [3, 4, 6]) {
    await page.keyboard.press('ArrowRight')
    await expect(point(page, i)).toBeFocused()
  }
  await page.keyboard.press('Home')
  await expect(point(page, 0)).toBeFocused()
  await expect(page.locator('.tn-scale [role="slider"][tabindex="0"]')).toHaveCount(1)
})

test('on free, an arrow key opens the same Pro window, and Escape puts the line back', async ({ page }) => {
  await open(page)
  const before = await hexes(page)
  await point(page, 7).focus()
  await page.keyboard.press('ArrowDown')
  await expect(pro(page)).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(pro(page)).toBeHidden()
  expect(await hexes(page)).toEqual(before)
})

test('a press without a drag copies the step, as anywhere else on it, and asks for nothing', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await open(page)
  const before = await hexes(page)
  await point(page, 3).click()
  await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toContain(before[3])
  await page.waitForTimeout(300)
  await expect(pro(page)).toBeHidden()
  expect(await hexes(page)).toEqual(before)
})

test('Escape in the middle of a drag drops it', async ({ page }) => {
  await open(page, { plan: 'pro' })
  const before = await hexes(page)
  await drag(page, 2, 40, false)
  await page.keyboard.press('Escape')
  expect(await hexes(page)).toEqual(before)
  await page.mouse.up()
  expect(await hexes(page)).toEqual(before)
})

test('a shaped line survives a reload, another colour and another number of steps', async ({ page }) => {
  await open(page, { plan: 'pro' })
  await drag(page, 2)
  const kept = await hexes(page)
  await page.reload()
  await expect(page.locator('.tn-c')).toHaveCount(11)
  await expect.poll(() => hexes(page)).toEqual(kept)
  await page.getByRole('radio', { name: '9', exact: true }).click()
  await expect(page.locator('.tn-c')).toHaveCount(9)
  await expect(page.getByText('Your own shape')).toBeVisible()
  await page.getByRole('textbox', { name: 'Colour code' }).fill('#0F766E')
  await expect(page.locator('.tn-yours')).toHaveAttribute('style', /#0F766E/i)
  await page.getByRole('radio', { name: 'Soft ends' }).click()
  await expect(page.getByText('Your own shape')).toBeHidden()
})

test('the pieces of the line meet at every edge', async ({ page }) => {
  for (const [width, height] of [[1440, 900], [768, 1024]]) {
    await open(page, { width, height })
    await drag(page, 2, 40, false)
    const gaps = await page.evaluate(() => {
      const ends = [...document.querySelectorAll('.tn-scale .tn-curve path')].map((p) => {
        const m = p.getScreenCTM()
        return [p.getPointAtLength(0), p.getPointAtLength(p.getTotalLength())].map((q) => q.matrixTransform(m))
      })
      return ends.slice(1).map(([a], i) => Math.hypot(a.x - ends[i][1].x, a.y - ends[i][1].y))
    })
    expect(Math.max(...gaps)).toBeLessThan(1)
    await page.mouse.up()
    await page.keyboard.press('Escape')
  }
})

for (const [width, height] of [...SIZES, [1104, 768]]) {
  test(`${width}: the toolbar shows the colour, changes it, and stays one row`, async ({ page }) => {
    await open(page, { width, height })
    if (width < 768) await page.keyboard.press('Escape')
    const bar = page.locator('.tf-bar')
    if (width >= 768) {
      const code = page.getByRole('textbox', { name: 'Colour code' })
      await expect(code).toHaveValue(MINE)
      await code.fill('#B45309')
      await expect(page.locator('#tn-hex')).toHaveValue('#B45309')
    } else {
      await expect(bar.getByRole('button', { name: `Change ${MINE}` })).toBeVisible()
    }
    const fit = await bar.evaluate((el) => {
      const kids = [...el.children].filter((c) => c.getClientRects().length && c.offsetWidth)
      const r = kids.map((c) => c.getBoundingClientRect())
      return { rows: Math.max(...r.map((b) => b.top + b.height / 2)) - Math.min(...r.map((b) => b.top + b.height / 2)), over: r.some((b, i) => i && b.left < r[i - 1].right - 5), wide: Math.max(...r.map((b) => b.right)) - innerWidth }
    })
    expect(fit.rows).toBeLessThan(4)
    expect(fit.over).toBe(false)
    expect(fit.wide).toBeLessThanOrEqual(0)
  })
}
