// EMOJI LIBRARY: STYLE NAMES READ IN FULL, SEARCH TAKES WHAT PEOPLE PASTE, AND A RELOAD KEEPS IT.
//
// MUTATIONS (each makes a test below go red):
//   - icon-emoji-library.css, .emd-style-label: `white-space:nowrap; overflow:hidden` -> "names read in full"
//   - emojiSearch.js, searchEmoji: return searchBy(...) straight away -> "pasted emoji"
//   - EmojiLibrary.jsx: useState('') for the search -> "a reload keeps"
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'
import { answerIconifyBatches } from './iconify-stub.js'

const PERSONA = 'someone looking for an emoji to use'
// The cell draws a picture, so it is found by its title, "Details for 👍".
const cell = (page, char) => page.locator(`.emoji-cell[title*="${char}"]`).first()

for (const [width, height] of [[1440, 900], [1024, 768], [390, 664], [320, 568]]) {
  test(`style names read in full at ${width}`, async ({ page }) => {
    watch(page, PERSONA)
    await page.setViewportSize({ width, height })
    await answerIconifyBatches(page, (prefix, name) => `<title>${prefix}/${name}</title><circle cx="12" cy="12" r="8"/>`)
    await go(page, '/create/emoji')
    await page.locator('input[type="search"]').fill('thumbs up')
    await cell(page, '👍').click()
    const names = page.getByRole('dialog').locator('.emd-style-label, .emd-style-by, .emd-apple-note')
    await expect(page.getByRole('dialog').locator('.emd-style-img')).toHaveCount(4)
    const cut = await names.evaluateAll(els => els.filter(e => e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1).map(e => e.textContent))
    expect(cut, 'names cut short').toEqual([])
  })
}

test('a pasted emoji, and words run together, find the emoji', async ({ page }) => {
  watch(page, PERSONA)
  await page.setViewportSize({ width: 390, height: 664 })
  await go(page, '/create/emoji')
  for (const typed of ['👍🏽', 'thumbsup']) {
    await page.locator('input[type="search"]').fill(typed)
    await expect(page.locator('.emoji-cell'), `${typed}: one result`).toHaveCount(1)
    await expect(cell(page, '👍'), typed).toBeVisible()
  }
})

test('a reload keeps the emoji search, and clearing it clears the address', async ({ page }) => {
  watch(page, PERSONA)
  await page.setViewportSize({ width: 390, height: 664 })
  await go(page, '/create/emoji')
  await page.locator('input[type="search"]').fill('pizza')
  await expect(page).toHaveURL(/[?&]q=pizza/)
  await page.reload()
  await expect(page.locator('input[type="search"]')).toHaveValue('pizza')
  await expect(cell(page, '🍕')).toBeVisible()
  await page.locator('input[type="search"]').fill('')
  await expect(page).not.toHaveURL(/q=/)
})
