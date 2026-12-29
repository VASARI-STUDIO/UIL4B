// Semantic Colour on a phone held sideways: all four statuses in view, the open one kept in view, and an editor that
// still fits when the text is enlarged. What the sample shop shows is checked in 757.
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'

test.describe('a phone on its side', () => {
  test.use({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true })

  for (const [width, height] of [[844, 390], [780, 360], [915, 412]]) test(`${width}x${height}: Semantic Colour shows all four statuses whole, each control still 44px`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    watch(page, 'someone holding a phone sideways')
    await go(page, '/create/semantic-color')
    const list = await page.locator('.sc-colours').evaluate((el) => {
      const box = el.getBoundingClientRect()
      return { spare: el.scrollHeight - el.clientHeight, rows: [...el.querySelectorAll('.sc-colour')].map((r) => { const b = r.getBoundingClientRect(); return b.top >= box.top - 1 && b.bottom <= box.bottom + 1 }) }
    })
    expect(list.rows).toEqual([true, true, true, true])
    expect(list.spare).toBeLessThanOrEqual(1)
    for (const more of await page.locator('.sc-role-more').all()) {
      const b = await more.boundingBox()
      expect(b.width).toBeGreaterThanOrEqual(44)
      expect(b.height).toBeGreaterThanOrEqual(44)
    }
    // The menu and your colour still answer.
    await page.locator('.sc-role-more').nth(1).click()
    await expect(page.getByRole('menu')).toBeVisible()
    await page.keyboard.press('Escape')
    const mine = page.locator('.sc-brand input:not([type="color"])')
    await mine.fill('#0F766E')
    await mine.press('Enter')
    await expect(mine).toHaveValue(/#0F766E/i)
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0)
  })

  for (const reducedMotion of ['no-preference', 'reduce']) for (const [width, height] of [[844, 390], [780, 360], [768, 390], [915, 412]]) test(`${width}x${height}, motion ${reducedMotion}: the colour being changed stays in view with its way back, whichever is opened`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    await page.emulateMedia({ reducedMotion })
    watch(page, 'someone holding a phone sideways')
    await go(page, '/create/semantic-color')
    // How many pixels of the open row, or of its way back, the list cuts off.
    const cut = () => page.locator('.sc-colour[data-selected]').evaluate((row) => {
      const list = row.closest('.sc-colours').getBoundingClientRect()
      return Math.max(...[row, row.querySelector('.sc-all-four')].map((el) => { const b = el.getBoundingClientRect(); return Math.max(list.top - b.top, b.bottom - list.bottom) }))
    })
    const settled = () => page.locator('.sc-colours').evaluate((el) => Promise.all(el.getAnimations({ subtree: true }).map((a) => a.finished.catch(() => {}))))
    for (const name of ['Information', 'Error', 'Success', 'Warning']) {
      const row = page.locator('.sc-colour', { hasText: name })
      await row.locator('button').first().click()
      await expect(page.locator('.sc-colour[data-selected]')).toContainText(name)
      await settled()
      await expect.poll(cut, name).toBeLessThanOrEqual(1)
    }
    // Each one opened from rest, too.
    for (const name of ['Information', 'Success']) {
      await page.locator('.sc-all-four').click()
      await expect(page.locator('.sc-colour[data-selected]')).toHaveCount(0)
      await settled()
      await page.locator('.sc-colour', { hasText: name }).locator('button').first().click()
      await expect(page.locator('.sc-colour[data-selected]')).toContainText(name)
      await settled()
      await expect.poll(cut, `${name} from rest`).toBeLessThanOrEqual(1)
    }
  })
})

test.describe('on its side', () => {
  test.use({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true })

  for (const [width, height] of [[844, 390], [780, 360]]) for (const [i, role] of ['error', 'warning', 'success', 'info'].entries()) test(`${width}x${height}, text at 200%, ${role}: the colour is in view, the editor shows the whole code, and nothing covers anything`, async ({ page }) => {
    await go(page, '/create/semantic-color')
    await page.evaluate(() => document.documentElement.style.setProperty('-webkit-text-size-adjust', '200%'))
    await page.setViewportSize({ width: width - 1, height })
    await page.setViewportSize({ width, height })
    await expect(page.locator('html[data-large-text]')).toHaveCount(1)
    await page.locator('.sc-colour-name').nth(i).click({ position: { x: 24, y: 8 } })
    await expect(page.locator('.sc-colour[data-selected] .sc-colour-name')).toBeInViewport({ ratio: 0.9 })
    const code = page.locator(`#sc-code-${role}`)
    await code.fill('#991B1B')
    expect(await code.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(0)
    const strip = await page.locator('.sc-editor').evaluate((el) => [...el.querySelectorAll('.sc-editor-note, .sc-hue, .sc-hue span, button')].filter((x) => x.getClientRects().length)
      .every((x) => { const b = x.getBoundingClientRect(); return b.right <= innerWidth && b.bottom <= innerHeight + 1 && b.top >= el.getBoundingClientRect().top - 1 }))
    expect(strip).toBe(true)
    const apart = await page.locator('.sc-editor').evaluate((el) => {
      const boxes = [...el.querySelectorAll('.sc-editor-head > b, input[type="text"], .sc-role-picker, .sc-editor-head > button')].filter((x) => x.getClientRects().length).map((x) => x.getBoundingClientRect()).sort((a, b) => a.left - b.left)
      return boxes.length === 5 && boxes.every((b, n) => !n || b.left >= boxes[n - 1].right - 1)
    })
    expect(apart).toBe(true)
    // Refused words are drawn on one line so the open colour stays whole, and read out in full.
    const note = page.locator('.sc-editor-note')
    const line = (await note.boundingBox()).height
    for (const [typed, full, drawn] of [['#808080', /^This colour is too close to grey\. Showing #/, /Too close to grey\. Showing #/], ['hello there', /^Not a colour\. Try #\w{6}, rgb\(\) or a name\.$/, /Not a colour\. Try #\w{6}\./]]) {
      await code.fill(typed)
      await expect(note).toHaveText(full)
      await expect(code).toHaveAccessibleDescription(full)
      expect(await note.evaluate((el) => getComputedStyle(el, '::after').content)).toMatch(drawn)
      expect((await note.boundingBox()).height).toBeCloseTo(line, 0)
      expect(await page.locator('.sc-colour[data-selected]').evaluate((row) => {
        const r = row.getBoundingClientRect(); const box = row.closest('.sc-colours').getBoundingClientRect()
        return r.top >= box.top - 1 && r.bottom <= box.bottom + 1
      })).toBe(true)
    }
    await code.fill('#991B1B')
    // Measured on the words themselves: the name and the code reach no further than the round button's edge.
    await expect.poll(() => page.locator('.sc-colour[data-selected]').evaluate((row) => {
      const back = row.querySelector('.sc-all-four').getBoundingClientRect()
      return [...row.querySelectorAll('.sc-colour-name, .sc-colour-name ~ *')].filter((el) => !el.matches('.sc-all-four') && !el.querySelector('.sc-all-four') && el.getClientRects().length).every((el) => {
        const words = document.createRange(); words.selectNodeContents(el)
        return [...words.getClientRects()].every((r) => r.right <= back.left + 1 || r.bottom <= back.top || r.top >= back.bottom)
      })
    })).toBe(true)
  })
})
