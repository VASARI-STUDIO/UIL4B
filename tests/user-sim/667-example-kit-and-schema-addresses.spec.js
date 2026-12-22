// The example kit shows nothing as done; a bad structured data address is flagged and left out.
import { test, expect } from './base.js'
import { go } from './helpers.js'

test('the signed-out example kit has no tick and no circle', async ({ page }) => {
  await go(page, '/projects')
  const kit = page.getByRole('region', { name: 'Example brand kit' })
  await expect(kit.locator('.db-part')).toHaveCount(4)
  // Mutation: remove `example: true` from exampleKit().
  await expect(kit.locator('.db-tick, .db-circle')).toHaveCount(0)
})

test('a bad address is flagged beside its field and left out of the code', async ({ page }) => {
  await go(page, '/seo')
  await page.getByRole('tab', { name: /schema|structured/i }).or(page.getByRole('button', { name: /schema|structured/i })).first().click()
  const url = page.getByRole('textbox', { name: 'URL', exact: true })
  const code = page.locator('.seo-tags-code').filter({ hasText: 'ld+json' })
  await url.fill('example dot com')
  // Mutation: pass `f` straight to buildSchema.
  await expect(url).toHaveAttribute('aria-invalid', 'true')
  await expect(code).not.toContainText('example dot com')
  await url.fill('https://example.com/page')
  await expect(url).not.toHaveAttribute('aria-invalid', 'true')
  await expect(code).toContainText('https://example.com/page')
})
