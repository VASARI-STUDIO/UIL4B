// The browser tests run on a test build. Its style sheets must load in the live build's order, or a rule that wins
// on the site loses here and a real fault passes.
//
// MUTATION: vite.config.js without liveStyleOrder() -> global.css comes first and this goes red.
import { test, expect } from './base.js'
import { goRaw, watch } from './helpers.js'

test('the header styles load before the shared ones, as on the site', async ({ page }) => {
  watch(page, 'a tester')
  await goRaw(page, '/', { waitUntil: 'commit' })
  await expect(page.locator('link[rel="stylesheet"][href*="/index-"]')).toHaveCount(1)
  const names = await page.locator('head link[rel="stylesheet"][href*="/assets/"]').evaluateAll((els) => els.map((el) => el.getAttribute('href').split('/').pop().split('-')[0]))
  expect(names.slice(0, 3)).toEqual(['PillNav', 'global', 'index'])
})
