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
  // The Pro badge goes once the account is read. A key pressed before that opens the Pro window instead.
  if (plan === 'pro') await expect(page.locator('.tn-pro')).toHaveCount(0)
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

for (const [width, height] of SIZES) {
  test(`${width}: every point in the Pro window's picture sits on its line`, async ({ page }) => {
    await open(page, { width, height })
    await drag(page, 2)
    await expect(pro(page)).toBeVisible()
    const off = await pro(page).locator('.tn-ls-in').evaluateAll((cells) => cells.map((cell) => {
      const path = cell.querySelector('path')
      const m = path.getScreenCTM()
      const k = cell.querySelector('.tn-knob').getBoundingClientRect()
      const x = k.left + k.width / 2
      const y = k.top + k.height / 2
      const all = path.getTotalLength()
      return Math.min(...Array.from({ length: 101 }, (_, n) => { const q = path.getPointAtLength((all * n) / 100).matrixTransform(m); return Math.hypot(q.x - x, q.y - y) }))
    }))
    expect(off).toHaveLength(11)
    expect(Math.max(...off)).toBeLessThan(2)
  })
}

/** A real touch swipe, so the browser decides between scrolling and the page. */
async function swipe(page, x, y, by) {
  const cdp = await page.context().newCDPSession(page)
  const at = (type, yy) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y: yy }] })
  await at('touchStart', y)
  for (let n = 1; n <= 10; n++) { await at('touchMove', y + (by * n) / 10); await page.waitForTimeout(16) }
  await at('touchEnd')
}

test.describe('with a finger', () => {
  test.use({ hasTouch: true, isMobile: true })
  for (const plan of [undefined, 'pro']) {
    test(`${plan || 'free'}: a swipe that starts beside a point scrolls the panel, one on a point shapes the line`, async ({ page }) => {
      await open(page, { width: 390, height: 600, plan })
      const before = await hexes(page)
      const scroller = () => page.locator('.tn-ls[data-line]').evaluate((el) => el.getBoundingClientRect().top)
      // The panel is still sliding up when it first shows.
      await page.evaluate(() => Promise.all(document.getAnimations().filter((x) => x.effect.getTiming().iterations !== Infinity).map((x) => x.finished.catch(() => {}))))
      const top = await scroller()
      const b = await point(page, 2).locator('.tn-knob').boundingBox()
      await swipe(page, b.x + b.width / 2, b.y + 62, -90)
      await expect.poll(scroller).toBeLessThan(top - 30)
      expect(await hexes(page)).toEqual(before)
      await expect(pro(page)).toBeHidden()
      // Back to the top of the panel, clear of its own heading.
      await swipe(page, 195, 440, 140)
      await expect.poll(scroller).toBe(top)
      const k = await point(page, 2).locator('.tn-knob').boundingBox()
      await swipe(page, k.x + k.width / 2, k.y + k.height / 2, 30)
      if (plan) await expect(page.getByText('Your own shape')).toBeVisible()
      else await expect(pro(page)).toBeVisible()
    })
  }
})

test('on a phone the toolbar is still one row with Preview open', async ({ page }) => {
  for (const [width, height] of [[360, 640], [375, 667], [390, 664], [430, 760]]) {
    await open(page, { width, height })
    await page.keyboard.press('Escape')
    if (width < 374) {
      await page.locator('.tf-bar .tf-more').click()
      await page.getByRole('menuitem', { name: 'Preview' }).click()
    } else {
      await page.getByRole('button', { name: 'Preview', exact: true }).click()
      await expect(page.getByRole('button', { name: 'Scale', exact: true })).toBeVisible()
    }
    expect((await page.locator('.tf-bar').boundingBox()).height, `${width}`).toBeLessThan(64)
    await page.evaluate(() => sessionStorage.clear())
  }
})

