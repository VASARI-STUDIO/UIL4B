// PALETTE BUILDER: the colour editor edits what is on screen, and the Adjust bar
// is one row at every width.
//
//   H1  with an Adjust slider moved, the editor opens on the colour the column
//       shows, and the slider is back at zero (the lens is baked in)
//   H2  the editor says "Edit colour", prints no dash and no Requested/Achieved
//       readout; it is still Pro (a free account gets the upgrade dialog and the
//       lens is left alone)
//   H3  the Adjust bar has no CSS button; Save or share holds the CSS (Copy CSS
//       variables, plus Show CSS on a phone)
//   H4  the four sliders share one row at 1440 and 768; at 390 four pills and
//       one slider, the bar the same height whichever pill is chosen
//
// MUTATIONS (each turns the tests named red):
//   the editor is mounted on the base colour with no bake      -> "H1"
//   the title goes back to "Edit — HCT", or the readout returns -> "H2"
//   the footer gets its Copy CSS button back                    -> "H3"
//   the bar goes back to a 2x2 grid at 768, or has no pills     -> "H4"
import { test, expect } from './base.js'
import { go, signIn, watch } from './helpers.js'

const BOARD = '/create/palette?c=14224A,249EAF,F2C14E,2563EB,C0392B'
const hexOf = (s) => s.trim().toLowerCase()

test.describe('The colour editor', () => {
  test('H1 it opens on the colour the column shows, with the lens baked in', async ({ page }) => {
    watch(page, 'a Pro designer who shifted the hue and then edits a colour')
    await signIn(page, { plan: 'pro' })
    await page.setViewportSize({ width: 1440, height: 900 })
    await go(page, BOARD)
    await page.locator('#plb-h').fill('20')
    const col = page.locator('.plb-col').first()
    const shown = hexOf(await col.locator('.plb-hex').first().textContent())
    expect(shown, 'the hue shift changed the colour').not.toBe('#14224a')

    await col.hover()
    await page.getByRole('button', { name: 'Edit PRIMARY in HCT' }).click()
    await expect(page.locator('.plb-picker')).toBeVisible()
    expect(hexOf(await page.locator('.plb-picker-hex').inputValue()), 'the editor shows the on-screen colour').toBe(shown)
    await expect(page.locator('#plb-h'), 'the lens is back at zero').toHaveValue('0')
    expect(hexOf(await col.locator('.plb-hex').first().textContent()), 'the column is the same colour').toBe(shown)

    // One Undo brings the shifted board back.
    await page.getByRole('button', { name: /^Undo/ }).click()
    await expect(page.locator('#plb-h')).toHaveValue('20')
  })

  test('H2 it is titled Edit colour, says nothing in dashes, and stays Pro', async ({ page }) => {
    watch(page, 'a Pro designer reading the editor')
    await signIn(page, { plan: 'pro' })
    await page.setViewportSize({ width: 1440, height: 900 })
    await go(page, BOARD)
    await page.locator('.plb-col').first().hover()
    await page.getByRole('button', { name: 'Edit PRIMARY in HCT' }).click()
    const picker = page.locator('.plb-picker')
    await expect(picker.locator('.plb-pop-title')).toHaveText('Edit colour')
    const text = await picker.evaluate((el) => el.textContent)
    expect(text).not.toMatch(/[–—]/)
    expect(text).not.toMatch(/Requested|Achieved/)
    await expect(picker.getByRole('button', { name: 'What is HCT?' })).toBeVisible()
  })

  test('H2 a free account gets the upgrade dialog, and an Adjust slider is left alone', async ({ page }) => {
    watch(page, 'a free designer trying the editor with a hue shift')
    await page.setViewportSize({ width: 1440, height: 900 })
    await go(page, BOARD)
    await page.locator('#plb-h').fill('20')
    await page.locator('.plb-col').first().hover()
    await page.getByRole('button', { name: 'Edit PRIMARY in HCT' }).click()
    await expect(page.getByRole('dialog', { name: 'Tune this colour by eye' })).toBeVisible()
    await expect(page.locator('.plb-picker')).toHaveCount(0)
    await expect(page.locator('#plb-h'), 'a refused edit bakes nothing').toHaveValue('20')
  })
})

