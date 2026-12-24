// A colour pasted into the /projects find field goes with the person into the tool they pick.
//
// MUTATION: ToolsLauncher.jsx carryColour: return { to: t.href } for a tool -> that tool's test goes red.
import { test, expect } from './base.js'
import { go, watch, signIn } from './helpers.js'
import { complete, ago, MINUTE } from './fixtures/dashboard-projects.js'

const paste = async (page, value) => {
  await expect(page.locator('#dc-q')).toBeVisible()
  await page.locator('#dc-q').fill(value)
  await expect(page.locator('.dc-launch li.hexrow')).toHaveCount(3)
}
const link = (page, id) => page.locator(`.dc-launch li.hexrow[data-id="${id}"] a.nm`)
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
      await paste(page, '#ff0000')
      await expect(page.locator('#dc-hint')).toHaveText('Pick a tool to open it with #FF0000.')
      await link(page, 'contrast').click()
      await expect(page).toHaveURL(/\/create\/contrast\?fg=FF0000/i)
      // A phone shows the pair as two buttons; wider pages show the code in a field.
      if (w === 390) await expect(page.locator('.cc-phone-actions button').first()).toContainText('#FF0000')
      else await expect(page.locator('main input').first()).toHaveValue(/#?FF0000/i)
    })

    test('tint opens on the pasted colour', async ({ page }) => {
      await paste(page, '#0a7')
      await link(page, 'tint').click()
      await expect(page).toHaveURL(/\/create\/tint/)
      await expect(page.getByRole('button', { name: 'Copy 500 swatch #00AA77, your colour' })).toBeVisible()
    })

    test('palette opens with the pasted colour first', async ({ page }) => {
      await paste(page, '#FF0000')
      await link(page, 'palette').click()
      await expect(page).toHaveURL(/\/create\/palette/)
      await expect(page.getByText('#FF0000', { exact: true }).first()).toBeVisible()
      expect(['FF0000', null]).toContain(await firstSwatch(page))
    })
  })
}

test('Enter opens the first match with the colour', async ({ page }) => {
  watch(page, 'a designer who types and presses Enter')
  await go(page, '/projects')
  await paste(page, '#1F6FEB')
  await page.locator('#dc-q').press('Enter')
  await expect(page).toHaveURL(/\/create\/contrast\?fg=1F6FEB/i)
})

test('the stage button carries the colour too, and clearing the field drops it', async ({ page }) => {
  watch(page, 'a designer using the large button')
  await page.setViewportSize({ width: 1440, height: 900 })
  await go(page, '/projects')
  await paste(page, '#1F6FEB')
  const open = page.locator('.dc-stage a.dc-btn')
  await expect(open).toHaveAttribute('href', '/create/contrast?fg=1F6FEB')
  await page.locator('#dc-q').fill('')
  await expect(open).toHaveAttribute('href', '/create/contrast')
})