test('a wrong code in the toolbar says so there, in the error colour', async ({ page }) => {
  await open(page)
  const code = page.getByRole('textbox', { name: 'Colour code' })
  await code.fill('#GG12')
  await expect(code).toHaveAccessibleDescription('Use a code like #3366FF or 36F.')
  await expect(page.locator('.tn-now-say')).toBeInViewport({ ratio: 1 })
  const [ring, err] = await page.locator('.tn-now').evaluate((el) => {
    const probe = document.createElement('i')
    probe.style.color = 'var(--err-strong)'
    el.append(probe)
    const out = [getComputedStyle(el).boxShadow, getComputedStyle(probe).color]
    probe.remove()
    return out
  })
  expect(ring).toContain(err)
  await code.blur()
  await expect(page.locator('.tn-now-say')).toHaveCount(0)
})

test('Reset and the last Undo hand the keyboard back to the line', async ({ page }) => {
  await open(page, { plan: 'pro' })
  await point(page, 2).focus()
  await page.keyboard.press('ArrowUp')
  await page.getByRole('button', { name: 'Reset the line' }).press('Enter')
  await expect(point(page, 2)).toBeFocused()
  const undo = page.getByRole('button', { name: 'Undo the last change to the line' })
  await undo.press('Enter')
  await expect(undo).toBeFocused()
  await undo.press('Enter')
  await expect(undo).toHaveCount(0)
  await expect(point(page, 2)).toBeFocused()
})

test('on a phone the figure being dragged stays whole at the top of the strip', async ({ page }) => {
  await open(page, { width: 390, height: 664, plan: 'pro' })
  await drag(page, 2, -80, false)
  const [tag, strip] = await Promise.all(['.tn-ls[data-line] .tn-lv[data-hot]', '.tn-ls[data-line]'].map((s) => page.locator(s).boundingBox()))
  expect(tag.y).toBeGreaterThanOrEqual(strip.y)
  await page.mouse.up()
})

const still = (page) => page.evaluate(() => Promise.all(document.getAnimations().filter((x) => x.effect.getTiming().iterations !== Infinity).map((x) => x.finished.catch(() => {}))))
const nudge = (page, word) => page.locator('.tn-nudge').getByRole('button', { name: new RegExp(`${word}$`) })

test.describe('the chosen step on a phone', () => {
  test.use({ hasTouch: true, isMobile: true })
  for (const [width, height] of [[390, 664], [320, 568]]) {
    for (const count of [9, 11, 13]) {
      test(`${width}, ${count} steps: a thumb takes the point it is on, moves nothing else by itself, and the page stays put`, async ({ page }) => {
        await open(page, { width, height, plan: 'pro' })
        await page.getByRole('radio', { name: String(count), exact: true }).click()
        await expect(page.locator('.tn-ls[data-line] .tn-ls-c')).toHaveCount(count)
        await page.locator('.tn-ls[data-line]').evaluate((el) => el.scrollIntoView({ block: 'center' }))
        await still(page)
        const top = () => page.locator('.tn-ls[data-line]').evaluate((el) => [el.getBoundingClientRect().top, scrollY])
        const mine = await page.locator('.tn-ls[data-line] .tn-ls-c').evaluateAll((els) => els.findIndex((el) => el.querySelector('.tn-dot--mine')))
        for (const i of [0, 1, mine - 1, mine + 1, count - 2, count - 1]) {
          const at = await top()
          const was = await hexes(page)
          const k = await point(page, i).locator('.tn-knob').boundingBox()
          // Up for the dark side and down for the light one, so there is always room to go. A thumb is rarely dead centre.
          await swipe(page, k.x + k.width / 2 + 7, k.y + k.height / 2, i < mine ? 24 : -24)
          await expect(point(page, i), `step ${i}`).toHaveAttribute('data-on', '')
          const now = await hexes(page)
          expect(now[i], `step ${i}`).not.toBe(was[i])
          expect(now[mine]).toBe(MINE)
          expect(await top()).toEqual(at)
          await page.getByRole('button', { name: 'Reset the line' }).click()
        }
        const row = await page.locator('.tn-nudge > *').evaluateAll((els) => els.map((el) => { const r = el.getBoundingClientRect(); return { mid: Math.round(r.top + r.height / 2), h: r.height, w: r.width, tag: el.tagName } }))
        expect(new Set(row.map((r) => r.mid)).size).toBe(1)
        for (const r of row.filter((x) => x.tag === 'BUTTON')) { expect(r.h).toBeGreaterThanOrEqual(44); expect(r.w).toBeGreaterThanOrEqual(44) }
      })
    }
  }

  test('Pro: pick a step by name, move it with the buttons, and Undo takes it back', async ({ page }) => {
    await open(page, { width: 390, height: 664, plan: 'pro' })
    const before = await hexes(page)
    await page.locator('#tn-nudge-step').click()
    await expect(page.getByRole('option')).toHaveCount(10)
    await page.getByRole('option', { name: '700', exact: true }).click()
    await nudge(page, 'darker').click()
    const after = await hexes(page)
    expect(after[7]).not.toBe(before[7])
    expect(after.slice(0, 6)).toEqual(before.slice(0, 6))
    await expect(pro(page)).toBeHidden()
    await page.getByRole('button', { name: 'Undo the last change to the line' }).click()
    expect(await hexes(page)).toEqual(before)
  })

  test('free: one press shows the change and one Pro window, and closing it puts the line back', async ({ page }) => {
    await open(page, { width: 390, height: 664 })
    const before = await hexes(page)
    await point(page, 2).tap()
    await nudge(page, 'darker').click()
    await expect(pro(page)).toBeVisible()
    expect((await hexes(page))[2]).not.toBe(before[2])
    await page.keyboard.press('Escape')
    await expect(pro(page)).toBeHidden()
    expect(await hexes(page)).toEqual(before)
    await page.waitForTimeout(400)
    await expect(pro(page)).toBeHidden()
  })
})

