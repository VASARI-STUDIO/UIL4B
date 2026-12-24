// Adversarial acceptance coverage for the Gradient and Semantic Colour tools.
// These flows deliberately use invalid values, repeated actions, keyboard-only
// adjustments, and narrow screens so the workbenches fail safely under pressure.
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'
import { openPresets, openSemanticPairs } from './tool-views.js'
import { normalizeClipboardText } from '../../src/hooks/useClipboard.js'

test.describe('Gradient Generator workbench resilience', () => {
  test('a developer can refine stops without invalid input corrupting the gradient', async ({ page }) => {
    watch(page, 'front-end developer')
    await go(page, '/create/gradient')

    // The tool opens on its toolbar label, and its controls are one
    // named side panel (the drawn STOPS / STOP N card). The shape controls sit
    // in the bar above it, and the Random filters open from "Random settings".
    await expect(page.getByRole('heading', { level: 1, name: 'Gradient' })).toBeVisible()
    const panel = page.getByRole('complementary', { name: 'Gradient controls' })
    await expect(panel).toBeVisible()
    // The selected stop's section is named for it ("Stop 1").
    for (const name of ['Stops', 'Stop 1']) {
      await expect(panel.getByRole('group', { name, exact: true })).toBeVisible()
    }
    await expect(page.getByRole('group', { name: 'Shape', exact: true })).toBeVisible()
    await page.getByRole('button', { name: 'Random settings' }).click()
    const tray = page.getByRole('region', { name: 'Random settings' })
    await expect(tray.getByRole('group', { name: 'Random', exact: true })).toBeVisible()
    await tray.getByRole('button', { name: 'Done' }).click()
    await expect(tray).toHaveCount(0)

    // The first-visit gradient is the first curated preset, House Signal.
    const FIRST_STOP = '#0F0F10'
    const firstHex = page.getByRole('textbox', { name: 'Stop 1 hex' })
    await expect(firstHex).toHaveValue(FIRST_STOP)
    await firstHex.fill('#NOTHEX')
    await expect(firstHex).toHaveAttribute('aria-invalid', 'true')
    await expect(page.getByText('Use a hex like #2F6BFF')).toBeVisible()
    await firstHex.press('Enter')
    await expect(firstHex).toHaveValue(FIRST_STOP)

    const position = page.getByRole('slider', { name: 'Stop position' })
    await expect(position).toHaveValue('0')

    const handle = page.getByRole('button', { name: /Gradient stop 1 at 0%/ })
    await handle.focus()
    await page.keyboard.press('Shift+ArrowRight')
    await expect(position).toHaveValue('10')

    await page.screenshot({
      path: test.info().outputPath('gradient-workbench-desktop.png'),
      fullPage: true,
    })
  })

  test('locked stops survive repeated randomise actions and stop count is bounded', async ({ page }) => {
    watch(page, 'product designer')
    await go(page, '/create/gradient')

    await page.getByRole('textbox', { name: 'Stop 1 hex' }).fill('#123456')
    const firstLock = page.getByRole('group', { name: 'Stop list' }).getByRole('button', { name: /Keep stop 1's colour/ })
    await firstLock.click()
    await expect(page.getByRole('group', { name: 'Stop list' }).getByRole('button', { name: /Stop 1's colour is kept/ })).toHaveAttribute('aria-pressed', 'true')

    const random = page.getByRole('button', { name: /^Random$/ })
    await random.click()
    await random.click()
    await random.click()
    // The hex field follows the SELECTED stop; stop 1 is re-selected first.
    await page.getByRole('button', { name: /^Select stop 1,/ }).click()
    await expect(page.getByRole('textbox', { name: 'Stop 1 hex' })).toHaveValue('#123456')

    const add = page.getByRole('button', { name: 'Add a stop' })
    while (await page.locator('.grd-stop').count() < 12) await add.click()
    await expect(page.locator('.grd-stop')).toHaveCount(12)
    // At the ceiling the button stays drawn, so the panel does not change
    // height; it is aria-disabled and its title says why. (Its accessible name
    // stays "Add a stop": the aria-label wins over the title.)
    await expect(add).toHaveCount(1)
    await expect(add).toHaveAttribute('aria-disabled', 'true')
    await expect(add).toHaveAttribute('data-tip', '12 stops is the most')
    await expect(add).toBeDisabled()
    // Pressing it still does not add a 13th stop. force: Playwright treats an
    // aria-disabled button as not actionable, and a real press is the point.
    await add.click({ force: true })
    await expect(page.locator('.grd-stop')).toHaveCount(12)
  })

  test('clipboard denial is recoverable and the mobile canvas stays contained', async ({ page }) => {
    watch(page, 'mobile developer')
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        value: { writeText: () => Promise.reject(new Error('denied')) },
      })
    })
    await page.setViewportSize({ width: 390, height: 844 })
    await go(page, '/create/gradient')

    // On a phone the toolbar's Copy CSS and the dock's both exist; the dock is the one a thumb reaches.
    await page.locator('[data-tl-dock]').getByRole('button', { name: 'Copy CSS', exact: true }).click()
    await expect(page.getByText(/Failed to copy|Copy failed/)).toBeVisible()
    await expect(page.locator('[data-tl-dock]').getByRole('button', { name: 'Copy CSS', exact: true })).toBeVisible()
    const hasOverflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)
    expect(hasOverflow, 'Gradient Generator should not create page-level horizontal overflow').toBe(false)
  })

  test('clipboard handling rejects invalid payloads and survives a missing browser API', async ({ page }) => {
    watch(page, 'developer on a restricted browser')
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        value: undefined,
      })
    })
    await go(page, '/create/gradient')

    const normalized = [
      normalizeClipboardText('  #ABCDEF  '),
      normalizeClipboardText(42),
      normalizeClipboardText({ unsafe: true }),
      normalizeClipboardText(null),
    ]
    expect(normalized).toEqual(['#ABCDEF', '42', '', ''])

    await page.getByRole('button', { name: 'Copy CSS', exact: true }).click()
    await expect(page.getByText('Clipboard is not available in this browser')).toBeVisible()
  })

  // The page used to carry numbered steps ("01 · Canvas", "02 · Inspector") and
  // a numbered sources block. The design's drawn screen has no
  // step numbers at all: a canvas, one side card, and an unnumbered "Start from
  // a preset" strip. This asserts that shape — the strip is present, named by
  // its own heading, never empty, links to the library, and nothing on the page
  // is numbered again.
  test('the preset strip is one named, unnumbered section that is never empty', async ({ page }) => {
    watch(page, 'a designer arriving with no saved palette')
    await go(page, '/create/gradient')

    await expect(page.getByRole('heading', { level: 1, name: 'Gradient' })).toBeVisible()
    await openPresets(page)
    const start = page.getByRole('region', { name: 'Start from a preset' })
    await expect(start).toBeVisible()
    await expect(start.locator('.grd-preset').first()).toBeVisible()
    // Twelve curated presets (the unit test holds the set at exactly 12); no saved palette here.
    await expect(start.locator('.grd-preset')).toHaveCount(12)
    // The way into the library is the Explore panel below, not a second link up here.
    await expect(start.getByRole('link', { name: /Gradient Library/ })).toHaveCount(0)

    const numbered = await page.locator('.grd').first().evaluate((root) =>
      [...root.querySelectorAll('*')].filter((el) => el.children.length === 0 && /^0\d\s*·/.test(el.textContent.trim())).length)
    expect(numbered, 'no step numbers on the drawn screen').toBe(0)
  })
})

