// Adversarial acceptance coverage for the Gradient and Semantic Colour tools.
// These flows deliberately use invalid values, repeated actions, keyboard-only
// adjustments, and narrow screens so the workbenches fail safely under pressure.
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'
import { openPresets } from './tool-views.js'
import * as sem from './semantic-page.js'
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

test.describe('Semantic Colour system workflow', () => {
  const start = (page) => page.getByRole('button', { name: /^Start from/ })
  const cssOf = async (page) => {
    await sem.button(page, 'Copy CSS').click()
    return normalizeClipboardText(await page.evaluate(() => navigator.clipboard.readText())).toLowerCase()
  }
  const roleList = async (page, role, list) => {
    await sem.menu(page, `More for ${role}`, list)
    const open = page.getByRole('menu').last()
    await expect(open.getByRole('menuitemradio').first()).toBeVisible()
    return open
  }
  const closeMenu = async (page) => {
    await page.keyboard.press('Escape')
    await expect(page.getByRole('menu')).toHaveCount(0)
  }

  test('a designer can choose a bundle, a base step and a custom hue', async ({ page }) => {
    watch(page, 'product designer')
    await page.context().grantPermissions(['clipboard-read', 'clipboard-write']).catch(() => {})
    await go(page, '/create/semantic-color')

    await expect(page.getByRole('heading', { level: 1, name: 'Semantic Colour' })).toBeAttached()
    await expect(start(page)).toContainText('Balanced')
    await start(page).click()
    await expect(page.getByRole('menuitemradio', { name: 'Balanced' })).toHaveAttribute('aria-checked', 'true')
    await page.getByRole('menuitemradio', { name: 'Vivid' }).click()
    // Choosing closes the menu, returns focus to its button and the button names the set.
    await expect(page.getByRole('menu')).toHaveCount(0)
    await expect(start(page)).toBeFocused()
    await expect(start(page)).toContainText('Vivid')
    // Keyboard: Enter opens it, Vivid is ticked, Escape closes it and refocuses the button.
    await start(page).press('Enter')
    await expect(page.getByRole('menuitemradio', { name: 'Vivid' })).toHaveAttribute('aria-checked', 'true')
    await expect(page.getByRole('menuitemradio', { name: 'Balanced' })).toHaveAttribute('aria-checked', 'false')
    await closeMenu(page)
    await expect(start(page)).toBeFocused()

    const css = await cssOf(page)
    expect(css).toContain('--color-success:')
    expect(css).toContain('--color-success-50:')
    expect(css).toContain('--color-info-900:')

    // The base step moves the aliases, not the ramps.
    const alias = (text) => text.match(/--color-success: (#[0-9a-f]{6})/)[1]
    await sem.menu(page, 'More', 'Base step', '600')
    expect(alias(await cssOf(page))).not.toBe(alias(css))

    // Custom is the last source. It keeps the role's hue arc; a wrong code is explained.
    await sem.menu(page, 'More for Success', 'Source', 'Custom')
    await expect((await roleList(page, 'Success', 'Source')).getByRole('menuitemradio', { name: 'Custom' })).toHaveAttribute('aria-checked', 'true')
    await closeMenu(page)
    await page.locator('#sc-edit-success').click()
    const hex = page.getByRole('textbox', { name: 'Success hex' })
    await hex.fill('bad!')
    await hex.press('Enter')
    await expect(hex).toHaveAttribute('aria-invalid', 'true')
    await expect(hex).toHaveAccessibleDescription(/Try #|Not a colour/)
    await hex.fill('#16A34A')
    await expect(hex).not.toHaveAttribute('aria-invalid', 'true')
    await hex.blur()
    await expect(hex).toHaveValue(/^#[0-9A-F]{6}$/)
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

    const names = page.locator('.sc-colour-name')
    await expect(names).toHaveText(['Error', 'Warning', 'Success', 'Information'])
    const body = await page.evaluate(() => document.querySelector('main').innerText)
    expect(body, 'pending is still on the page').not.toMatch(/pending/i)

    const blue = await cssOf(page)
    expect(blue).not.toMatch(/pending/)
    expect(blue).toContain('--color-info-500: #3b82f6')

    await sem.menu(page, 'More for Information', 'Choose a hue', 'Purple')
    const hues = await roleList(page, 'Information', 'Choose a hue')
    await expect(hues.getByRole('menuitemradio', { name: 'Purple' })).toHaveAttribute('aria-checked', 'true')
    await expect(hues.getByRole('menuitemradio', { name: 'Blue' })).toHaveAttribute('aria-checked', 'false')
    await closeMenu(page)
    const purple = await cssOf(page)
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
    await expect(start(page)).toContainText('Cool')
    await expect(page.locator('.sc-colour')).toHaveCount(4)
    // Opening the page writes nothing back, so the first edit is what drops pending from the saved design.
    await sem.menu(page, 'More for Success', 'Choose a hue', 'Green')
    await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('vs-current-design') || '{}').states || {}))
      .not.toHaveProperty('pending')
  })

  // A role's hues and its outside systems are two lists in its menu; exactly one
  // entry across the two says it is on.
  test('each role says which preset is on, and it follows a change', async ({ page }) => {
    watch(page, 'a designer on a screen reader choosing a success green')
    await go(page, '/create/semantic-color')
    const expectTicks = async (list, names, ticked) => {
      const open = await roleList(page, 'Success', list)
      await expect(open.getByRole('menuitemradio')).toHaveText(names)
      await expect(open.locator('[aria-checked="true"]')).toHaveText(ticked)
      await closeMenu(page)
    }
    const hues = ['Green', 'Teal', 'Emerald']
    const sources = ['UI L4B', 'Apple', 'Material', 'Tailwind', 'Custom']
    await expectTicks('Choose a hue', hues, ['Green'])
    await expectTicks('Source', sources, ['UI L4B'])
    await sem.menu(page, 'More for Success', 'Choose a hue', 'Teal')
    await expectTicks('Choose a hue', hues, ['Teal'])
    // The set no longer matches, so "Start from" says Custom.
    await expect(start(page)).toContainText('Custom')
    await sem.menu(page, 'More for Success', 'Source', 'Apple')
    await expectTicks('Choose a hue', hues, [])
    await expectTicks('Source', sources, ['Apple'])
  })

  test('the semantic editor and its contrast table remain contained on a narrow screen', async ({ page }) => {
    watch(page, 'mobile product designer')
    await page.setViewportSize({ width: 390, height: 844 })
    await go(page, '/create/semantic-color')
    const sideways = () => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)

    await page.locator('#sc-edit-success').click()
    await expect(page.getByRole('textbox', { name: 'Success hex' })).toBeInViewport({ ratio: 1 })
    expect(await sideways()).toBeLessThanOrEqual(1)
    await page.getByRole('button', { name: 'Done', exact: true }).click()
    const pairs = await sem.openPairs(page)
    await expect(pairs).toBeInViewport()
    expect(await sideways(), 'Semantic Colours should not create page-level horizontal overflow').toBeLessThanOrEqual(1)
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
