// THE "MORE BELOW" PILL NEVER SITS OVER TEXT OR A CONTROL (phone).
//
// A scrolling preview stage shows a "More below" pill while there is more to scroll to. On a phone
// it used to float over the stage's own content: the Palette sheet's notes, Tint's Contrast Checker
// button and a chip, a Contrast paragraph, Type Scale's ratio value. It now has its own band under
// the stage. While the pill shows at 390 (touch), its box must not intersect any text node or
// control inside the stage; pressing it must scroll the stage; and at the bottom it goes.
//
// MUTATION: put the pill back inside `.tp-stage` (render it in `.tp-more-anchor` on a phone) and
// the intersection check fails on every tool that scrolls.
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'
import { openTypeScalePreview } from './type-scale-view.js'

const PHONE = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }

async function openPalette(page) {
  await go(page, '/create/palette')
  const row = page.getByRole('button', { name: 'Preview', exact: true })
  if (await row.first().isVisible().catch(() => false)) await row.first().click()
  else {
    await page.getByRole('button', { name: 'Extra tools' }).click()
    await page.getByRole('dialog', { name: 'Extra tools' }).getByRole('button', { name: 'Preview', exact: true }).click()
  }
  await expect(page.getByRole('dialog', { name: 'Palette preview' })).toBeVisible()
}
async function openTint(page) {
  await go(page, '/create/tint')
  await page.getByRole('tab', { name: 'Preview' }).or(page.getByRole('button', { name: 'Preview' })).first().click()
}

const TOOLS = [
  ['Palette preview sheet', openPalette],
  ['Tint preview', openTint],
  ['Contrast', (page) => go(page, '/create/contrast')],
  ['Type Scale preview', async (page) => { await go(page, '/create/type-scale'); await openTypeScalePreview(page) }],
]

// Boxes inside the stage that a person reads or presses, clipped to what the stage shows.
function overlapping(stageSelector) {
  const stage = document.querySelector(stageSelector)
  const pill = document.querySelector('.tp-more')
  if (!stage || !pill) return null
  const s = stage.getBoundingClientRect()
  const p = pill.getBoundingClientRect()
  const hits = []
  // Only the part of a box the stage actually shows counts: what it scrolls out of view is clipped.
  const hit = (r) => {
    const left = Math.max(r.left, s.left)
    const right = Math.min(r.right, s.right)
    const top = Math.max(r.top, s.top)
    const bottom = Math.min(r.bottom, s.bottom)
    return right > left && bottom > top && left < p.right && right > p.left && top < p.bottom && bottom > p.top
  }
  const walker = document.createTreeWalker(stage, NodeFilter.SHOW_TEXT)
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    if (!n.textContent.trim() || pill.contains(n)) continue
    const range = document.createRange()
    range.selectNodeContents(n)
    for (const r of range.getClientRects()) if (hit(r)) hits.push(n.textContent.trim().slice(0, 30))
  }
  for (const el of stage.querySelectorAll('button, a, input, select, [role="button"]')) {
    if (!pill.contains(el) && hit(el.getBoundingClientRect())) hits.push(`<${el.tagName.toLowerCase()}>`)
  }
  return hits
}

test.describe('More below pill at 390', () => {
  test.use(PHONE)
  for (const [name, open] of TOOLS) {
    test(`${name}: the pill clears the stage's text and controls, scrolls it, and goes at the bottom`, async ({ page }) => {
      watch(page, 'more-below')
      await open(page)
      const pill = page.locator('.tp-more')
      await expect(pill, 'the pill shows while there is more below').toBeVisible({ timeout: 10000 })
      const hits = await page.evaluate(overlapping, '.tp-stage[data-scrolls="true"]')
      expect(hits, `the pill sits over: ${hits}`).toEqual([])
      const before = await page.locator('.tp-stage[data-scrolls="true"]').evaluate((el) => el.scrollTop)
      await pill.click()
      await expect.poll(() => page.locator('.tp-stage[data-scrolls="true"]').evaluate((el) => el.scrollTop)).toBeGreaterThan(before)
      await page.locator('.tp-stage[data-scrolls="true"]').evaluate((el) => { el.scrollTop = el.scrollHeight })
      await expect(pill).toHaveCount(0)
    })
  }
})
