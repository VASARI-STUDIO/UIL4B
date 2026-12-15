import { test, expect } from './base.js'
import { go, signIn, watch } from './helpers.js'
import { readSeed, seedChip, paletteToolbar, openPaletteTools, clickPaletteAction } from './palette-helpers.js'
import { hexToHct } from '../../src/utils/colors.js'
import { PREVIEW_SCENES } from '../../src/data/palettePreviewScenes.js'

/** The Palette Builder writes the board into the saved project on a ~200ms
 *  debounce. Anything that reloads or re-navigates to prove the board SURVIVED
 *  has to wait for that write to land — waiting on the stored value rather than
 *  on a duration, so the test fails only for the reason it is about. */
const waitForSavedSeed = (page, hex) => expect
  .poll(() => page.evaluate(() => (
    JSON.parse(localStorage.getItem('vs-current-design') || 'null')?.palette?.colors?.[0] || ''
  ).toUpperCase()), { timeout: 5000 })
  .toBe(hex.toUpperCase())

test.describe('Palette Builder recovery and tool continuity', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      if (sessionStorage.getItem('palette-test-cleaned')) return
      localStorage.removeItem('vs-current-design')
      localStorage.removeItem('vs-palette-history')
      sessionStorage.clear()
      sessionStorage.setItem('palette-test-cleaned', 'true')
    })
  })

  test('a first session starts from one random seed and every seed representation matches', async ({ page }) => {
    watch(page, 'first-time palette designer')
    await go(page, '/create/palette')

    const firstHex = page.locator('.plb-col .plb-hex').first()
    await expect(seedChip(page)).toHaveText(/#[0-9A-F]{6}/)
    await expect(firstHex).toHaveText(await readSeed(page))

    const initial = await readSeed(page)
    const pickerColour = await page.locator('.plb-seedchip-sw').evaluate(
      element => getComputedStyle(element).backgroundColor,
    )
    // The column paints its colour through `--plb-c` (a gradient, so a vision
    // check can split it); resolve that to the same rgb() the chip reports.
    const firstColour = await page.locator('.plb-col').first().evaluate((element) => {
      const probe = document.createElement('span')
      probe.style.color = getComputedStyle(element).getPropertyValue('--plb-c').trim()
      document.body.append(probe)
      const rgb = getComputedStyle(probe).color
      probe.remove()
      return rgb
    })
    expect(firstColour).toMatch(/^rgb\(/)
    expect(pickerColour).toBe(firstColour)

    // This used to assert the seed SURVIVED a reload, which was true because
    // `vs-palette-session-seed` pinned the first draw to the tab. The page now
    // auto-loads a random palette, so an
    // untouched board is now redrawn on arrival — and it must be, because the
    // board was also being persisted on mount, which meant "random on load"
    // held exactly once per device and never again.
    //
    // What replaces it is the guarantee that actually protects a person's work:
    // once they have TOUCHED the board it survives a reload. An untouched draw
    // is not work; a randomised one is.
    await page.getByRole('button', { name: /Randomise/ }).click()
    await expect.poll(() => readSeed(page)).not.toBe(initial)
    const chosen = await readSeed(page)
    // The project write is debounced ~200ms. Wait for the value to actually be
    // in storage rather than for a duration — reloading a moment early would
    // fail this for a reason that has nothing to do with what it tests.
    await waitForSavedSeed(page, chosen)

    await page.reload({ waitUntil: 'domcontentloaded' })
    await expect(page.locator('.plb-seedchip-hex')).toHaveText(chosen)
    await expect(firstHex).toHaveText(chosen)
  })

  test('the shell aligns, controls stay level, and the toolbar holds one row', async ({ page }) => {
    watch(page, 'precision-focused desktop designer')
    await page.setViewportSize({ width: 1440, height: 900 })
    await go(page, '/create/palette')
    const toolbar = paletteToolbar(page)
    await expect(toolbar).toBeVisible()
    await expect(toolbar).not.toHaveClass(/is-measuring/)

    // The palette is a full-bleed workspace (D:947): its toolbar runs edge to
    // edge directly under the nav, with its own clamp(12px,2vw,18px) inset,
    // rather than inside the site's content column. The h1 names the board
    // for assistive tech and is not painted.
    const geometry = await page.evaluate(() => {
      const nav = document.querySelector('.pnav')
      const toolbar = document.querySelector('.plb [data-tool-toolbar]')
      const title = document.querySelector('h1#plb-page-title')
      const controls = [
        document.querySelector('.plb-seedchip'),
        document.querySelector('.plb .tl-select'),
        document.querySelector('.plb-random'),
        document.querySelector('.plb-save'),
      ]
      const board = document.querySelector('.plb-board')
      const box = toolbar.getBoundingClientRect()
      return {
        gap: box.top - nav.getBoundingClientRect().bottom,
        left: box.left,
        right: window.innerWidth - box.right,
        inset: parseFloat(getComputedStyle(toolbar).paddingLeft),
        toolbarWidth: box.width,
        rowHeight: box.height,
        titlePresent: !!title,
        titleText: title ? title.textContent.trim() : null,
        titleBox: title ? Math.round(title.getBoundingClientRect().width) : null,
        titleDisplay: title ? getComputedStyle(title).display : null,
        boardLabelledBy: board ? board.getAttribute('aria-labelledby') : null,
        heights: controls.map(element => (element ? element.getBoundingClientRect().height : 0)),
      }
    })
    expect(geometry.titlePresent, 'the h1 still exists for the board to be named by').toBe(true)
    expect(geometry.titleText).toBe('Palette Generator')
    expect(geometry.titleDisplay, 'sr-only, not display:none').not.toBe('none')
    expect(geometry.titleBox, 'the h1 is visually clipped').toBeLessThanOrEqual(2)
    expect(geometry.boardLabelledBy, 'the board still takes its name from the h1').toBe('plb-page-title')
    expect(geometry.toolbarWidth, 'the toolbar is actually painted').toBeGreaterThan(100)
    expect(Math.abs(geometry.gap), 'the toolbar is flush to the nav').toBeLessThanOrEqual(1)
    expect(Math.abs(geometry.left), 'the toolbar starts at the viewport edge').toBeLessThanOrEqual(1)
    expect(Math.abs(geometry.right), 'the toolbar ends at the viewport edge').toBeLessThanOrEqual(1)
    expect(geometry.inset, 'the drawn inset, clamp(12px, 2vw, 18px)').toBe(18)
    expect(geometry.heights.every(h => h > 0), 'every measured control is on the row').toBe(true)
    expect(new Set(geometry.heights.map(value => Math.round(value))).size).toBe(1)
    // The drawn toolbar measures 61px at 1440 (9px padding, the 42px undo
    // tray, a hairline); a second row would at least double it.
    expect(geometry.rowHeight, 'one row, as drawn').toBeLessThanOrEqual(62)

    // The toolbar is sticky: scroll away and it must sit flush under the nav.
    await page.evaluate(() => window.scrollTo(0, 600))
    await page.waitForFunction(() => {
      const nav = document.querySelector('.pnav')
      const toolbar = document.querySelector('.plb [data-tool-toolbar]')
      return Math.abs(toolbar.getBoundingClientRect().top - nav.getBoundingClientRect().bottom) <= 1
    })
    await page.evaluate(() => window.scrollTo(0, 0))

    // No site footer under a tool.
    await expect(page.locator('footer.sp-footer')).toHaveCount(0)
  })

  test('shared chrome uses the wide desktop span', async ({ page }) => {
    watch(page, 'designer using a large desktop display')
    await page.setViewportSize({ width: 1909, height: 900 })
    await go(page, '/create/palette')
    await expect(paletteToolbar(page)).toBeVisible()
    await expect(page.locator('.plb-adjust')).toBeVisible()

    // The nav keeps the shared 1680px content span; the palette's toolbar and
    // its Adjust bar are the workspace's own full-bleed chrome (D:947, D:1037)
    // and are not boxed into that span on a large display.
    const geometry = await page.evaluate(() => {
      const nav = document.querySelector('.pnav-inner')
      const inset = element => parseFloat(getComputedStyle(element).paddingLeft)
      const span = (s) => { const r = document.querySelector(s).getBoundingClientRect(); return { left: r.left, right: window.innerWidth - r.right } }
      return {
        navContentWidth: nav.clientWidth - inset(nav) * 2,
        navInset: inset(nav),
        toolbar: span('.plb [data-tool-toolbar]'),
        footer: span('.plb-adjust'),
      }
    })

    expect(geometry.navContentWidth, 'large screens expose the new 1680px shared span').toBeGreaterThanOrEqual(1679)
    for (const [name, box] of Object.entries({ toolbar: geometry.toolbar, footer: geometry.footer })) {
      expect(Math.abs(box.left), `${name} starts at the edge`).toBeLessThanOrEqual(1)
      expect(Math.abs(box.right), `${name} ends at the edge`).toBeLessThanOrEqual(1)
    }
    // The header's gutter is 32px from 1100px up (24px from tablet), and
    // widens to centre the 1680px span: (1909 - 1680) / 2 = 114.5px here.
    expect(geometry.navInset).toBeCloseTo((1909 - 1680) / 2, 0)
  })

  test('temperature stays under the pointer for the entire first drag', async ({ page }) => {
    watch(page, 'designer warming and cooling a palette with the pointer')
    await page.setViewportSize({ width: 1909, height: 900 })
    await go(page, '/create/palette')

    const temperature = page.getByRole('slider', { name: 'Temperature adjustment' })
    const reset = page.locator('.plb-adjust-reset')
    const footer = page.locator('.plb-adjust')
    await expect(temperature).toHaveValue('0')
    await expect(reset).toBeHidden()
    // Measure interaction geometry after the production font swap, rather
    // than accidentally treating the page's initial font load as slider motion.
    await page.evaluate(() => document.fonts.ready)

    const before = {
      slider: await temperature.boundingBox(),
      footer: await footer.boundingBox(),
    }
    await page.mouse.move(
      before.slider.x + before.slider.width * .2,
      before.slider.y + before.slider.height / 2,
    )
    await page.mouse.down()
    await page.mouse.move(
      before.slider.x + before.slider.width * .8,
      before.slider.y + before.slider.height / 2,
      { steps: 12 },
    )
    await page.mouse.up()

    const after = {
      slider: await temperature.boundingBox(),
      footer: await footer.boundingBox(),
    }
    expect(Number(await temperature.inputValue())).toBeGreaterThan(50)
    expect(after.slider).toEqual(before.slider)
    expect(after.footer).toEqual(before.footer)
    await expect(reset).toBeVisible()

    // The value beside the slider reads the signed amount (D:1043).
    await expect(temperature.locator('xpath=ancestor::*[contains(concat(" ",normalize-space(@class)," ")," tl-slider ")][1]').locator('.tl-slider-v')).toHaveText(/^\+\d+$/)
  })

  // The drawn Adjust bar (D:1037-1044) gives each slider its own row with a
  // flex basis of 210px, so tracks are as long as their label allows rather
  // than equal, and carries no centre tick. What still holds is that every
  // track explains itself: it paints the gradient of what it does.
  test('adjustment tracks explain what they do', async ({ page }) => {
    watch(page, 'designer tuning colour relationships')
    await go(page, '/create/palette')

    const tracks = page.locator('.plb-adjust input[type="range"]')
    await expect(tracks).toHaveCount(4)
    const details = await tracks.evaluateAll(elements => elements.map((element) => {
      const track = element.style.getPropertyValue('--tl-track')
      return { name: element.getAttribute('aria-label'), track, width: element.getBoundingClientRect().width }
    }))
    for (const item of details) {
      expect(item.track, `${item.name} carries a gradient track`).toContain('linear-gradient')
      expect(item.width, `${item.name} keeps a usable length`).toBeGreaterThanOrEqual(100)
    }
  })

  test('Space activates interactive Palette controls without invoking the global randomise shortcut', async ({ page }) => {
    watch(page, 'keyboard designer using controls, popovers and modals')
    // Preview is a button on the toolbar row at every width: 1440px, and 390px
    // where the Extra tools overflow is a phone sheet. It is pressed with Space,
    // and that may not reach the page's randomise. At 768px the Extra tools
    // trigger is pressed with Space too (the overflow's own rows).
    const swatchHexes = page.locator('.plb-col .plb-hex')
    const liveMessage = page.locator('.plb > .tl-body > p[aria-live="polite"]')
    for (const { where, width } of [{ where: 'row', width: 1440 }, { where: 'overflow', width: 390 }]) {
      await page.setViewportSize({ width, height: 900 })
      await go(page, '/create/palette')
      await expect(paletteToolbar(page)).not.toHaveClass(/is-measuring/)
      await expect(swatchHexes).toHaveText(Array(5).fill(/^#[0-9A-F]{6}$/))
      // Randomise announces 'Palette randomised' even if it draws the same
      // colours again, so the message catches what the hex values could miss.
      await expect(liveMessage).toHaveText('')
      const before = await swatchHexes.allTextContents()
      const expectUnchangedPalette = async () => {
        await expect(swatchHexes).toHaveText(before)
        await expect(liveMessage).toHaveText('')
      }

      // On a laptop Preview is a button on the row; on a phone it is an Extra tools row.
      const onRow = paletteToolbar(page).getByRole('button', { name: 'Preview', exact: true })
      let preview = onRow
      if (where === 'row') await expect(preview, `${width}px: Preview is a button on the row`).toBeVisible()
      else await expect(onRow, `${width}px: Preview is not on the row`).toHaveCount(0)
      if (where === 'overflow') {
        // Space on the Extra tools trigger opens its panel and leaves the palette alone.
        const tools = paletteToolbar(page).getByRole('button', { name: 'Extra tools' })
        await tools.focus()
        await expect(tools).toBeFocused()
        await page.keyboard.press('Space')
        await expect(tools).toHaveAttribute('aria-expanded', 'true')
        await expect(page.getByRole('dialog', { name: 'Extra tools' }).locator(':focus')).toHaveCount(1)
        await page.keyboard.press('Escape')
        await expect(tools).toHaveAttribute('aria-expanded', 'false')
        // Open the panel again by keyboard and use Preview from there.
        await page.keyboard.press('Space')
        preview = page.getByRole('dialog', { name: 'Extra tools' }).getByRole('button', { name: 'Preview', exact: true })
      }
      await expectUnchangedPalette()
      await preview.focus()
      await expect(preview).toBeFocused()
      await page.keyboard.press('Space')
      const previewDialog = page.getByRole('dialog', { name: 'Palette preview' })
      await expect(previewDialog).toBeVisible()
      await expectUnchangedPalette()
      const dark = previewDialog.getByRole('button', { name: 'Dark', exact: true })
      await dark.focus()
      await expect(dark).toBeFocused()
      await page.keyboard.press('Space')
      await expect(dark).toHaveAttribute('aria-pressed', 'true')
      await expectUnchangedPalette()
      const close = page.getByRole('button', { name: 'Close preview' })
      await close.focus()
      await expect(close).toBeFocused()
      await page.keyboard.press('Space')
      await expect(previewDialog).toHaveCount(0)

      await expectUnchangedPalette()
    }
  })

  test('swap direction, right-click insertion and preview gating are explicit', async ({ page }) => {
    watch(page, 'keyboard-and-pointer palette editor')
    await go(page, '/create/palette')

    const swatchHexes = page.locator('.plb-col .plb-hex')
    await expect(swatchHexes).toHaveCount(5)
    const before = await swatchHexes.allTextContents()
    // Swapping is in each colour's actions menu; the first colour offers
    // only the direction it can move in.
    await page.getByRole('button', { name: 'More actions for PRIMARY' }).click()
    const actions = page.getByRole('menu', { name: 'Colour actions' })
    await expect(actions.getByRole('menuitem', { name: 'Swap right' })).toBeVisible()
    await expect(actions.getByRole('menuitem', { name: 'Swap left' })).toHaveCount(0)
    await actions.getByRole('menuitem', { name: 'Swap right' }).click()
    await expect(page.locator('.plb-col .plb-hex').first()).toHaveText(before[1])
    await expect(page.locator('.plb-seedchip-hex')).toHaveText(before[1])

    await page.locator('.plb-gap').first().click({ button: 'right' })
    const insertMenu = page.getByRole('menu', { name: 'Insert colours' })
    await expect(insertMenu).toBeVisible()
    await expect(insertMenu.getByRole('menuitem')).toHaveCount(4)

    await page.keyboard.press('Escape')
    await clickPaletteAction(page, 'Preview')
    const dialog = page.getByRole('dialog', { name: 'Palette preview' })
    const rail = dialog.getByRole('listbox', { name: 'Previews' })
    // The open scene lists its states as options too; the scenes carry data-scene-id.
    const options = rail.locator('[data-scene-id]')
    // One option per scene in the registry (Product, Marketing, Brand), each a made-up
    // product. Those without `free` are marked Pro in the list. Both counts come from the data.
    await expect(options).toHaveCount(PREVIEW_SCENES.length)
    await expect(options.filter({ hasText: /Pro$/ })).toHaveCount(PREVIEW_SCENES.filter((s) => !s.free).length)
    // The preview opens on the editorial example, which is its own lazy chunk.
    await expect(rail.getByRole('option', { name: /^Editorial hero/ })).toHaveAttribute('aria-selected', 'true')
    await expect(page.locator('[data-preview-scene="Editorial hero"]')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Unlock preview' })).toHaveCount(0)

    const FREE = [
      ['Energy dashboard', 'Inverter 2 offline since 06:12.'],
      ['Trail run app', 'Saturday run'],
      ['Product page', 'The Field Overshirt'],
    ]
    for (const [name, text] of FREE) {
      await rail.getByRole('option', { name: new RegExp(`^${name}`) }).click()
      await expect(rail.getByRole('option', { name: new RegExp(`^${name}`) })).toHaveAttribute('aria-selected', 'true')
      await expect(page.locator(`[data-preview-scene="${name}"]`)).toContainText(text)
      await expect(page.getByRole('button', { name: 'Unlock preview' })).toHaveCount(0)
    }

    // A Pro preview is never mounted for a free viewer: picking one opens its Pro prompt and the
    // working preview stays selected. None of the real scene's markup or copy is in the page.
    const LOCKED = [
      ['Spending card', 'Marrickville Fresh Market'],
      ['Architect portfolio', 'Gully House'],
    ]
    const working = await rail.getByRole('option', { selected: true }).first().textContent()
    for (const [name, text] of LOCKED) {
      await rail.getByRole('option', { name: new RegExp(`^${name}`) }).click()
      const wall = page.getByRole('dialog', { name: new RegExp(`Preview ${name}`, 'i') })
      await expect(wall).toBeVisible()
      await expect(page.locator(`[data-preview-scene="${name}"]`)).toHaveCount(0)
      await expect(page.getByText(text)).toHaveCount(0)
      await expect(page.getByRole('button', { name: 'Unlock preview' })).toHaveCount(0)
      await wall.getByRole('button', { name: 'Close' }).click()
      await expect(wall).toHaveCount(0)
      await expect(rail.getByRole('option', { selected: true }).first()).toHaveText(working)
    }

    // Back on an open scene so the theme switch has a real scene to repaint.
    await rail.getByRole('option', { name: /^Editorial hero/ }).click()
    await dialog.getByRole('button', { name: 'Dark', exact: true }).click()
    await expect(dialog.getByRole('button', { name: 'Dark', exact: true })).toHaveAttribute('aria-pressed', 'true')
    await expect(page.locator('.pvs')).toHaveAttribute('data-mode', 'dark')
  })

  test('a Pro account gets the real Pro scenes, with no stand-in and no lock', async ({ page }) => {
    watch(page, 'pro designer opening the Pro previews')
    await signIn(page, { plan: 'pro' })
    await go(page, '/create/palette')
    await clickPaletteAction(page, 'Preview')
    const rail = page.getByRole('dialog', { name: 'Palette preview' }).getByRole('listbox', { name: 'Previews' })

    for (const [name, text] of [['Spending card', 'Marrickville Fresh Market'], ['Architect portfolio', 'Gully House']]) {
      await rail.getByRole('option', { name: new RegExp(`^${name}`) }).click()
      await expect(page.locator(`[data-preview-scene="${name}"]`)).toContainText(text)
      await expect(page.locator('.pvd-scene-stub')).toHaveCount(0)
      await expect(page.getByRole('button', { name: 'Unlock preview' })).toHaveCount(0)
    }
  })

  test('contrast and HCT stay attached to each swatch with clear Pro explanations', async ({ page }) => {
    watch(page, 'free designer discovering advanced colour checks')
    await go(page, '/create/palette')

    await expect(paletteToolbar(page).getByRole('button', { name: /Contrast/i })).toHaveCount(0)
    // The AA chip on each colour (D:1032) is the Pro contrast check; free, it
    // says so on the chip and opens the explanation.
    const chip = page.locator('.plb-col').first().getByRole('button', { name: 'Contrast of PRIMARY (a Pro check)' })
    await expect(chip).toHaveText(/AA · Pro/)
    await chip.click()
    await expect(page.getByRole('dialog', { name: 'Check contrast, light and dark' })).toBeVisible()
    await page.getByRole('button', { name: 'Close', exact: true }).click()

    await page.getByRole('button', { name: 'More actions for PRIMARY' }).click()
    await page.getByRole('menu', { name: 'Colour actions' }).getByRole('menuitem', { name: 'Edit in HCT' }).click()
    await expect(page.getByRole('dialog', { name: 'Fine-tune any colour in HCT' })).toBeVisible()
  })

  for (const width of [980, 768, 480, 380]) {
    test(`the shared shell remains contained at ${width}px`, async ({ page }) => {
      watch(page, `palette designer at ${width}px`)
      await page.setViewportSize({ width, height: 820 })
      await go(page, '/create/palette')
      await expect(paletteToolbar(page)).toBeVisible()

      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
      expect(overflow).toBeLessThanOrEqual(1)

      // No site footer under a tool; the header's gutter is 24px,
      // or 16px on a phone header.
      await expect(page.locator('footer.sp-footer')).toHaveCount(0)
      const navPad = await page.evaluate(() => parseFloat(getComputedStyle(document.querySelector('.pnav-inner')).paddingLeft))
      expect(navPad).toBe(width < 768 ? 16 : 24)
    })
  }

  // Every tool's toolbar opens on the design's drawn back
  // button, which returns to the tools index. What is held here is that the tool
  // offers an immediate way out, at the start of its toolbar.
  test('Tint offers an immediate route back, at the start of its toolbar', async ({ page }) => {
    watch(page, 'designer moving between colour tools')
    await go(page, '/create/tint')
    const back = page.locator('[data-tool-toolbar]').getByRole('link', { name: 'Back to all tools' })
    await expect(back).toBeVisible()
    await back.click()
    await expect(page).toHaveURL(/\/tools$/)
  })
})

// The palette page auto-loads a random palette on the default free settings.
// Reset restores the default settings but randomises the colour.
//
// The two rules with teeth — that the default settings are the FREE ones, and
// that a shared link outranks the draw — are enumerated in
// tests/unit/palette-defaults.test.js, where they can be run over every input
// rather than the handful a browser can afford. What is here is the part only a
// browser can answer: that the page a person actually opens behaves that way.
//
// Nothing below pins a colour. Assertions are on the PROPERTY — a palette is
// present, two arrivals differ, the shared colours survived — because a test
// that pinned a random draw would be flaky by construction.
test.describe('the Palette Builder opens on a random palette', () => {
  // addInitScript runs on EVERY navigation, so the clear is guarded: without the
  // flag it would wipe the saved project before each `go()`, and the test below
  // that proves a touched board survives could never pass.
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      if (sessionStorage.getItem('palette-random-test-cleaned')) return
      localStorage.removeItem('vs-current-design')
      localStorage.removeItem('vs-palette-history')
      sessionStorage.setItem('palette-random-test-cleaned', 'true')
    })
  })

  const boardColors = (page) => page.locator('.plb-col .plb-hex').allTextContents()

  test('two arrivals with nothing saved draw two different palettes', async ({ page }) => {
    watch(page, 'designer opening the Palette Builder cold')
    await go(page, '/create/palette')
    await page.locator('.plb-col').first().waitFor()
    const first = await boardColors(page)
    expect(first.length).toBeGreaterThanOrEqual(5)

    // Up to three further arrivals: a genuine randomiser will differ on the
    // first, and three chances make a false red vanishingly unlikely while a
    // regression to a fixed seed still fails every time.
    let differed = false
    for (let i = 0; i < 3 && !differed; i += 1) {
      await go(page, '/create/palette')
      await page.locator('.plb-col').first().waitFor()
      differed = (await boardColors(page)).join() !== first.join()
    }
    expect(differed, 'every arrival produced the same board — the page is not randomising').toBe(true)
  })

  test('the board it draws came out of the FREE engine, not just a free label', async ({ page }) => {
    watch(page, 'free user opening the Palette Builder')
    await go(page, '/create/palette')
    await page.locator('.plb-col').first().waitFor()

    // The chip is the easy half, and on its own it proves nothing: it is fed by
    // ProjectContext, so it read "Auto" for months while the board was actually
    // being built by `generateHarmony(seed, 'analogous')` — a PAID system. A
    // free user was looking at output they could not themselves produce.
    await expect(page.getByRole('button', { name: 'Colour system' })).toHaveAttribute('value', 'auto')
    await expect(page.getByRole('button', { name: 'Colour system' })).toHaveAccessibleName(/Colour system: Auto/)
    await expect(page.locator('.plb-collapsed')).toHaveCount(0)

    // So this checks the ENGINE, through a signature only the tonal engine
    // leaves. autoTonalPalette pins SUBTLE at tone 90 / chroma 8; measured over
    // 300 draws of each, Auto lands at tone 89.8–90.1 and chroma 7.4–8.5 while
    // Analogous never gets lighter than tone 83.2 or below chroma 24.5. The
    // bounds below sit in that gap, so this is a property, not a pinned colour.
    const hexes = await boardColors(page)
    const [, chroma, tone] = hexToHct(hexes[3])
    expect(tone, `SUBTLE tone ${tone} — not the tonal engine`).toBeGreaterThan(85)
    expect(chroma, `SUBTLE chroma ${chroma} — not the tonal engine`).toBeLessThan(15)
  })

  test('a shared link still beats the random draw', async ({ page }) => {
    watch(page, 'designer opening a palette a colleague sent')
    const shared = ['#FF0000', '#00FF00', '#0000FF', '#FFFF00', '#FF00FF']

    // Three times: if the draw ever raced the link, a single pass could hide it.
    for (let attempt = 0; attempt < 3; attempt += 1) {
      await go(page, `/create/palette?c=${shared.map(c => c.slice(1)).join(',')}`)
      await page.locator('.plb-col').first().waitFor()
      expect(await boardColors(page)).toEqual(shared)
    }
  })

  test('a board the user touched survives, and is never drawn over', async ({ page }) => {
    watch(page, 'designer returning to work they left open')
    await go(page, '/create/palette')
    await page.locator('.plb-col').first().waitFor()
    await page.getByRole('button', { name: /Randomise/ }).click()
    const mine = await boardColors(page)
    await waitForSavedSeed(page, mine[0])

    await go(page, '/create/palette')
    await page.locator('.plb-col').first().waitFor()
    expect(await boardColors(page)).toEqual(mine)
  })

  test('Reset restores the default settings and draws a new colour', async ({ page }) => {
    watch(page, 'designer clearing the board to start again')
    await go(page, '/create/palette')
    await page.locator('.plb-col').first().waitFor()

    // Move a setting away from its default first, so "reset the settings" is a
    // claim with something to prove. A lock is the sharpest one available: its
    // own tooltip says "keep this colour through randomise", so if Reset left
    // it standing, the redraw would come back carrying the old colour.
    await page.getByRole('button', { name: 'Lock PRIMARY' }).click()
    await expect(page.getByRole('button', { name: 'Unlock PRIMARY' })).toHaveCount(1)
    const before = await boardColors(page)

    // Reset is an Extra tools row ("Reset palette"), next to History.
    const reset = async () => (await openPaletteTools(page)).getByRole('button', { name: 'Reset palette' }).click()
    await reset()
    const afterFirst = await boardColors(page)
    expect(afterFirst).not.toEqual(before)
    await expect(page.getByRole('button', { name: 'Colour system' })).toHaveAttribute('value', 'auto')
    await expect(page.getByRole('button', { name: 'Colour system' })).toHaveAccessibleName(/Colour system: Auto/)
    await expect(page.locator('[aria-label^="Unlock "]')).toHaveCount(0)

    // Pressing it again draws again: Reset randomises the colour, it does not
    // return to one fixed board.
    await reset()
    await expect
      .poll(async () => (await boardColors(page)).join(), { timeout: 5000 })
      .not.toBe(afterFirst.join())
  })
})
