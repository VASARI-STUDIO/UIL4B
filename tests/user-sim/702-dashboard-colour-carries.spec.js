// A colour pasted into the header search on /projects goes with the person into the tool they pick.
//
// MUTATION: CommandPalette.jsx colour group: `path: to.to` -> the tool's own route, without `to.before`
// -> that tool's test goes red.
import { test, expect } from './base.js'
import { go, watch, signIn, tintHexField, tintYours } from './helpers.js'
import { complete, ago, MINUTE } from './fixtures/dashboard-projects.js'

const search = (page) => page.getByRole('combobox')
const openSearchBox = async (page) => {
  await expect(page.locator('.ws-tools')).toBeVisible()
  await page.locator('.pnav-find').click()
  await expect(search(page)).toBeFocused()
}
const group = (page, hex) => page.getByRole('group', { name: `Open ${hex} in` })
const paste = async (page, value, hex) => {
  await openSearchBox(page)
  await search(page).fill(value)
  await expect(group(page, hex).getByRole('option')).toHaveCount(4)
}
const pick = (page, hex, name) => group(page, hex).getByRole('option', { name: new RegExp(`^${name}`) }).click()
const firstSwatch = (page) => page.evaluate(() => new URL(location.href).searchParams.get('c')?.split(',')[0] || null)

for (const [w, h, who] of [[390, 664, 'signed out'], [1440, 900, 'signed in with a saved brand']]) {
  test.describe(`${w}px, ${who}`, () => {
    test.beforeEach(async ({ page }) => {
      watch(page, 'a designer pasting a colour')
      await page.setViewportSize({ width: w, height: h })
      if (w > 390) await signIn(page, { plan: 'free', projects: [complete('p-done', 'Violet Lime', ago(10 * MINUTE))] })
      await go(page, '/projects')
    })

    test('contrast opens on the pasted colour', async ({ page }) => {
      await paste(page, '#ff0000', '#FF0000')
      await pick(page, '#FF0000', 'Contrast')
      await expect(page).toHaveURL(/\/create\/contrast\?fg=FF0000/i)
      // A phone shows the pair as two buttons; wider pages show the code in a field.
      if (w === 390) await expect(page.locator('.cc-phone-actions button').first()).toContainText('#FF0000')
      else await expect(page.locator('main input').first()).toHaveValue(/#?FF0000/i)
    })

    test('tint opens on the pasted colour', async ({ page }) => {
      await paste(page, '#0a7', '#00AA77')
      await pick(page, '#00AA77', 'Tint')
      await expect(page).toHaveURL(/\/create\/tint/)
      await expect(tintHexField(page)).toHaveValue('#00AA77')
      await expect(tintYours(page)).toHaveAttribute('data-step', '500')
    })

    test('palette opens with the pasted colour first', async ({ page }) => {
      await paste(page, '#FF0000', '#FF0000')
      await pick(page, '#FF0000', 'Palette')
      await expect(page).toHaveURL(/\/create\/palette/)
      const first = page.locator('.pal-col').first().locator('.pal-hex')
      await expect(first).toBeVisible()
      await expect(first).toHaveText('#FF0000')
      expect(['FF0000', null]).toContain(await firstSwatch(page))
    })
  })
}

test('Enter opens the first match with the colour', async ({ page }) => {
  watch(page, 'a designer who types and presses Enter')
  await go(page, '/projects')
  await paste(page, '#1F6FEB', '#1F6FEB')
  await search(page).press('Enter')
  await expect(page).toHaveURL(/\/create\/palette\?c=1F6FEB,/i)
})

test('clearing the search drops the colour', async ({ page }) => {
  watch(page, 'a designer who thinks better of a colour')
  await go(page, '/projects')
  await paste(page, '#1F6FEB', '#1F6FEB')
  await search(page).fill('')
  await expect(page.getByRole('group', { name: /^Open #/ })).toHaveCount(0)
  await search(page).fill('contrast')
  await page.getByRole('option', { name: /Contrast/ }).first().click()
  await expect(page).toHaveURL(/\/create\/contrast$/)
})
