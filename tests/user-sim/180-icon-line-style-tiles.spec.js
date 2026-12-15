// THE LINE STYLE IS THREE TILES, AND A PRO ONE OPENS THE PRO POPUP FOR A FREE VIEWER.
//
// Round, Sharp and Crisp are a radiogroup of tiles, each drawing the icon being edited in its own
// ends and corners. Arrow keys steer through them. "Set ends and corners separately" opens two rows
// of words; a mix no tile draws leaves every tile unselected and keeps the rows open. For a free or
// signed-out viewer, pressing Sharp, Crisp or a Pro pair changes nothing and opens the shared Pro
// popup with that feature's heading (the popup is covered in 464-icon-pro-control-cta.spec.js);
// Copy SVG and the rest stay live. Pro viewers see no hint and export the style.
//
// HOW TO SEE EACH FAIL (src/utils/iconLineStyle.js, src/pages/IconLibrary.jsx):
//   pickLineStyle drops its `!isPro && s.pro` guard -> "pressing Sharp opens the Sharp popup"
//   drop `onKeyDown={steerRadios}` from the tiles  -> "arrow keys steer through the tiles"
//   LINE_STYLES crisp gets join 'miter'            -> "each tile draws its own style"
//   the `lineStyle` guard on the row's `.t` text is dropped -> "a mix no tile draws names itself on the row"
//   the Pro hint shows for Pro viewers             -> "a Pro viewer sees no hint"
import { test, expect } from './base.js'
import { go, signIn, watch } from './helpers.js'

const PERSONA = 'someone choosing a line style for an icon'

/** Open the customiser as a signed-in free viewer, a signed-out one, or Pro. */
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
  await expect(page.locator('.ied-tile svg').first()).toBeVisible({ timeout: 20_000 })
  return { ctx, page }
}

const group = (page) => page.getByRole('radiogroup', { name: 'Line style' })
const tile = (page, name) => group(page).getByRole('radio', { name: new RegExp(`^${name}`) })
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
const stageCap = (page) => page.locator('.ied-ground').evaluate((el) => el.style.getPropertyValue('--ig-cap'))
const toggle = (page) => page.getByRole('button', { name: /^Ends and corners/ })
const pairCell = (page, name) => page.getByRole('radiogroup', { name: 'Ends across, corners down' }).getByRole('radio', { name })

test('three tiles, Round selected, and each draws its own ends and corners at 20px', async ({ browser }) => {
  const { ctx, page } = await openAs(browser, null)
  await expect(group(page).getByRole('radio')).toHaveCount(3)
  await expect(tile(page, 'Round')).toHaveAttribute('aria-checked', 'true')
  await expect(tile(page, 'Sharp')).toHaveAttribute('aria-checked', 'false')
  await expect(tile(page, 'Crisp')).toHaveAttribute('aria-checked', 'false')
  for (const name of ['Round', 'Sharp', 'Crisp']) await expect(tile(page, name), 'every style tile carries its name as text').toContainText(name)

  const drawn = async (id) => page.locator(`.ied-tile[data-style="${id}"] svg`).first().evaluate((svg) => {
    const box = svg.getBoundingClientRect()
    // Ends and corners are written on the stroked shapes, so read what the first one draws.
    const shape = svg.querySelector('path, line, polyline, polygon, circle, ellipse, rect')
    const cs = getComputedStyle(shape)
    return { cap: cs.strokeLinecap, join: cs.strokeLinejoin, w: Math.round(box.width), h: Math.round(box.height) }
  })
  expect(await drawn('round')).toEqual({ cap: 'round', join: 'round', w: 20, h: 20 })
  expect(await drawn('sharp')).toEqual({ cap: 'square', join: 'miter', w: 20, h: 20 })
  expect(await drawn('crisp')).toEqual({ cap: 'butt', join: 'bevel', w: 20, h: 20 })
  for (const name of ['Round', 'Sharp', 'Crisp']) {
    await expect(tile(page, name), `${name} tile width`).toHaveCSS('width', /^135\.3\d*px$/)
    await expect(tile(page, name), `${name} tile height`).toHaveCSS('height', '46px')
  }
  await ctx.close()
})