test.describe('The Adjust bar', () => {
  test('H3 it has no CSS button, and Save or share holds the CSS', async ({ page }) => {
    watch(page, 'a designer looking for the CSS')
    for (const [width, phone] of [[1440, false], [390, true]]) {
      await page.setViewportSize({ width, height: 844 })
      await go(page, BOARD)
      await expect(page.locator('.plb-adjust')).toBeVisible()
      await expect(page.locator('.plb-adjust .plb-copycss'), `${width}px`).toHaveCount(0)
      await page.getByRole('button', { name: 'Save or share' }).click()
      await expect(page.locator('.sav').getByRole('button', { name: 'Copy CSS', exact: true }), `${width}px`).toBeVisible()
      // Show is offered at every width.
      const show = page.getByRole('button', { name: 'Show CSS', exact: true })
      await expect(show, `${width}px`).toHaveCount(1)
      if (phone) {
        await show.click()
        await expect(page.getByRole('dialog', { name: 'CSS', exact: true })).toBeVisible()
      }
    }
  })

  for (const width of [1440, 768]) {
    test(`H4 the four sliders share one row at ${width}`, async ({ page }) => {
      watch(page, `a designer at ${width}px`)
      await page.setViewportSize({ width, height: 900 })
      await go(page, BOARD)
      const tops = []
      for (const id of ['plb-h', 'plb-s', 'plb-b', 'plb-temp']) {
        const input = page.locator(`#${id}`)
        await expect(input).toBeVisible()
        tops.push(await page.locator('.plb-adjust-fields .tl-slider').filter({ has: input }).evaluate((el) => el.offsetTop))
      }
      expect(new Set(tops).size, `offsetTops ${tops}`).toBe(1)
      await expect(page.locator('.plb-adjust-pick'), 'no pills when the sliders fit').toBeHidden()
      // Bands, not tops: the icon cell now carries a caption, so it is taller than
      // the Reset button beside it. Cells that overlap vertically share a band.
      const bar = await page.locator('.plb-adjust-bar').evaluate((el) => {
        const boxes = [...el.children].filter((c) => c.getClientRects().length).map((c) => c.getBoundingClientRect()).sort((a, b) => a.top - b.top)
        const bands = []
        for (const b of boxes) {
          const band = bands[bands.length - 1]
          if (band && b.top < band.bottom - 1) band.bottom = Math.max(band.bottom, b.bottom)
          else bands.push({ bottom: b.bottom })
        }
        return { rows: bands.length }
      })
      expect(bar.rows, 'the icon and Reset share a band, the four sliders sit under them').toBeLessThanOrEqual(2)
    })
  }

  test('H4 at 390 four pills and one slider, the same height whichever pill is chosen', async ({ page }) => {
    watch(page, 'a designer on a phone')
    await page.setViewportSize({ width: 390, height: 844 })
    await go(page, BOARD)
    const bar = page.locator('.plb-adjust')
    const pills = page.getByRole('group', { name: 'Adjustment to show' })
    await expect(pills.getByRole('button')).toHaveCount(4)
    const visible = () => bar.locator('input[type=range]').evaluateAll((els) => els.filter((e) => e.getClientRects().length).length)
    expect(await visible()).toBe(1)
    const h0 = (await bar.boundingBox()).height
    for (const name of ['Saturation', 'Lightness', 'Temperature']) {
      await pills.getByRole('button', { name }).click()
      expect(await visible(), name).toBe(1)
      expect(Math.abs((await bar.boundingBox()).height - h0), name).toBeLessThanOrEqual(1)
    }
    const scrollW = await page.evaluate(() => document.documentElement.scrollWidth)
    expect(scrollW, 'nothing runs sideways').toBeLessThanOrEqual(390)
  })
})
