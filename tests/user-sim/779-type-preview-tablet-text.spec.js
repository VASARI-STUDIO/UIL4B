// The Type Scale preview on Tablet, with Check sizes off and on: the rider's lines stay readable, no size mark lies
// on the article's side notes, and the button that scrolls a preview is named by the words on it.
//
// MUTATIONS (each should turn the named test red):
//   rider    take `flex-basis:100%` off `.is-mid .tsd-o-btns`: the rider test fails
//   marks    put the rail back in `grid-column:1/span 3` with Check sizes on: the marks test fails
//   name     name the button "Scroll the preview down" alone: the name tests fail
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'
import { openTypeScalePreview } from './type-scale-view.js'

async function openOn(page, [width, height], scene, device) {
  watch(page, 'someone looking at their type on a tablet page')
  await page.setViewportSize({ width, height })
  await go(page, '/create/type-scale')
  const dialog = await openTypeScalePreview(page)
  if (scene) await dialog.getByRole('tab', { name: scene }).click()
  if (device) {
    await dialog.getByRole('button', { name: device, exact: true }).click()
    await expect(dialog.locator('.tsd-scene')).toHaveClass(/is-mid/)
  }
  return dialog
}
const checkSizes = async (dialog) => {
  await dialog.getByRole('button', { name: 'Check sizes' }).click()
  await expect(dialog.locator('.tsd-scene')).toHaveAttribute('data-marks', 'on')
}

for (const size of [[768, 1024], [1024, 768], [1440, 900]]) {
  test(`the rider's name is on one line and the address on two at most, at ${size[0]}`, async ({ page }) => {
    const dialog = await openOn(page, size, 'Order tracking', 'Tablet')
    const lines = () => dialog.locator('.tsd-o-who > .tsd-t').evaluateAll((els) => els.map((el) => {
      const range = document.createRange()
      range.selectNodeContents(el)
      const tops = [...range.getClientRects()].map((r) => r.top)
      return tops.filter((top, i) => i === 0 || top > tops[i - 1] + 4).length
    }))
    for (const on of [false, true]) {
      if (on) await checkSizes(dialog)
      const [name, address] = await lines()
      expect(name, `name, marks ${on}`).toBe(1)
      expect(address, `address, marks ${on}`).toBeLessThanOrEqual(2)
      await expect(dialog.locator('.tsd-o-btns'), 'Call and Message are both there').toHaveText('CallMessage')
    }
  })

  test(`no size mark lies on the article's side notes, at ${size[0]}`, async ({ page }) => {
    const dialog = await openOn(page, size, 'Editorial article', 'Tablet')
    await checkSizes(dialog)
    const out = await dialog.locator('.tsd-scene').evaluate((scene) => {
      const marks = [...scene.querySelectorAll('.tsd-mk')].map((el) => [el.textContent, el.getBoundingClientRect()])
      const notes = [...scene.querySelectorAll('.tsd-e-rail .tsd-t')].flatMap((el) => {
        const range = document.createRange()
        range.selectNodeContents(el)
        return [...range.getClientRects()].map((r) => [el.textContent, r])
      })
      return { marks: marks.length, notes: notes.length, hits: marks.flatMap(([m, a]) => notes
        .filter(([, b]) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom).map(([n]) => `${m} on ${n}`)) }
    })
    expect(out.marks, 'marks are drawn').toBeGreaterThan(3)
    expect(out.notes, 'the four side notes, each on one line').toBe(4)
    expect(out.hits).toEqual([])
  })
}

for (const size of [[390, 664], [1440, 900]]) {
  test(`the button that scrolls the preview is named by its own words, at ${size[0]}`, async ({ page }) => {
    const dialog = await openOn(page, size)
    const more = dialog.locator('.tp-more')
    await expect(more).toHaveText('More below')
    await expect(more).toHaveAccessibleName(/^More below\b.*scroll the preview/i)
  })
}
