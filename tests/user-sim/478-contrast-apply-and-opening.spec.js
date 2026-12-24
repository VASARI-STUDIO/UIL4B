// The HCT Pro prompt's picture, on the Palette Builder.
//
//   H1  the prompt has its picture on the right, drawn from the column's own colour
//
// MUTATIONS (each turns the test red):
//   the HCT call to openProModal drops `proof`/`visualRight`
//   the ramp is drawn from a fixed colour, not the column's
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'
import { hexToHct } from '../../src/utils/colors.js'

test.describe('The HCT Pro prompt', () => {
  const FIVE = ['14224A', '249EAF', 'F2C14E', '2563EB', 'C0392B']

  test.use({ viewport: { width: 1440, height: 900 } })

  test('H1 it has a picture on the right, drawn from the column\'s own colour', async ({ page }) => {
    watch(page, 'a free designer reading what HCT editing would add')
    await go(page, `/create/palette?c=${FIVE.join(',')}`)
    await page.locator('.plb-col').first().hover()
    await page.getByRole('button', { name: 'Edit PRIMARY in HCT' }).click()
    const dialog = page.getByRole('dialog', { name: 'Fine-tune any colour in HCT' })
    await expect(dialog).toBeVisible()

    const ramp = dialog.locator('.pg-hct')
    await expect(ramp).toBeVisible()
    await expect(ramp.locator('.pg-hct-ramp li')).toHaveCount(10)
    await expect(ramp.locator('.pg-hct-ramp li.is-current')).toHaveCount(1)

    // Info on the left, picture on the right.
    const words = await dialog.locator('.pg-main').boundingBox()
    const picture = await ramp.boundingBox()
    expect(picture.x, 'the picture is right of the words').toBeGreaterThan(words.x + words.width - 1)

    // The values are this colour's own, not a stock one.
    const [hue, chroma, tone] = hexToHct(`#${FIVE[0]}`)
    const vals = await ramp.locator('.pg-hct-vals li').allTextContents()
    expect(vals.join(' ')).toContain(`Hue${Math.round(hue)}°`)
    expect(vals.join(' ')).toContain(`Chroma${Math.round(chroma)}`)
    expect(vals.join(' ')).toContain(`Tone${Math.round(tone)}`)
  })
})