// The page has no code panel and no bundle cards any more (SPEC section 2, "removed / replaced"):
// the CSS is read from Copy CSS (SPEC 3.1 item 1), the sets sit in the "Start from" menu (3.1
// item 3) and a role's outside systems are under its More > Source menu.
const copiedCss = async (page) => {
  await page.getByRole('button', { name: 'Copy CSS' }).click()
  return page.evaluate(() => navigator.clipboard.readText())
}
const startFrom = (page) => page.getByRole('button', { name: /^Start from:/ })
const roleBlock = (page, role) => page.getByRole('complementary', { name: 'Role colours' }).locator(`[data-role="${role}"]`)

test.describe('Semantic Colour system workflow', () => {
  test('a designer can choose a bundle, a base step and a custom hue', async ({ page }) => {
    watch(page, 'product designer')
    await page.context().grantPermissions(['clipboard-read', 'clipboard-write']).catch(() => {})
    await go(page, '/create/semantic-color')

    await expect(page.getByRole('heading', { level: 1, name: 'Semantic Colour' })).toBeVisible()
    const start = startFrom(page)
    await expect(start).toContainText('Balanced')
    const sets = page.getByRole('dialog', { name: 'Start from' })
    await start.click()
    await expect(sets.getByRole('button', { name: 'Balanced' })).toHaveAttribute('aria-pressed', 'true')
    await sets.getByRole('button', { name: 'Vivid' }).click()
    // Choosing closes the menu, returns focus to its button and the button names the set.
    await expect(sets).toHaveCount(0)
    await expect(start).toBeFocused()
    await expect(start).toContainText('Vivid')
    // Keyboard: Enter opens it, the pressed set is Vivid, Escape closes it and refocuses the button.
    await start.press('Enter')
    await expect(sets.getByRole('button', { name: 'Vivid' })).toHaveAttribute('aria-pressed', 'true')
    await expect(sets.getByRole('button', { name: 'Balanced' })).toHaveAttribute('aria-pressed', 'false')
    await page.keyboard.press('Escape')
    await expect(sets).toHaveCount(0)
    await expect(start).toBeFocused()

    const css = await copiedCss(page)
    expect(css).toContain('--color-success:')
    expect(css).toContain('--color-success-50:')
    expect(css).toContain('--color-info-900:')

    // The base step moves the aliases and the rail's read-out, not the ramps.
    const alias = (text) => text.match(/--color-success: (#[0-9a-f]{6})/i)[1]
    const at500 = alias(css)
    const step600 = page.getByRole('group', { name: 'Base step' }).getByRole('button', { name: '600' })
    await step600.click()
    await expect(step600).toHaveAttribute('aria-pressed', 'true')
    expect(alias(await copiedCss(page))).not.toBe(at500)
    await expect(page.getByRole('button', { name: 'Base step 600. Change it' })).toBeVisible()

    // Custom: the last entry of the role's More > Source menu. It keeps the role's hue arc and
    // brings a hex field that rotates a pasted colour into it.
    const success = roleBlock(page, 'success')
    await success.getByRole('button', { name: 'More options for Success' }).click()
    const more = page.getByRole('dialog', { name: 'More for Success' })
    await expect(more.getByRole('group', { name: 'Source' }).getByRole('button', { name: 'Custom' })).toHaveAttribute('aria-pressed', 'false')
    await expect(success.getByText(/^Custom: the hue of your colour/)).toHaveCount(0)
    await more.getByRole('group', { name: 'Source' }).getByRole('button', { name: 'Custom' }).click()
    await expect(success.getByText(/^Custom: the hue of your colour/)).toBeVisible()
    await success.getByRole('button', { name: 'More options for Success' }).click()
    await expect(more.getByRole('button', { name: 'Custom' })).toHaveAttribute('aria-pressed', 'true')
    await page.keyboard.press('Escape')

    const successHex = success.getByRole('textbox', { name: 'Success hex' })
    // A bad hex is explained under the field, in the row, and linked to it.
    const hexErr = success.locator('#stc-hexmsg-success')
    await expect(hexErr).toHaveText('')
    await successHex.fill('bad!')
    await expect(hexErr).toHaveText(/^Try #2563EB, rgb\(\) or a name\. Still using #[0-9A-F]{6}\.$/)
    await expect(successHex).toHaveAttribute('aria-invalid', 'true')
    await expect(successHex).toHaveAttribute('aria-describedby', 'stc-hexmsg-success')
    // The explanation goes away once the text is a hex.
    await successHex.fill('#16A34A')
    await expect(hexErr).toHaveText('')
    await expect(successHex).not.toHaveAttribute('aria-invalid', 'true')
    await successHex.blur()
    await expect(successHex).toHaveValue(/^#[0-9A-F]{6}$/)
    await expect(success.getByRole('group', { name: 'Success hue' }).locator('[aria-pressed="true"]')).toHaveCount(0)

    await page.screenshot({ path: test.info().outputPath('semantic-colours-desktop.png'), fullPage: true })
  })

  // Pending is not a state: blue Information covers it, and purple is an
  // alternative Information hue. The set is four roles;
  // pending is absent from every output, and Information's purple alternative
  // reaches every output when chosen.
  //
  // MUTATION: add `pending` back to ROLE_IDS in config.js — the first
  // absence goes red; make resolveStateShades ignore infoHue — the purple
  // assertion goes red.
  test('pending is gone from every output, and purple Information reaches them all', async ({ page }) => {
    watch(page, 'a designer choosing a purple information colour')
    await page.context().grantPermissions(['clipboard-read', 'clipboard-write']).catch(() => {})
    await go(page, '/create/semantic-color')

    // Four role blocks in the rail, in order, and the stage shows the page's scene.
    const blocks = page.getByRole('complementary', { name: 'Role colours' }).locator('[data-role]')
    await expect(blocks).toHaveCount(4)
    await expect(blocks.locator('.stc-rb-name')).toHaveText(['Success', 'Warning', 'Error', 'Information'])
    await expect(page.getByRole('img', { name: 'App screen scene in light mode' })).toBeVisible()
    const body = await page.evaluate(() => document.querySelector('main').innerText)
    expect(body, 'pending is still on the page').not.toMatch(/pending/i)

    const blue = await copiedCss(page)
    expect(blue).not.toMatch(/pending/i)
    expect(blue).toContain('--color-info-500: #3b82f6')

    // Purple (the Purple chip, INFO_PURPLE[1]), and the cached shades other exports read.
    const info = roleBlock(page, 'info').getByRole('group', { name: 'Information hue' })
    await info.getByRole('button', { name: 'Purple' }).click()
    await expect(info.getByRole('button', { name: 'Purple' })).toHaveAttribute('aria-pressed', 'true')
    await expect(info.getByRole('button', { name: 'Blue' })).toHaveAttribute('aria-pressed', 'false')
    const purple = await copiedCss(page)
    expect(purple).toContain('--color-info-500: #a855f7')
    expect(purple).not.toContain('#3b82f6')
    const cached = await page.evaluate(() => JSON.parse(localStorage.getItem('vs-state-shades') || '{}'))
    expect(Object.keys(cached).sort()).toEqual(['error', 'info', 'success', 'warning'])
    expect(cached.info[5]).toBe('#a855f7')
  })

  test('a saved set with the retired pending role loads without it', async ({ page }) => {
    watch(page, 'a returning designer with an old project')
    await page.addInitScript(() => {
      try {
        localStorage.setItem('vs-current-design', JSON.stringify({ states: { success: 2, warning: 1, error: 2, info: 1, pending: 3 } }))
      } catch { /* private mode */ }
    })
    await go(page, '/create/semantic-color')
    // The four saved roles are kept: that is the Cool bundle.
    await expect(startFrom(page)).toContainText('Cool')
    await expect(page.getByRole('complementary', { name: 'Role colours' }).locator('[data-role]')).toHaveCount(4)
    // Opening the page writes nothing back (a stale copy must never overwrite the project, SPEC 7 bug 1),
    // so the first edit is what drops pending from the saved design.
    await roleBlock(page, 'success').getByRole('group', { name: 'Success hue' }).getByRole('button', { name: 'Green' }).click()
    await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('vs-current-design') || '{}').states || {}))
      .not.toHaveProperty('pending')
  })

  // Each role's hues are chips in a named group and its outside systems are in More > Source;
  // exactly one entry across the two says it is on.
  test('each role says which preset is on, and it follows a change', async ({ page }) => {
    watch(page, 'a designer on a screen reader choosing a success green')
    await go(page, '/create/semantic-color')
    const success = roleBlock(page, 'success')
    const hues = success.getByRole('group', { name: 'Success hue' })
    await expect(hues.getByRole('button')).toHaveText(['Green', 'Teal', 'Emerald'])
    await expect(hues.getByRole('button', { name: 'Green' })).toHaveAttribute('aria-pressed', 'true')
    await expect(hues.locator('[aria-pressed="true"]')).toHaveCount(1)
    await hues.getByRole('button', { name: 'Teal' }).click()
    await expect(hues.getByRole('button', { name: 'Teal' })).toHaveAttribute('aria-pressed', 'true')
    await expect(hues.getByRole('button', { name: 'Green' })).toHaveAttribute('aria-pressed', 'false')
    await expect(hues.locator('[aria-pressed="true"]')).toHaveCount(1)
    // The set no longer matches, so "Start from" says Custom.
    await expect(startFrom(page)).toContainText('Custom')

    // An outside system takes the selection from the chips, and the menu says which is on.
    await success.getByRole('button', { name: 'More options for Success' }).click()
    const source = page.getByRole('dialog', { name: 'More for Success' }).getByRole('group', { name: 'Source' })
    await expect(source.getByRole('button')).toHaveText(['Apple', 'Material', 'Tailwind', 'Custom'])
    await expect(source.locator('[aria-pressed="true"]')).toHaveCount(0)
    await source.getByRole('button', { name: 'Apple' }).click()
    await expect(hues.locator('[aria-pressed="true"]')).toHaveCount(0)
    await success.getByRole('button', { name: 'More options for Success' }).click()
    await expect(source.getByRole('button', { name: 'Apple' })).toHaveAttribute('aria-pressed', 'true')
    await expect(source.locator('[aria-pressed="true"]')).toHaveCount(1)
  })

  test('the semantic editor and its contrast table remain contained on a narrow screen', async ({ page }) => {
    watch(page, 'mobile product designer')
    await page.setViewportSize({ width: 390, height: 844 })
    await go(page, '/create/semantic-color')

    await expect(startFrom(page)).toBeVisible()
    await openSemanticPairs(page)
    await expect(page.getByRole('region', { name: 'Contrast pairs' })).toBeVisible()
    const hasOverflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)
    expect(hasOverflow, 'Semantic Colours should not create page-level horizontal overflow').toBe(false)
    await page.screenshot({ path: test.info().outputPath('semantic-colours-mobile.png'), fullPage: true })
  })
})

