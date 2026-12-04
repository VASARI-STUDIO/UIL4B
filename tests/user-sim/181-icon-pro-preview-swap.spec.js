// A FREE VIEWER NEVER PREVIEWS A PRO SETTING; A PRO VIEWER JUST GETS IT.
//
// The customiser used to let a Free or signed-out viewer preview Sharp, Crisp, a mixed pair or a custom
// size, with Copy SVG swapped for Upgrade to Pro. It no longer does: pressing a Pro control changes
// nothing and opens the shared Pro popup (covered in 464-icon-pro-control-cta.spec.js). This file keeps
// the other half of the rule: the primary button never turns into Upgrade to Pro, there is no preview
// line and no "Back to free settings", and Copy SVG keeps writing the free (round, 24) file. A Pro
// viewer takes Sharp at 40 with no popup and exports it.
//
// HOW TO SEE EACH FAIL (src/pages/IconLibrary.jsx):
//   pickLineStyle or pickCustom drops its `!isPro` guard -> the free test (the stage changes, the primary swaps)
//   the guard is inverted (Pro gets the popup)           -> "a Pro viewer never sees a preview"
import { test, expect } from './base.js'
import { go, signIn, watch } from './helpers.js'

const PERSONA = 'someone previewing a Pro icon setting'

/** Open the customiser on the first icon as a free viewer, a signed-out one (plan null), or Pro. */
async function openAs(browser, plan, viewport = { width: 1440, height: 900 }) {
  const ctx = await browser.newContext({ colorScheme: 'dark', viewport })
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write']).catch(() => {})
  const page = await ctx.newPage()
  watch(page, PERSONA)
  await page.addInitScript(() => {
    window.__clipboardWrites = []
    const orig = navigator.clipboard.writeText.bind(navigator.clipboard)
    navigator.clipboard.writeText = (text) => { window.__clipboardWrites.push(text); return orig(text) }
  })
  const downloads = { count: 0 }
  page.on('download', () => { downloads.count += 1 })
  if (plan) await signIn(page, { plan })
  await go(page, '/create/icons')
  const cell = page.locator('.ig .ic').first()
  await expect(cell).toBeVisible({ timeout: 20_000 })
  await cell.click()
  await expect(page.locator('.ied-ground')).toBeVisible({ timeout: 20_000 })
  // The code sits in a closed disclosure; open it so its Copy can be reached.
  await page.locator('#ied-sec-code .ied-disc').click()
  await expect(page.locator('.ied-tile svg').first()).toBeVisible({ timeout: 20_000 })
  await expect(page.locator('.ied-cell-s[data-s="16"]')).toBeVisible({ timeout: 20_000 })
  await expect(primary(page)).toBeEnabled({ timeout: 20_000 })
  return { ctx, page, downloads }
}

const primary = (page) => page.locator('.ied-pri.ied-pr')
const line = (page) => page.locator('#ied-preview-line')
const back = (page) => page.getByRole('button', { name: 'Back to free settings', exact: true })
const group = (page) => page.getByRole('radiogroup', { name: 'Line style' })
const tile = (page, name) => group(page).getByRole('radio', { name: new RegExp(`^${name}`) })
const sizeGroup = (page) => page.getByRole('radiogroup', { name: 'Export size' })
const customRadio = (page) => sizeGroup(page).getByRole('radio', { name: /^Custom(,|$)/ })
const sizeInput = (page) => page.getByRole('textbox', { name: 'Custom size' })
const dimmed = (page) => ({
  'the code Copy': page.locator('#ied-code .ied-tn'),
  'Download SVG': page.getByRole('button', { name: 'Download SVG', exact: true }),
  'Download formats': page.getByRole('button', { name: 'Download formats', exact: true }),
  'Save to project': page.getByRole('button', { name: 'Save to project', exact: true }),
})
const upgradeDialog = (page, title) => page.getByRole('dialog', { name: title, exact: true })
const stageCap = (page) => page.locator('.ied-ground').evaluate((el) => el.style.getPropertyValue('--ig-cap'))

async function commitSize(page, n) {
  await customRadio(page).click()
  await sizeInput(page).fill(String(n))
  await sizeInput(page).press('Enter')
}

const VIEWERS = [['a signed-in free viewer', 'free'], ['a signed-out viewer', null]]

for (const [who, plan] of VIEWERS) {
  test(`${who} pressing Sharp and a custom size never previews: no swap, no reason line, no way back, and Copy SVG writes the round 24 file`, async ({ browser }) => {
    const { ctx, page } = await openAs(browser, plan)
    await tile(page, 'Sharp').click()
    await expect(upgradeDialog(page, 'The Sharp line style is Pro')).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(upgradeDialog(page, 'The Sharp line style is Pro')).toHaveCount(0)
    await customRadio(page).click()
    await expect(upgradeDialog(page, 'Custom export sizes are Pro')).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(upgradeDialog(page, 'Custom export sizes are Pro')).toHaveCount(0)
    expect(await stageCap(page), 'the stage previewed Sharp').toBe('round')
    await expect(line(page), 'a preview line appeared').toHaveCount(0)
    await expect(back(page), 'there is something to go back from').toHaveCount(0)
    await expect(primary(page)).toHaveAccessibleName('Copy SVG')
    await expect(primary(page)).not.toHaveAttribute('aria-haspopup', /.*/)
    for (const [label, button] of Object.entries(dimmed(page))) await expect(button, `${label} is live`).toBeEnabled()
    await primary(page).click()
    await expect.poll(() => page.evaluate(() => window.__clipboardWrites.length), { timeout: 10_000 }).toBeGreaterThan(0)
    const written = await page.evaluate(() => window.__clipboardWrites.at(-1))
    expect(written).toMatch(/<svg[^>]* width="24" height="24"/)
    expect(written).toMatch(/stroke-linecap="round"/)
    await ctx.close()
  })
}

test('a Pro viewer never sees a preview: no line, Copy SVG stays, and Sharp at 40 exports', async ({ browser }) => {
  const { ctx, page } = await openAs(browser, 'pro')
  await tile(page, 'Sharp').click()
  await commitSize(page, 40)
  await expect(tile(page, 'Sharp')).toHaveAttribute('aria-checked', 'true')
  await expect(line(page), 'a Pro viewer got a preview line').toHaveCount(0)
  await expect(back(page)).toHaveCount(0)
  await expect(primary(page)).toHaveAccessibleName('Copy SVG')
  await expect(primary(page)).not.toHaveAttribute('aria-haspopup', /.*/)
  for (const [label, button] of Object.entries(dimmed(page))) {
    await expect(button, `${label} is dimmed for Pro`).toBeEnabled()
    await expect(button).not.toHaveAttribute('aria-describedby', /.*/)
  }
  await primary(page).click()
  await expect.poll(() => page.evaluate(() => window.__clipboardWrites.length), { timeout: 10_000 }).toBeGreaterThan(0)
  const written = await page.evaluate(() => window.__clipboardWrites.at(-1))
  expect(written).toMatch(/<svg[^>]* width="40" height="40"/)
  expect(written).toMatch(/stroke-linecap="square"/)
  expect(written).toMatch(/stroke-linejoin="miter"/)
  await expect(page.locator('[role="dialog"]:not(.ied)'), 'an upgrade popup opened for Pro').toHaveCount(0)
  await ctx.close()
})
