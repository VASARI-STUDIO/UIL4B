// What was typed in the SEO Inspector and the feedback form comes back after a
// reload and after leaving and pressing Back, signed out and signed in.
//
// MUTATIONS these must catch: swap useStoredFields for plain useState in
// MetaInspector; delete the writeKept effect in Feedback.jsx; drop claimDrafts
// from App.jsx (the last test).
import { test, expect } from './base.js'
import { go, signIn } from './helpers.js'

const WIDTHS = [390, 1440]

for (const width of WIDTHS) {
  for (const signedIn of [false, true]) {
    test.describe(`${width}px, signed ${signedIn ? 'in' : 'out'}`, () => {
      test.use({ viewport: { width, height: 900 } })
      test.beforeEach(async ({ page }) => { if (signedIn) await signIn(page) })

      test('SEO Inspector fields', async ({ page }) => {
        await go(page, '/seo')
        const title = page.getByLabel(/Page title/)
        const description = page.getByLabel(/Meta description/)
        await title.fill('A title worth keeping')
        await description.fill('A description worth keeping')
        await page.reload()
        await expect(title).toHaveValue('A title worth keeping')
        await go(page, '/terms')
        await page.goBack()
        await expect(title).toHaveValue('A title worth keeping')
        await expect(description).toHaveValue('A description worth keeping')
      })

      test('feedback message', async ({ page }) => {
        await go(page, '/feedback')
        const message = page.locator('textarea.fb-textarea')
        await message.fill('Half a thought about the gradient tool')
        await page.reload()
        await expect(message).toHaveValue('Half a thought about the gradient tool')
        await go(page, '/terms')
        await page.goBack()
        await expect(message).toHaveValue('Half a thought about the gradient tool')
        await message.fill('')
        await page.reload()
        await expect(message).toHaveValue('')
      })
    })
  }
}

test('a draft another account wrote in this tab is dropped', async ({ page }) => {
  await go(page, '/feedback')
  const message = page.locator('textarea.fb-textarea')
  await message.fill('Written by someone who has since signed out')
  await page.evaluate(() => sessionStorage.setItem('vs-draft-owner', JSON.stringify('someone-else')))
  await page.reload()
  await expect(message).toHaveValue('')
})