// The design's GEOMETRY "Interpolation" control (D:692-699), labelled Perceived (OKLCH) | Standard (sRGB),
// implemented for real: the choice reaches the copied CSS, the painted canvas
// and the SVG export (SVG cannot say `in oklch`, so it is sampled instead).
//
// MUTATION: make gradientCssIn() in GradientGenerator.jsx return the plain
// sRGB string for 'oklch' — the first expectation goes red.
test.describe('Gradient interpolation space', () => {
  test('OKLCH writes `in oklch` everywhere it can, and sRGB writes nothing', async ({ page }) => {
    watch(page, 'front-end developer choosing an interpolation space')
    await go(page, '/create/gradient')
    const code = page.locator('.grd-code-text code')
    const oklch = page.getByRole('button', { name: 'Perceived (OKLCH)', exact: true })
    const srgb = page.getByRole('button', { name: 'Standard (sRGB)', exact: true })

    await oklch.click()
    await expect(oklch).toHaveAttribute('aria-pressed', 'true')
    await expect(code).toContainText('in oklch')
    const painted = await page.locator('.grd-canvas').evaluate((el) => getComputedStyle(el).backgroundImage)
    expect(painted, 'the canvas paints the OKLCH gradient').toContain('oklch')

    // SVG: sampled into sRGB stops, so there are more stops than the gradient has.
    await page.getByRole('button', { name: 'Linear', exact: true }).click()
    await page.getByRole('tab', { name: 'SVG' }).click()
    const svg = await code.textContent()
    expect((svg.match(/<stop /g) || []).length, 'the OKLCH path was sampled into sRGB stops').toBeGreaterThan(3)

    await page.getByRole('tab', { name: 'CSS' }).click()
    await srgb.click()
    await expect(srgb).toHaveAttribute('aria-pressed', 'true')
    await expect(code).not.toContainText('in oklch')
    await expect(code).toContainText('gradient(')
  })

  // The pills say Perceived / Standard and keep the real space name on demand:
  // in the button's accessible name, its hover text, and a visible line (for
  // touch and keyboard) that follows the chosen option.
  //
  // MUTATION: put 'OKLCH' / 'sRGB' back as the SPACES labels in
  // GradientGenerator.jsx (or drop `real` from the hint) — this goes red.
  test('the pills read Perceived and Standard, and the real space name is one step away', async ({ page }) => {
    watch(page, 'designer reading the interpolation control')
    await go(page, '/create/gradient')
    const group = page.getByRole('group', { name: 'Interpolation' })
    await expect(group.getByRole('button')).toHaveText(['Perceived', 'Standard'])
    await expect(group.getByRole('button', { name: 'Perceived (OKLCH)' })).toHaveAttribute('title', /OKLCH/)
    await expect(group.getByRole('button', { name: 'Standard (sRGB)' })).toHaveAttribute('title', /sRGB/)

    const hint = page.locator('#grd-interp-hint')
    await expect(group).toHaveAttribute('aria-describedby', 'grd-interp-hint')
    await group.getByRole('button', { name: 'Perceived (OKLCH)' }).click()
    await expect(hint).toBeVisible()
    await expect(hint).toContainText('OKLCH')
    await group.getByRole('button', { name: 'Standard (sRGB)' }).click()
    await expect(hint).toContainText('sRGB')
    await expect(hint).not.toContainText('OKLCH')
    // sRGB here is the gamma-encoded default, so it must not claim to be linear.
    await expect(group).not.toContainText(/linear/i)
  })
})