test('on a phone the keyboard ring clears the figure over its point', async ({ page }) => {
  await open(page, { width: 390, height: 664, plan: 'pro' })
  for (const i of [0, 10]) {
    await point(page, i === 0 ? 1 : 9).focus()
    await page.keyboard.press(i === 0 ? 'Home' : 'End')
    await expect(point(page, i)).toBeFocused()
    await still(page)
    const gap = await point(page, i).evaluate((el) => {
      const s = getComputedStyle(el.querySelector('.tn-knob'))
      const ring = parseFloat(s.outlineWidth) + parseFloat(s.outlineOffset)
      return el.querySelector('.tn-knob').getBoundingClientRect().top - ring * (parseFloat(s.scale) || 1) - el.closest('.tn-ls-c').querySelector('.tn-lv').getBoundingClientRect().bottom
    })
    expect(gap, `step ${i}`).toBeGreaterThanOrEqual(0)
  }
})

test('a wrong code is said once: where it is being typed', async ({ page }) => {
  for (const [width, height] of [[1440, 900], [768, 1024]]) {
    await open(page, { width, height })
    const said = page.getByText('Use a code like #3366FF or 36F.')
    await page.getByRole('textbox', { name: 'Colour code' }).fill('#GG12')
    await expect(said).toHaveCount(1)
    await expect(page.locator('.tn-now-say')).toBeVisible()
    // As a person would: into the field first, which puts the last good code back, then type.
    await page.locator('#tn-hex').click()
    await expect(said).toHaveCount(0)
    await page.locator('#tn-hex').fill('#GG12')
    await expect(said).toHaveCount(1)
    await expect(page.locator('.tn-now-say')).toHaveCount(0)
  }
})

test('on a tablet the pencil has a 44px press area, and its keyboard ring stays inside the code field', async ({ page }) => {
  await open(page, { width: 768, height: 1024 })
  await page.locator('.tn-now input').first().focus()
  await page.keyboard.press('Tab')
  const { size, ring, field } = await page.evaluate(() => {
    const at = document.activeElement
    const box = at.getBoundingClientRect()
    const style = getComputedStyle(at)
    const out = style.outlineStyle === 'none' ? NaN : parseFloat(style.outlineOffset) + parseFloat(style.outlineWidth)
    const f = document.querySelector('.tn-now').getBoundingClientRect()
    return { size: [box.width, box.height], ring: [box.left - out, box.top - out, -(box.right + out), -(box.bottom + out)], field: [f.left, f.top, -f.right, -f.bottom] }
  })
  expect(size).toEqual([44, 44])
  ring.forEach((edge, i) => expect(edge).toBeGreaterThanOrEqual(field[i]))
})