for (const [who, plan] of [['a signed-in free viewer', 'free'], ['a signed-out viewer', null]]) {
  test.describe(who, () => {
    test('is told which styles are Pro: a lock and "Pro" on Sharp and Crisp, nothing on Round', async ({ browser }) => {
      const { ctx, page } = await openAs(browser, plan)
      await expect(page.getByText('Sharp and Crisp are Pro', { exact: true }), 'the text hint is gone').toHaveCount(0)
      await expect(page.locator('.ied-tile .ied-tag'), 'two tiles carry the mark').toHaveCount(2)
      for (const name of ['Sharp', 'Crisp']) {
        const mark = tile(page, name).locator('.ied-tag')
        await expect(mark, `${name} says Pro`).toHaveText('Pro')
        await expect(mark.locator('svg'), `${name} has a lock`).toBeVisible()
      }
      await expect(tile(page, 'Round').locator('.ied-tag'), 'Round is free').toHaveCount(0)
      await expect(tile(page, 'Sharp')).toHaveAccessibleName('Sharp, Pro')
      await expect(tile(page, 'Round')).toHaveAccessibleName('Round')
      await ctx.close()
    })

    test('pressing Sharp opens the Sharp popup and changes nothing: Round stays, Copy SVG and the rest stay live', async ({ browser }) => {
      const { ctx, page } = await openAs(browser, plan)
      await expect(primary(page)).toHaveAccessibleName('Copy SVG', { timeout: 20_000 })
      await expect(reason(page), 'no reason line: nothing is previewed any more').toHaveCount(0)

      await tile(page, 'Sharp').click()
      await expect(page.getByRole('dialog', { name: 'The Sharp line style is Pro', exact: true })).toBeVisible()
      await expect(tile(page, 'Round')).toHaveAttribute('aria-checked', 'true')
      await expect(tile(page, 'Sharp')).toHaveAttribute('aria-checked', 'false')
      expect(await stageCap(page), 'the stage did not change').toBe('round')
      await expect(primary(page)).toHaveAccessibleName('Copy SVG')
      for (const [label, button] of Object.entries(dimmable(page))) {
        await expect(button, `${label} stays live`).toBeEnabled()
        await expect(button, `${label} is not aria-disabled`).not.toHaveAttribute('aria-disabled', 'true')
      }
      await ctx.close()
    })

    test('after Crisp is refused, Copy SVG still writes the round file', async ({ browser }) => {
      const { ctx, page } = await openAs(browser, plan)
      await tile(page, 'Crisp').click()
      await expect(page.getByRole('dialog', { name: 'The Crisp line style is Pro', exact: true })).toBeVisible()
      await page.keyboard.press('Escape')
      await expect(page.getByRole('dialog', { name: 'The Crisp line style is Pro', exact: true })).toHaveCount(0)
      await primary(page).click()
      await expect.poll(() => page.evaluate(() => window.__clipboardWrites.length), { timeout: 10_000 }).toBeGreaterThan(0)
      const written = await page.evaluate(() => window.__clipboardWrites.at(-1))
      expect(written).toMatch(/stroke-linecap="round"/)
      expect(written).not.toMatch(/stroke-linecap="(square|butt)"/)
      await ctx.close()
    })

    test('a Pro ends-and-corners pair opens the custom ends popup, and the rows stay as they were', async ({ browser }) => {
      const { ctx, page } = await openAs(browser, plan)
      await toggle(page).click()
      await expect(toggle(page)).toHaveAttribute('aria-expanded', 'true')
      await pairCell(page, 'Square ends, round corners, Pro').click()
      await expect(page.getByRole('dialog', { name: 'Custom ends and corners are Pro', exact: true })).toBeVisible()
      await expect(pairCell(page, 'Round ends, round corners')).toHaveAttribute('aria-checked', 'true')
      await expect(tile(page, 'Round'), 'the pair did not change').toHaveAttribute('aria-checked', 'true')
      await expect(primary(page)).toHaveAccessibleName('Copy SVG')
      await ctx.close()
    })
  })
}

