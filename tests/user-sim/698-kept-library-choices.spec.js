// Library choices survive a reload and leaving then pressing Back: the emoji
// skin tone, the Font Gallery view, its compared fonts, and the search word and
// category of the Icon Library and Font Gallery.
//
// MUTATIONS these must catch: plain useState for skinTone, view or compare; drop
// the q write in either library's URL effect.
import { test, expect } from './base.js'
import { go, signIn } from './helpers.js'

const WIDTHS = [390, 1440]

async function leaveAndReturn(page) {
  await go(page, '/terms')
  await page.goBack()
}

for (const width of WIDTHS) {
  for (const signedIn of [false, true]) {
    test.describe(`${width}px, signed ${signedIn ? 'in' : 'out'}`, () => {
      test.use({ viewport: { width, height: 900 } })
      test.beforeEach(async ({ page }) => { if (signedIn) await signIn(page) })

      test('emoji skin tone', async ({ page }) => {
        await go(page, '/create/emoji')
        await page.locator('.emoji-tone-btn').click()
        await page.locator('.emoji-skin-btn').nth(3).click()
        const current = page.locator('.emoji-tone-current')
        const chosen = await current.textContent()
        await page.reload()
        await expect(current).toHaveText(chosen)
        await leaveAndReturn(page)
        await expect(current).toHaveText(chosen)
      })

      test('icon search word', async ({ page }) => {
        await go(page, '/create/icons')
        const search = page.getByRole('searchbox').first()
        await search.fill('house')
        await expect(page).toHaveURL(/[?&]q=house/)
        await page.reload()
        await expect(search).toHaveValue('house')
        await leaveAndReturn(page)
        await expect(search).toHaveValue('house')
      })

      test('font search, view and compared fonts', async ({ page }) => {
        await go(page, '/create/font-gallery')
        const add = page.getByRole('button', { name: /^Add .+ to comparison$/ }).first()
        const family = (await add.getAttribute('aria-label')).replace(/^Add (.+) to comparison$/, '$1')
        await add.click()
        const picked = page.getByRole('button', { name: `Remove ${family} from comparison` }).first()
        const search = page.getByLabel('Search font families')
        await search.fill(family)
        await page.reload()
        await expect(search).toHaveValue(family)
        await expect(picked).toBeVisible()
        await leaveAndReturn(page)
        await expect(search).toHaveValue(family)
        await expect(picked).toBeVisible()
      })
    })
  }
}

test.describe('1440px view and category', () => {
  test.use({ viewport: { width: 1440, height: 900 } })

  test('Font Gallery grid view and category', async ({ page }) => {
    await go(page, '/create/font-gallery')
    const grid = page.getByRole('button', { name: 'Grid', exact: true }).first()
    await grid.click()
    const serif = page.getByRole('group', { name: 'Filter by category' }).first().getByRole('button', { name: /^Serif/ })
    await serif.click()
    await expect(page).toHaveURL(/category=/)
    await page.reload()
    await expect(grid).toHaveAttribute('aria-pressed', 'true')
    await expect(serif).toHaveAttribute('aria-pressed', 'true')
    await leaveAndReturn(page)
    await expect(grid).toHaveAttribute('aria-pressed', 'true')
    await expect(serif).toHaveAttribute('aria-pressed', 'true')
  })

  test('a plain fresh visit starts with an empty search', async ({ page }) => {
    await go(page, '/create/font-gallery?q=inter')
    await go(page, '/create/font-gallery')
    await expect(page.getByLabel('Search font families')).toHaveValue('')
  })
})
