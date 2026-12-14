// A FREE VIEWER CAN PRESS CUSTOM SIZE, AND NOTHING CHANGES.
//
// Custom is marked Pro (lock and tag). A Free or signed-out viewer who presses it gets the shared Pro
// popup headed "Custom export sizes are Pro" and the size stays at 24: no field opens, Copy SVG,
// Download, Save and the code Copy stay live, and there is no preview line. (This replaces the old
// rule where Free could preview a custom size and only the export was locked; the popup itself is
// covered in 464-icon-pro-control-cta.spec.js.) A Pro viewer gets the field with no popup.
//
// HOW TO SEE EACH FAIL (src/pages/IconLibrary.jsx):
//   pickCustom drops its `!isPro` guard  -> "pressing Custom changes nothing" (a field opens)
//   Custom loses its Pro tag             -> "sees Custom marked Pro"
import { test, expect } from './base.js'
import { go, signIn, watch } from './helpers.js'

const PERSONA = 'someone without Pro trying a custom icon size'

/** Open the customiser as a signed-in free viewer or a signed-out one. */
async function openAs(browser, plan) {
  const ctx = await browser.newContext({ colorScheme: 'dark', viewport: { width: 1440, height: 900 } })
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write']).catch(() => {})
  const page = await ctx.newPage()
  watch(page, PERSONA)
  await page.addInitScript(() => {
    window.__clipboardWrites = []
    const orig = navigator.clipboard.writeText.bind(navigator.clipboard)
    navigator.clipboard.writeText = (text) => { window.__clipboardWrites.push(text); return orig(text) }
  })
  if (plan) await signIn(page, { plan })
  await go(page, '/create/icons')
  const cell = page.locator('.ig .ic').first()
  await expect(cell).toBeVisible({ timeout: 20_000 })
  await cell.click()
  await expect(page.locator('.ied-ground')).toBeVisible({ timeout: 20_000 })
  // The code sits in a closed disclosure; open it so its Copy can be reached.
  await page.locator('#ied-sec-code .ied-disc').click()
  await expect(page.locator('.ied-cell-s[data-s="16"]')).toBeVisible({ timeout: 20_000 })
  return { ctx, page }
}

/** Copy SVG, then Upgrade to Pro: the one node, found by class because its name changes. */
const primary = (page) => page.locator('.ied-pri.ied-pr')
/** The ones that dim (aria-disabled) while a Pro setting is previewed. */
const dimmable = (page) => ({
  'the code Copy': page.locator('#ied-code .ied-tn'),
  'Download SVG': page.getByRole('button', { name: 'Download SVG', exact: true }),
  'Download formats': page.getByRole('button', { name: 'Download formats', exact: true }),
  'Save to project': page.getByRole('button', { name: 'Save to project', exact: true }),
})
const reason = (page) => page.locator('#ied-preview-line')
const customRadio = (page) => page.getByRole('radiogroup', { name: 'Export size' }).getByRole('radio', { name: /^Custom(,|$)/ })
const sizeInput = (page) => page.getByRole('textbox', { name: 'Custom size' })

for (const [who, plan] of [['a signed-in free viewer', 'free'], ['a signed-out viewer', null]]) {
  test.describe(who, () => {
    test('sees Custom marked Pro, and pressing it opens the custom-size popup', async ({ browser }) => {
      const { ctx, page } = await openAs(browser, plan)
      await expect(page.getByText('Custom size is Pro', { exact: true }), 'the text hint is gone').toHaveCount(0)
      await expect(customRadio(page), 'the Custom cell says Pro to a screen reader').toHaveAccessibleName('Custom, Pro')
      // The chip's Pro mark is a lock; its name carries the word for a screen reader (checked above).
      await expect(customRadio(page).locator('svg'), 'the Custom chip has a lock').toBeVisible()
      await expect(page.locator('.ied-sizes-rail .ied-sz-n svg:not(.ied-sz-tick)'), 'only the Custom cell is marked').toHaveCount(1)
      await customRadio(page).click()
      const dialog = page.getByRole('dialog', { name: 'Custom export sizes are Pro', exact: true })
      await expect(dialog).toBeVisible()
      await expect(dialog.getByRole('link', { name: 'See all plans' }).first()).toHaveAttribute('href', '/plans')
      await ctx.close()
    })

    test('pressing Custom changes nothing: no field, still 24, Copy SVG and the rest stay live, no reason line', async ({ browser }) => {
      const { ctx, page } = await openAs(browser, plan)
      await customRadio(page).click()
      await expect(page.getByRole('dialog', { name: 'Custom export sizes are Pro', exact: true })).toBeVisible()
      await expect(sizeInput(page), 'a custom field opened').toHaveCount(0)
      await expect(page.getByRole('radiogroup', { name: 'Export size' }).getByRole('radio', { name: '24 pixels' })).toHaveAttribute('aria-checked', 'true')
      await expect(primary(page), 'the primary button is still Copy SVG').toHaveAccessibleName('Copy SVG')
      for (const [label, button] of Object.entries(dimmable(page))) {
        await expect(button, `${label} is live`).toBeEnabled()
        await expect(button, `${label} is not aria-disabled`).not.toHaveAttribute('aria-disabled', 'true')
      }
      await expect(reason(page), 'no preview reason: nothing is previewed any more').toHaveCount(0)
      await ctx.close()
    })

    test('after the popup closes, a preset still works and Copy SVG writes that file', async ({ browser }) => {
      const { ctx, page } = await openAs(browser, plan)
      await customRadio(page).click()
      await expect(page.getByRole('dialog', { name: 'Custom export sizes are Pro', exact: true })).toBeVisible()
      await page.keyboard.press('Escape')
      await expect(page.getByRole('dialog', { name: 'Custom export sizes are Pro', exact: true })).toHaveCount(0)
      await page.getByRole('radiogroup', { name: 'Export size' }).getByRole('radio', { name: '32 pixels' }).click()
      await primary(page).click()
      await expect.poll(() => page.evaluate(() => window.__clipboardWrites.length), { timeout: 10_000 }).toBeGreaterThan(0)
      const written = await page.evaluate(() => window.__clipboardWrites.at(-1))
      expect(written).toMatch(/<svg[^>]* width="32" height="32"/)
      await ctx.close()
    })
  })
}

test('a Pro viewer is never blocked at a custom size, and sees no hint or reason', async ({ browser }) => {
  const { ctx, page } = await openAs(browser, 'pro')
  await expect(customRadio(page), 'the cell is there to be tagged').toHaveAccessibleName('Custom')
  await expect(page.locator('.ied-sizes-rail .ied-sz-n svg:not(.ied-sz-tick)'), 'a Pro viewer sees no Pro mark').toHaveCount(0)
  await expect(page.getByText('Custom size is Pro', { exact: true })).toHaveCount(0)
  await customRadio(page).click()
  await sizeInput(page).fill('40')
  await sizeInput(page).press('Enter')
  await expect(primary(page)).toHaveAccessibleName('Copy SVG')
  for (const [label, button] of Object.entries(dimmable(page))) await expect(button, `${label} is dimmed for Pro`).toBeEnabled()
  await expect(reason(page), 'a Pro viewer is told nothing').toHaveCount(0)
  await ctx.close()
})