test('for Pro, a mix no tile draws leaves every tile unselected, keeps the rows open, and completing the pair lands on a tile', async ({ browser }) => {
  const { ctx, page } = await openAs(browser, 'pro')
  await expect(toggle(page)).toHaveAttribute('aria-expanded', 'false')
  await expect(page.locator('#ied-line-split')).toBeHidden()
  await toggle(page).click()
  await expect(toggle(page)).toHaveAttribute('aria-expanded', 'true')

  await pairCell(page, 'Square ends, round corners').click()
  for (const name of ['Round', 'Sharp', 'Crisp']) await expect(tile(page, name), `${name} is selected at a mix`).toHaveAttribute('aria-checked', 'false')
  await expect(page.getByRole('dialog', { name: /is Pro$|are Pro$/ })).toHaveCount(0)
  await expect(toggle(page), 'the row does not name the mix').toContainText('Square, round')

  await pairCell(page, 'Square ends, mitre corners').click()
  await expect(tile(page, 'Sharp')).toHaveAttribute('aria-checked', 'true')
  await expect(toggle(page)).toHaveAttribute('aria-expanded', 'true')
  await page.keyboard.press('Escape')
  await expect(toggle(page), 'Escape did not close the grid').toHaveAttribute('aria-expanded', 'false')
  await expect(toggle(page), 'focus did not return to the row').toBeFocused()
  await expect(page.locator('.ied'), 'Escape closed the whole dialog').toBeVisible()
  await ctx.close()
})

test('for Pro, arrow keys steer through the tiles, and focus stays in the group', async ({ browser }) => {
  const { ctx, page } = await openAs(browser, 'pro')
  await tile(page, 'Round').focus()
  await page.keyboard.press('ArrowRight')
  await expect(tile(page, 'Sharp')).toBeFocused()
  await expect(tile(page, 'Sharp')).toHaveAttribute('aria-checked', 'true')
  await page.keyboard.press('ArrowRight')
  await expect(tile(page, 'Crisp')).toBeFocused()
  await expect(tile(page, 'Crisp')).toHaveAttribute('aria-checked', 'true')
  await page.keyboard.press('ArrowLeft')
  await page.keyboard.press('ArrowLeft')
  await expect(tile(page, 'Round')).toBeFocused()
  await expect(tile(page, 'Round')).toHaveAttribute('aria-checked', 'true')
  expect(await stageCap(page)).toBe('round')
  await ctx.close()
})

test('for Pro, End and Home jump to the last and first tile', async ({ browser }) => {
  const { ctx, page } = await openAs(browser, 'pro')
  await tile(page, 'Round').focus()
  await page.keyboard.press('End')
  await expect(tile(page, 'Crisp')).toBeFocused()
  await expect(tile(page, 'Crisp')).toHaveAttribute('aria-checked', 'true')
  await page.keyboard.press('Home')
  await expect(tile(page, 'Round')).toBeFocused()
  await expect(tile(page, 'Round')).toHaveAttribute('aria-checked', 'true')
  await ctx.close()
})

test('a Pro viewer sees no hint, no reason, and exports the style', async ({ browser }) => {
  const { ctx, page } = await openAs(browser, 'pro')
  await expect(page.getByText('Sharp and Crisp are Pro', { exact: true }), 'a Pro viewer sees no hint').toHaveCount(0)
  await expect(page.locator('.ied-tile'), 'the tiles are there to be tagged').toHaveCount(3)
  await expect(page.locator('.ied-tile .ied-tag'), 'a Pro viewer sees no Pro tag on a tile').toHaveCount(0)
  await expect(tile(page, 'Sharp')).toHaveAccessibleName('Sharp')
  await tile(page, 'Sharp').click()
  await expect(reason(page), 'a Pro viewer is told nothing').toHaveCount(0)
  await expect(primary(page)).toHaveAccessibleName('Copy SVG')
  for (const [label, button] of Object.entries(dimmable(page))) await expect(button, `${label} is dimmed for Pro`).toBeEnabled()
  await primary(page).click()
  await expect.poll(() => page.evaluate(() => window.__clipboardWrites.length), { timeout: 10_000 }).toBeGreaterThan(0)
  const written = await page.evaluate(() => window.__clipboardWrites.at(-1))
  expect(written).toMatch(/stroke-linecap="square"/)
  expect(written).toMatch(/stroke-linejoin="miter"/)
  await ctx.close()
})
