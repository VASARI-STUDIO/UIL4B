// Personas: DESIGNER choosing a typeface, FRONT-END DEVELOPER shipping tokens,
// and a KEYBOARD-ONLY visitor.
//
// Goal: prove the three typography tools are reachable, do their primary job,
// hand state to each other rather than opening empty, and degrade visibly.
//
// NOTE ON THE ENVIRONMENT: the sandboxed runner blocks fonts.googleapis.com and
// googleapis.com, and `vite preview` does not serve /api/fonts — so every run
// here exercises the DEGRADED catalogue path for real. That is deliberate: the
// bundled-fallback notice, the retry and the "everything still works" promise
// are the states most likely to rot, and they are the ones under test.
import { test, expect } from './base.js'
import { chooseMenuOption, fillGalleryPreviewText, go, watch } from './helpers.js'
import { hideTypeScaleCode, settleTypeScaleView, showTypeScaleCode, showTypeScaleLadder, openTypeScalePreview, closeTypeScalePreview } from './type-scale-view.js'

// The Font Gallery pop-up is one scroll of sections under h3 headings, not a set
// of tabs. This scrolls to a section and checks it landed inside the scroll
// region's visible part, so a section that is present but out of reach fails.
async function showSection(dialog, name) {
  const heading = dialog.getByRole('heading', { level: 3, name, exact: true })
  await heading.scrollIntoViewIfNeeded()
  await expect(heading).toBeInViewport()
  return heading
}

async function installFontEvidenceMock(page, { fontApi, mode }) {
  await page.addInitScript(({ exposeFontApi, initialMode }) => {
    window.__fontEvidenceMode = initialMode
    if (exposeFontApi) {
      Object.defineProperty(document, 'fonts', {
        configurable: true,
        value: {
          load: async () => [],
          check: () => false,
          ready: Promise.resolve(),
        },
      })
    } else {
      Object.defineProperty(document, 'fonts', { configurable: true, value: undefined })
    }

    const originalGetContext = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function getContext(type, ...args) {
      if (type !== '2d') return originalGetContext.call(this, type, ...args)
      return {
        font: '',
        measureText() {
          const generic = this.font.includes('monospace')
            ? 'monospace'
            : this.font.includes('sans-serif') ? 'sans-serif' : 'serif'
          const baseline = { monospace: 100, serif: 110, 'sans-serif': 120 }[generic]
          const target = this.font.includes('"Lora"')
          const differs = window.__fontEvidenceMode === 'loaded'
            || (window.__fontEvidenceMode === 'mixed' && generic === 'monospace')
          return { width: baseline + (target && differs ? 20 : 0) }
        },
      }
    }
  }, { exposeFontApi: fontApi, initialMode: mode })
}

test.describe('Type Scale Generator', () => {
  test('a designer generates a scale from a base size and a ratio', async ({ page }) => {
    watch(page, 'designer building a type scale')
    await go(page, '/create/type-scale')

    await expect(page.getByRole('heading', { level: 1, name: 'Type Scale', exact: true })).toBeAttached()
    await showTypeScaleLadder(page)
    // Default scale: 4 steps up + base. A step below 15px would be 9.27px, too small to read.
    await expect(page.locator('.tsc-row')).toHaveCount(5)

    // The five-up `.tsc-status` figure strip is gone (#type-scale-ui-overhaul);
    // the two numbers it reported are the two live controls in `.tsc-scale-bar`
    // and the range it reported is the RESULT of them.
    //
    // Read off the control's own value rather than the bar's text: a <select>
    // carries every option's label in its textContent, so `toContainText('1.25')`
    // on the bar would pass with any ratio selected. That is the assertion this
    // replaces and it is why it is not replaced in kind.
    await expect(page.locator('#tsc-base + .snapv-value')).toHaveText('15 px')
    await expect(page.getByLabel('Scale ratio')).toHaveAttribute('value', '1.618')
    await expect(page.locator('.tsc-scale-range')).toHaveText('5 steps, 15px to 102.8px')

    // The ratio genuinely drives the maths: a smaller ratio must move the top step.
    // 15 × 1.618^4 = 102.8 and 15 × 1.5^4 = 75.94, both exact to two decimals,
    // which is how the scale opens.
    const largest = page.locator('.tsc-row').first().locator('.tsc-row-num')
    await expect(largest).toHaveText(/^102\.8 \//)
    await chooseMenuOption(page, page.getByLabel('Scale ratio'), '1.5')
    await expect(largest).toHaveText(/^75\.94 \//)
    await chooseMenuOption(page, page.getByLabel('Scale ratio'), '1.618')
    await expect(largest).toHaveText(/^102\.8 \//)

    // Rounding is an explicit decision, not a hidden .toFixed(). It is one of
    // the four controls that moved behind the "Fine tuning" disclosure, so
    // reaching it is now a step the test has to take, exactly as a user does.
    await page.getByRole('button', { name: 'Fine tuning' }).click()
    // The scale opens exact to two decimals. Whole pixels moves the top step
    // (102.8 to 103) and the second (15 × 1.618^3 = 63.54 to 64); "none" returns both.
    const second = page.locator('.tsc-row').nth(1).locator('.tsc-row-num')
    await chooseMenuOption(page, page.getByLabel('Rounding'), 'whole')
    await expect(largest).toHaveText(/^103 \//)
    await expect(second).toHaveText(/^64 \//)
    await chooseMenuOption(page, page.getByLabel('Rounding'), 'none')
    await expect(largest).toHaveText(/^102\.8 \//)
    await expect(second).toHaveText(/^63\.54 \//)

    // The page preview is a dialog now: Preview opens it, closing it leaves the ladder as it was, and the
    // steps the controls above just moved are still there.
    const dialog = await openTypeScalePreview(page)
    await expect(dialog.getByRole('tablist', { name: 'Previews' }).getByRole('tab')).toHaveText([/Editorial article/, /Docs page/, /Order tracking/, /Landing hero/])
    await closeTypeScalePreview(page)
    await showTypeScaleLadder(page)
    await expect(largest).toHaveText(/^102\.8 \//)
  })

  test('a developer copies CSS custom properties for the whole scale', async ({ page }) => {
    watch(page, 'front-end developer shipping type tokens')
    await go(page, '/create/type-scale')

    // From 768 the code is the drawer the docked Code button opens.
    expect(await showTypeScaleCode(page)).toBe('ladder')

    // The scale is now FLUID by default: two ladders (mobile and desktop)
    // joined by clamp(), so a step exports as an interpolation rather than a
    // single rem. The comment carries both ends, which is what keeps the export
    // readable by a human rather than an opaque expression.
    const code = page.locator('#tsc-export')
    // The opening base is 15 on both ends, so the base step is one rem and the
    // steps above it are the clamps.
    await expect(code).toContainText('--text-3xl: clamp(')
    await expect(code).toContainText('--text-base: 0.9375rem;')
    await expect(code).toContainText('vw,')                    // the fluid term
    await expect(code).toContainText('px → ')                  // mobile → desktop, in the comment
    await expect(code).toContainText('--text-lg:')
    await expect(code).toContainText('--leading: 1.5;')
    await expect(code).toContainText('--font-heading:')
    await expect(page.getByRole('button', { name: /^Copy CSS$/ })).toBeVisible()

    await page.getByRole('button', { name: 'Tailwind v3' }).click()
    await expect(code).toContainText('fontSize: {')
    await expect(code).toContainText("'3xl': ['clamp(")

    await page.getByRole('button', { name: 'SCSS' }).click()
    await expect(code).toContainText('$text-3xl: clamp(')

    // Fixed mode is the other honest answer, for teams whose specs are stated
    // per breakpoint. Mobile-first: the base :root carries the SMALL ladder and
    // a single media query raises it, rather than desktop values being the
    // default and mobile an override.
    await page.getByRole('button', { name: 'CSS variables' }).click()
    // The open drawer covers the foot of the page, where the panel's Fine tuning
    // controls sit, so close it, change the mode, and open it again to read.
    await hideTypeScaleCode(page)
    await page.getByRole('button', { name: 'Fine tuning' }).click()
    await page.getByRole('button', { name: /Fixed · media query/ }).click()
    await showTypeScaleCode(page)
    await expect(code).not.toContainText('clamp(')
    await expect(code).toContainText(`@media (min-width: 1440px)`)
  })

  test('the Preview button opens a modal dialog the keyboard can drive, and the Scale / Page tablist is gone', async ({ page }) => {
    watch(page, 'keyboard-only visitor')
    await page.setViewportSize({ width: 1024, height: 800 })
    await go(page, '/create/type-scale')
    expect(await settleTypeScaleView(page)).toBe('ladder')

    // There is no page-level tablist any more: the ladder is the only main view.
    await expect(page.getByRole('tablist', { name: 'Output view' })).toHaveCount(0)
    await expect(page.locator('#tsc-view-panel')).not.toHaveAttribute('role', 'tabpanel')

    const preview = page.locator('.tsc-preview-btn, .tsc-preview-tb')
    await expect(preview).toHaveAttribute('aria-haspopup', 'dialog')
    await preview.focus()
    await page.keyboard.press('Enter')
    const dialog = page.getByRole('dialog', { name: 'Type scale preview' })
    await expect(dialog).toBeVisible()
    await expect(dialog).toHaveAttribute('aria-modal', 'true')

    // The scenes are ONE tablist inside the dialog; the arrows move focus and selection together.
    const scenes = dialog.getByRole('tablist', { name: 'Previews' })
    const article = scenes.getByRole('tab', { name: /Editorial article/ })
    const docs = scenes.getByRole('tab', { name: /Docs page/ })
    const order = scenes.getByRole('tab', { name: /Order tracking/ })
    await expect(article).toHaveAttribute('aria-selected', 'true')
    await article.focus()
    await page.keyboard.press('ArrowDown')
    await expect(docs).toBeFocused()
    await expect(docs).toHaveAttribute('aria-selected', 'true')
    await page.keyboard.press('ArrowDown')
    await expect(order).toBeFocused()
    await expect(order).toHaveAttribute('aria-selected', 'true')
    await page.keyboard.press('ArrowUp')
    await page.keyboard.press('ArrowUp')
    await expect(article).toBeFocused()
    await expect(article).toHaveAttribute('aria-selected', 'true')

    await page.keyboard.press('Escape')
    await expect(dialog).toHaveCount(0)
    await expect(preview, 'focus goes back to the Preview button').toBeFocused()
  })

  test('the ladder is the only main view: it stays at 1024 and 1440 and the Preview button is on the page bar', async ({ page }) => {
    watch(page, 'visitor on a laptop and on a wide screen')
    await page.setViewportSize({ width: 1024, height: 800 })
    await go(page, '/create/type-scale')
    expect(await settleTypeScaleView(page)).toBe('ladder')

    const panel = page.locator('#tsc-view-panel')
    await expect(panel).toHaveAttribute('data-view', 'scale')
    await expect(page.locator('.tsc-row').first()).toBeVisible()
    await expect(page.locator('.tpv-host'), 'no inline page frame any more').toHaveCount(0)
    await expect(page.locator('.tsc-view-bar .tsc-preview-btn')).toBeVisible()

    await page.setViewportSize({ width: 1440, height: 900 })
    await expect(panel).toHaveAttribute('data-view', 'scale')
    await expect(page.locator('.tsc-row').first()).toBeVisible()
    await expect(page.locator('.tsc-view-switch, .tsc-page-view, .tsc-kerb')).toHaveCount(0)
  })

  test('the scale stays contained on a small phone', async ({ page }) => {
    watch(page, 'mobile designer')
    await page.setViewportSize({ width: 320, height: 720 })
    await go(page, '/create/type-scale')

    await expect(page.locator('.tsc-preview-btn, .tsc-preview-tb')).toBeVisible()
    const overflowed = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 1,
    )
    expect(overflowed, 'Type Scale should not create horizontal page overflow at 320px').toBe(false)
  })

  test('extreme 40px, ratio 3, nine-step tokens stay exact while the preview is fitted', async ({ page }) => {
    watch(page, 'designer stress-testing an extreme modular scale')
    await go(page, '/create/type-scale')
    await showTypeScaleLadder(page)

    await chooseMenuOption(page, page.getByLabel('Scale ratio'), 'custom')
    await page.locator('#tsc-custom + .snapv-value').click()
    await page.getByRole('spinbutton', { name: /Custom scale ratio/ }).fill('3')
    await page.getByRole('spinbutton', { name: /Custom scale ratio/ }).press('Enter')
    await page.locator('#tsc-base + .snapv-value').click()
    await page.getByRole('spinbutton', { name: /Base font size/ }).fill('40')
    await page.getByRole('spinbutton', { name: /Base font size/ }).press('Enter')
    await page.getByRole('button', { name: 'Fine tuning' }).click()
    await page.getByLabel('Number of steps above the base size').fill('9')

    await expect(page.locator('.tsc-row').first().locator('.tsc-row-num')).toHaveText(/^787320 \//)
    await expect(page.locator('.tsc-fit-note')).toContainText('labels and exports keep the exact scale')
    const rendered = parseFloat(await page.locator('.tsc-row-text').first().evaluate(
      element => getComputedStyle(element).fontSize,
    ))
    expect(rendered).toBeLessThanOrEqual(96)
    expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBeLessThan(10000)

    // The exact figure survives into the export. It is now the DESKTOP end of a
    // clamp rather than a lone rem — the extreme value is still carried
    // losslessly, which is what this test exists to prove, and the comment
    // still names it in pixels.
    await showTypeScaleCode(page)
    await expect(page.locator('#tsc-export')).toContainText('→ 787320px */')
    await expect(page.locator('#tsc-export')).toContainText('--text-8xl: clamp(')
  })
})

test.describe('Font Pair', () => {
  test('the Auto button picks the body face the suggestions already rank first', async ({ page }) => {
    watch(page, 'a designer who wants the pairing decided for them')
    await go(page, '/create/font-pair')
    await expect(page.locator('.fpr-card')).toHaveCount(6)

    // THE CONTRACT IS THAT IT AGREES WITH THE PANEL. The wand takes
    // `suggestions[0]`, which is the same ranking the cards render and explain,
    // so the button and the list can never name different winners. Read the
    // first card's family and require the button to be offering exactly it —
    // an implementation that scored its own pick would fail here.
    const wand = page.locator('.fpr-wand')
    await expect(wand).toBeEnabled()
    const top = (await page.locator('.fpr-card-name').first().innerText()).split(String.fromCharCode(10))[0].trim()
    // A plain substring check rather than a RegExp: a family name can carry a
    // regex metacharacter, and escaping one to assert on it adds a way for the
    // test to be wrong that the assertion itself does not need.
    const offered = await wand.getAttribute('title')
    expect(offered).toContain(top)

    // POSITIVE CONTROL: the body face must not already BE the suggestion, or
    // the assertion below would pass without the click doing anything.
    // The body card names the face in use.
    const bodyName = page.locator('.fpr-fam').filter({ hasText: 'Body family' }).locator('.fpr-fam-name')
    const bodyBefore = (await bodyName.innerText()).trim()
    expect(bodyBefore).not.toBe(top)

    await wand.click()
    await expect(bodyName).toHaveText(top)
    // …and the panel agrees: exactly one card reads "In use".
    // The cards are counted by their own apply buttons: the Auto button
    // also says the face is in use once it has nothing left to do, and it is
    // not a card.
    await expect(page.locator('.fpr-card-apply', { hasText: 'In use' })).toHaveCount(1)
    await expect(wand).toBeDisabled()
    await expect(wand).toContainText('Auto')
  })

  test('a designer gets reasoned body suggestions and a live specimen', async ({ page }) => {
    watch(page, 'designer choosing a font pairing')
    await go(page, '/create/font-pair')

    await expect(page.getByRole('heading', { level: 1, name: 'Font Pair', exact: true })).toBeAttached()
    await expect(page.locator('.tpv-host[data-tool="font-pair"]')).toBeVisible()
    await expect(page.getByRole('link', { name: /^Font Gallery, heading / })).toHaveAttribute('href', '/create/font-gallery')

    const cards = page.locator('.fpr-card')
    await expect(cards).toHaveCount(6)
    // Every suggestion states WHY it is here: the row is described by a reason
    // that sits once above its group (238 pins that layout).
    const reasons = await cards.evaluateAll((els) => els.map((li) => {
      const why = document.getElementById(li.querySelector("button").getAttribute("aria-describedby") || "")
      return (why?.textContent || "").trim()
    }))
    expect(reasons).toHaveLength(6)
    for (const reason of reasons) expect(reason.length).toBeGreaterThan(20)
    await expect(page.locator(".fpr-card-why")).toHaveCount(0)

    // Applying a pair marks it in use and swaps the body family everywhere.
    const first = cards.first()
    const chosen = (await first.locator('.fpr-card-name').innerText()).split('\n')[0].trim()
    await first.getByRole('button', { name: /^Use .+ with / }).click()
    await expect(first.getByRole('button', { name: /in use$/ })).toBeVisible()
    // `.fpr-status` used to be read here. It was a four-cell strip that
    // restated the hero readout 350px above it, and it went with the rest of
    // the header sweep (#surface-headers-read-as-ai). The replacement is
    // stronger, not weaker: `applyPair` sets the BODY family, and the hero
    // readout has a heading slot and a body slot, so naming the slot fails if
    // the handler ever writes the pick into the wrong one. `toContainText` on
    // the old four-cell container could not tell them apart.
    await expect(page.locator('.fpr-fam').filter({ hasText: 'Body family' }).locator('.fpr-fam-name')).toHaveText(chosen)
  })

  test('the preview switches scenes and honours custom preview text', async ({ page }) => {
    watch(page, 'designer testing brand words')
    await go(page, '/create/font-pair')

    const host = page.locator('.tpv-host[data-tool="font-pair"]')
    await host.getByRole('tab', { name: 'App screen' }).click()
    await expect(host).toHaveAttribute('data-scene', 'app')
    await host.getByRole('tab', { name: 'Poster' }).click()
    await expect(host).toHaveAttribute('data-scene', 'poster')
    await host.getByRole('tab', { name: /^Article/ }).click()
    await expect(host).toHaveAttribute('data-scene', 'article')

    await page.getByLabel('Preview text').first().fill('Ship interfaces that hold up')
    await expect(host.locator('.ps-pane-stage .tv-h1').first()).toContainText('Ship interfaces that hold up')
  })

  test('a developer copies one import and one block of CSS', async ({ page }) => {
    watch(page, 'front-end developer wiring up two families')
    await go(page, '/create/font-pair')

    await page.locator('.fpr-delivery > summary').click()
    const code = page.locator('#fpr-export')
    await expect(code).toContainText('@import url(')
    await expect(code).toContainText('--font-heading:')
    await expect(code).toContainText('--font-body:')
    await expect(code).toContainText('font-family: var(--font-heading);')
    await expect(page.getByRole('button', { name: 'Copy font import' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Copy CSS' })).toBeVisible()
  })
})

test.describe('Font Gallery', () => {
  const loraCatalog = {
    fonts: [{
      family: 'Lora',
      category: 'serif',
      variants: [400, 700],
      subsets: ['latin'],
      popularity: 0,
    }],
  }

  test('a designer browses, filters and opens a specimen', async ({ page }) => {
    watch(page, 'designer looking for a typeface')
    await go(page, '/create/font-gallery')

    await expect(page.getByRole('heading', { level: 1, name: 'Font Gallery' })).toBeVisible()
    await expect(page.locator('.fg-card')).toHaveCount(24)

    await fillGalleryPreviewText(page, 'Make the words the interface')
    // ONE SPECIMEN PER ROW, AT EVERY WIDTH.
    //
    // This assertion has been turned twice, and both turns were design decisions
    // rather than tests relaxed to go green. It first pinned a full-width list;
    // then a grid, so the typography tools browse like the gradient and palette
    // libraries; and now a list again: one font per row, one column.
    //
    // What is NOT the same as the first version is what a row now contains, and
    // that is the part worth pinning. The audit that produced the grid was
    // complaining about a 790px row holding content composed for 435px, so the
    // test below asserts the row is full width AND that the specimen actually
    // spans it, which is the only version of this layout worth having.
    const cards = page.locator('.fg-card')
    const first = await cards.nth(0).boundingBox()
    const second = await cards.nth(1).boundingBox()
    expect(second.y, 'the second typeface sits under the first, not beside it')
      .toBeGreaterThan(first.y + first.height - 2)
    expect(Math.abs(second.x - first.x), 'every row starts at the same left edge').toBeLessThan(2)

    await page.getByRole('button', { name: 'Serif', exact: true }).click()
    await expect(page.locator('.fg-count')).toContainText('serif families')
    const serifCount = await page.locator('.fg-card').count()
    expect(serifCount).toBeGreaterThan(0)
    expect(serifCount).toBeLessThan(48)
    await page.getByRole('button', { name: 'All', exact: true }).click()

    await page.getByLabel('Search font families').fill('Lora')
    await expect(page.locator('.fg-card')).toHaveCount(1)
    await page.locator('.fg-card-open').first().click()

    const dialog = page.getByRole('dialog')
    await expect(dialog).toBeVisible()
    await expect(dialog).toHaveAttribute('aria-modal', 'true')
    // Exact, and the h2: the In use section's empty-state h4 also contains "Lora".
    await expect(dialog.getByRole('heading', { level: 2, name: 'Lora', exact: true })).toBeVisible()
    await showSection(dialog, 'Characters')
    await expect(dialog.locator('.fgd-glyph').first()).toBeVisible()
  })

  test('emoji, icon, symbol and barcode families never enter the gallery; a real monospace family is a Mono entry', async ({ page }) => {
    watch(page, 'designer browsing a text-only type catalogue')
    await page.route('**/api/fonts', route => route.fulfill({ json: {
      fonts: [
        ...loraCatalog.fonts,
        { family: 'JetBrains Mono', category: 'monospace', variants: [400], subsets: ['latin'] },
        { family: 'Noto Color Emoji', category: 'sans-serif', variants: [400], subsets: ['emoji'] },
        { family: 'Material Symbols Rounded', category: 'display', variants: [400], subsets: ['symbols'] },
        { family: 'Libre Barcode 39', category: 'display', variants: [400], subsets: ['latin'] },
      ],
    } }))

    await go(page, '/create/font-gallery')
    // Lora and the monospace family are listed; the emoji, symbol and barcode sets are not.
    await expect(page.locator('.fg-card')).toHaveCount(2)
    await expect.poll(async () => (await page.locator('.fg-card-name').allTextContents()).map(name => name.trim()).sort()).toEqual(['JetBrains Mono', 'Lora'])
    await page.getByRole('button', { name: 'Mono', exact: true }).click()
    await expect(page.locator('.fg-card')).toHaveCount(1)
    await expect(page.locator('.fg-card-name')).toHaveText('JetBrains Mono')
  })

  // Each typeface should show real-world examples, not the same UI examples for
  // each one. These two tests are the browser half of that: the
  // unit suite proves the RULES, this proves a real reader actually sees
  // different examples for different typefaces, in the app, on the catalogue
  // this runner really has.
  //
  // NOTE WHICH CATALOGUE THAT IS. Per the note at the top of this file, the
  // sandboxed runner blocks googleapis.com and `vite preview` does not serve
  // /api/fonts, so these run on the DEGRADED (category-only) path unless a test
  // routes its own. That is the weaker of the two paths and the right one to
  // pin here: if the examples still differ per family with classifications and
  // stroke ABSENT, they differ everywhere.
  test('every face gets the Article and App screen scenes, and only a monospace face gets Code', async ({ page }) => {
    watch(page, 'designer asking what each of these faces looks like in a real screen')
    await page.route('**/api/fonts', route => route.fulfill({ json: {
      fonts: [
        { family: 'Lora', category: 'serif', variants: [400, 500, 700], subsets: ['latin'], popularity: 0 },
        { family: 'Yesteryear', category: 'handwriting', variants: [400], subsets: ['latin'], popularity: 1 },
        { family: 'Roboto Mono', category: 'monospace', variants: [400, 700], subsets: ['latin'], popularity: 2 },
      ],
    } }))

    const sceneTabsFor = async (family) => {
      await page.getByLabel('Search font families').fill(family)
      await expect(page.locator('.fg-card')).toHaveCount(1)
      await page.locator('.fg-card-open').first().click()
      const dialog = page.getByRole('dialog')
      await expect(dialog).toBeVisible()
      await showSection(dialog, 'Examples')
      const tabs = dialog.locator('#fgd-examples').getByRole('tab')
      await expect(tabs.first()).toBeVisible()
      // The Article scene opens first and draws a real heading block in the family.
      await expect(dialog.locator('#fgd-examples .tp-viewport [data-role="heading"]').first()).toBeVisible()
      const names = (await tabs.allTextContents()).map(t => t.replace(/\s*1280\s*$/, '').trim())
      await page.keyboard.press('Escape')
      await expect(dialog).toBeHidden()
      return names
    }

    await go(page, '/create/font-gallery')

    const serif = await sceneTabsFor('Lora')
    const script = await sceneTabsFor('Yesteryear')
    const mono = await sceneTabsFor('Roboto Mono')

    expect(serif.length, `a text serif gets two scenes, got ${serif}`).toBe(2)
    expect(script, 'a script gets the same two scenes').toEqual(serif)
    expect(mono.length, `a monospace face gets one more, got ${mono}`).toBe(3)
    expect(mono.slice(0, 2), 'the first two are shared').toEqual(serif)
    expect(mono[2], 'the extra scene is Code').toMatch(/code/i)
    expect(serif.join(), 'only a monospace face is offered Code').not.toMatch(/code/i)
  })

  test('the fonts-in-use link is offered as a search, not as a promise', async ({ page }) => {
    watch(page, 'designer looking for this face in the wild')
    await go(page, '/create/font-gallery')

    await page.getByLabel('Search font families').fill('Lora')
    await page.locator('.fg-card-open').first().click()
    const dialog = page.getByRole('dialog')
    await showSection(dialog, 'In use')

    // The link lives in the In use section only; the Examples section is the
    // preview frame and carries none.
    const link = dialog.locator('#fgd-inuse .fdx-fiu')
    await expect(link).toBeVisible()
    await expect(dialog.locator('#fgd-examples .fdx-fiu')).toHaveCount(0)

    // WORDED AS A SEARCH. fontsinuse.com has no derivable per-typeface URL, so
    // this can only ever be a query — and a query can come back empty. Verified
    // 2026-09-04 at their Crawl-delay of 10: "Chokokutai" returns HTTP 200
    // reading "No Uses found", with 47 unrelated popular uses still on the page.
    // "See Lora in use" would promise a result set we cannot guarantee, and the
    // miss case does not even look like a miss.
    await expect(link).toContainText('search fontsinuse.com for Lora')
    await expect(link).not.toContainText(/\bin use\b/)
    await expect(link).toHaveAttribute('href', 'https://fontsinuse.com/search?terms=Lora')
    // `terms`, not `q`: ?q= returns a plausible 200 that is the empty-query page.
    await expect(link).not.toHaveAttribute('href', /[?&]q=/)

    // The project's full third-party convention.
    await expect(link).toHaveAttribute('target', '_blank')
    await expect(link).toHaveAttribute('rel', 'noopener noreferrer nofollow')
    await expect(link.locator('.sr-only')).toHaveText('(opens in a new tab)')

    // And the panel says the miss case out loud rather than letting a reader
    // discover it by clicking.
    await expect(dialog.locator('#fgd-inuse .fdx-fiu-note')).toContainText('may return nothing')
  })

  test('the two example sections are separate, adjacent, and read as different kinds of thing', async ({ page }) => {
    // The pop-up shows mockup use cases and real-world applications for each
    // font as two headed sections of one scroll rather than two tabs, and a
    // reader has to be able to tell from the headings which one is invented.
    watch(page, 'designer looking for what this face does in the world')
    await go(page, '/create/font-gallery')
    await page.getByLabel('Search font families').fill('Lora')
    await page.locator('.fg-card-open').first().click()
    const dialog = page.getByRole('dialog')
    await expect(dialog).toBeVisible()

    // No tab strip across the dialog: every part is a heading in the one scroll, in
    // reading order. The only tablist is the preview frame's own scene tabs, inside
    // Examples. "Pairs well with" only appears when the family has pairings, so it is
    // left out of the comparison.
    await showSection(dialog, 'Examples')
    await expect(dialog.locator('#fgd-examples').getByRole('tablist')).toHaveCount(1)
    await expect(dialog.getByRole('tablist'), 'the only tablist is the scene tabs').toHaveCount(1)
    const headings = await dialog.getByRole('heading', { level: 3 }).allTextContents()
    expect(headings.map((s) => s.trim()).filter((s) => s !== 'Pairs well with'))
      .toEqual(['Weights', 'About', 'Characters', 'Examples', 'In use'])

    // The Examples section is full, not empty: a frame with scene tabs and a
    // drawn heading block. Without this control, "the In use section is empty"
    // would be true of a dialog that renders nothing at all.
    await showSection(dialog, 'Examples')
    const examples = dialog.locator('#fgd-examples')
    expect(await examples.getByRole('tab').count(), 'the Examples frame lost its scene tabs').toBeGreaterThan(1)
    await expect(examples.locator('.tp-viewport [data-role="heading"]').first()).toBeVisible()
    await expect(examples.getByRole('group', { name: 'Preview theme' }).getByRole('button', { name: 'Light', exact: true })).toBeVisible()
    await expect(examples.getByRole('group', { name: 'Preview theme' }).getByRole('button', { name: 'Dark', exact: true })).toBeVisible()
    await expect(examples.getByRole('button', { name: 'Show faces', exact: true })).toBeVisible()
    // And it still says outright that these are sample screens, not anyone's work.
    await expect(examples.locator('.fdx-source--lead')).toContainText('not anyone')

    // THE EXAMPLES CARRY NO INVENTED BRAND. The old scenes set the family in made-up
    // companies and documents. Any of these strings back in the dialog means the
    // invented scenes are back.
    const invented = ['Harbour Light', 'The Quarterly', 'Merrivale', 'Invoice 004']
    const text = await dialog.innerText()
    for (const name of invented) {
      expect(text, `the dialog shows invented brand text "${name}"`).not.toContain(name)
    }
  })

  test('the In use section is empty on purpose, and never says the typeface is unused', async ({ page }) => {
    // THE SENTENCE THIS PANEL MUST NOT SAY. An empty tab called "In use" is one
    // careless line from telling a reader that nobody uses this family — a
    // false claim about a real person's work, made from a table this product
    // has never filled in. The empty state is about what WE have cleared.
    watch(page, 'designer opening a tab that has nothing in it yet')
    await go(page, '/create/font-gallery')
    await page.getByLabel('Search font families').fill('Lora')
    await page.locator('.fg-card-open').first().click()
    const dialog = page.getByRole('dialog')
    await showSection(dialog, 'In use')

    const empty = dialog.locator('.fdx-empty')
    await expect(empty).toBeVisible()
    await expect(dialog.locator('.fdx-empty-head')).toHaveText('We have not added any documented uses of Lora yet')
    await expect(empty).toContainText('not a statement about the typeface')
    // The pop-up has sections, not tabs, and the copy says so.
    await expect(empty).toContainText('Plenty of families with nothing in this section are in wide use')
    // The claims it must never make.
    await expect(empty).not.toContainText('No uses of Lora')
    await expect(empty).not.toContainText(/is not used|nobody uses/i)

    // SHIPS NO PLACEHOLDER IMAGE. Not a stock photo, not a grey box with a
    // picture glyph in it — in a panel about a missing picture, that is
    // indistinguishable from an image that failed to load.
    // Scoped to the In use section: the About and Examples sections above it
    // draw their own SVG, and that is not what this check is about.
    expect(await dialog.locator('#fgd-inuse img, #fgd-inuse svg').count(),
      'the empty In-use section drew a placeholder image').toBe(0)
    expect(await dialog.locator('.fdx-use, .fdx-use-img').count(),
      'the empty section rendered a use row with nothing in it').toBe(0)

    // It sends the reader to the section that DOES have something.
    await expect(empty).toContainText('The Examples section above')
  })

  test('the In use section still offers fontsinuse only as a search', async ({ page }) => {
    // Same measured trap as the Examples section: a miss returns HTTP 200 reading
    // "No Uses found" with 47 unrelated popular uses underneath, so the miss
    // case is a page that still looks full. It can only be offered as a query.
    watch(page, 'designer following the off-site link')
    await go(page, '/create/font-gallery')
    await page.getByLabel('Search font families').fill('Lora')
    await page.locator('.fg-card-open').first().click()
    const dialog = page.getByRole('dialog')
    await showSection(dialog, 'In use')

    const link = dialog.locator('.fdx-empty .fdx-fiu')
    await expect(link).toBeVisible()
    await expect(link).toContainText('search fontsinuse.com for Lora')
    await expect(link).toHaveAttribute('href', 'https://fontsinuse.com/search?terms=Lora')
    await expect(link).toHaveAttribute('rel', 'noopener noreferrer nofollow')
    await expect(link).toHaveAttribute('target', '_blank')
    await expect(link.locator('.sr-only')).toHaveText('(opens in a new tab)')
    await expect(dialog.locator('.fdx-empty .fdx-fiu-note')).toContainText('may return nothing')
  })

  test('the specimen pop-up has no tab strip, and Tab keeps a keyboard visitor inside it', async ({ page }) => {
    // The four tabs became sections of one scroll, so the tab roving that used to
    // be pinned here has nothing to drive. What a keyboard-only visitor still
    // needs is that the pop-up is a trap: forward and back, focus never reaches
    // the page behind, and the action bar is part of the loop.
    watch(page, 'keyboard-only visitor walking the specimen pop-up')
    await go(page, '/create/font-gallery')
    await page.getByLabel('Search font families').fill('Lora')
    await page.locator('.fg-card-open').first().click()
    const dialog = page.getByRole('dialog')
    await expect(dialog).toBeVisible()
    // Examples loads late and brings its own two scene tabs; wait for it, then look for tabs anywhere else.
    await expect(dialog.locator('#fgd-examples').getByRole('tab')).toHaveCount(2)
    await expect(dialog.locator('[role="tab"]:not(#fgd-examples [role="tab"])')).toHaveCount(0)

    const inside = () => dialog.evaluate((el) => el.contains(document.activeElement))
    const reached = new Set()
    for (let i = 0; i < 40; i++) {
      await page.keyboard.press('Tab')
      expect(await inside(), `Tab ${i + 1} left the pop-up`).toBe(true)
      reached.add(await page.evaluate(() => document.activeElement.getAttribute('aria-label') || document.activeElement.textContent.trim()))
    }
    expect([...reached], 'Tab never reached the Find a pairing action').toContain('Find a pairing')
    for (let i = 0; i < 6; i++) {
      await page.keyboard.press('Shift+Tab')
      expect(await inside(), `Shift+Tab ${i + 1} left the pop-up`).toBe(true)
    }
  })

  test('a search that matches nothing shows a real empty state with a way out', async ({ page }) => {
    watch(page, 'designer searching for a font that is not there')
    await go(page, '/create/font-gallery')

    await page.getByLabel('Search font families').fill('zzzzzznotafont')
    await expect(page.locator('.fg-empty')).toBeVisible()
    await expect(page.locator('.fg-card')).toHaveCount(0)
    await page.locator('.fg-empty').getByRole('button', { name: 'Clear search' }).click()
    await expect(page.locator('.fg-card').first()).toBeVisible()
  })

  test('the specimen dialog fits the viewport and keeps its actions reachable', async ({ page }) => {
    // The defect this replaces: 1,763px of dialog in a 900px viewport, scrolling
    // the OVERLAY, so every action it offers — Find a pairing, Copy import URL,
    // Compare — was below the fold the moment it opened.
    watch(page, 'designer deciding whether to use this family')
    await page.route('**/api/fonts', route => route.fulfill({ json: { fonts: [{
      family: 'Lora', category: 'serif', variants: [100, 200, 300, 400, 500, 600, 700, 800, 900],
      subsets: ['latin', 'latin-ext', 'cyrillic'], popularity: 0,
    }] } }))

    await go(page, '/create/font-gallery')
    await page.locator('.fg-card-open').first().click()

    const dialog = page.getByRole('dialog')
    await expect(dialog).toBeVisible()

    const viewport = page.viewportSize().height
    const box = await dialog.boundingBox()
    expect(box.height, 'the dialog fits the screen it opened on').toBeLessThanOrEqual(viewport)

    // Every action is on screen WITHOUT scrolling anything.
    for (const name of [/Find a pairing/, /Build a type scale/, /^Compare$/, /Copy import URL/]) {
      const action = dialog.getByRole('button', { name })
      await expect(action).toBeVisible()
      const ab = await action.boundingBox()
      expect(ab.bottom ?? ab.y + ab.height, `${name} is inside the viewport`).toBeLessThanOrEqual(viewport + 1)
      expect(ab.y, `${name} is inside the viewport`).toBeGreaterThanOrEqual(0)
    }

    // The scroll region is what scrolls, not the overlay behind it.
    const overflows = await dialog.locator('.fgd-scroll').evaluate(
      (el) => el.scrollHeight > el.clientHeight,
    )
    expect(overflows, 'a nine-weight family overflows the BODY, which is the scrolling part').toBe(true)
  })

  test('the specimen dialog shows every real weight as words, and the scripts it covers', async ({ page }) => {
    // Replaces two sections that told the reader nothing: six "Ag" tiles, and a
    // "Type scale" block that printed one sentence six times, five of them
    // ellipsised. Also replaces the "1 subset" tag with the script names.
    watch(page, 'designer checking a family has the cuts and the scripts they need')
    await page.route('**/api/fonts', route => route.fulfill({ json: { fonts: [{
      family: 'Lora', category: 'serif', variants: [400, 600, 700],
      subsets: ['latin', 'latin-ext', 'cyrillic'], popularity: 0,
    }] } }))

    await go(page, '/create/font-gallery')
    await fillGalleryPreviewText(page, 'Handgloves')
    await page.locator('.fg-card-open').first().click()

    const dialog = page.getByRole('dialog')
    await expect(dialog).toBeVisible()

    // One line per cut the family actually ships — no more, no fewer.
    const rows = dialog.locator('.fgd-weight')
    await expect(rows).toHaveCount(3)
    await expect(dialog.locator('.fgd-weight-tag')).toHaveText([
      '400 Regular', '600 SemiBold', '700 Bold',
    ])

    // Each line is drawn in its own cut, and set in the reader's own words —
    // which the dialog inherited rather than discarding when it opened.
    const lines = await dialog.locator('.fgd-weight-line').evaluateAll(
      (nodes) => nodes.map((n) => `${n.textContent}:${getComputedStyle(n).fontWeight}`),
    )
    expect(lines).toEqual(['Handgloves:400', 'Handgloves:600', 'Handgloves:700'])

    // Scripts stated, not counted.
    // The names sit in the hero's meta line, after the category and the weight count.
    await expect(dialog.locator('.fgd-meta')).toHaveText(/ · 3 weights · Latin, Latin Extended, Cyrillic$/)
    await expect(dialog.getByText('1 subset')).toHaveCount(0)

    // Editing the words in the dialog re-sets every cut at once.
    await dialog.getByLabel('Preview text').fill('Ampersand')
    await expect(dialog.locator('.fgd-weight-line').first()).toHaveText('Ampersand')
    await expect(dialog.locator('.fgd-weight-line').last()).toHaveText('Ampersand')
  })

  test('the detail dialog is closable from the keyboard and restores focus', async ({ page }) => {
    watch(page, 'keyboard-only visitor')
    await go(page, '/create/font-gallery')

    const card = page.locator('.fg-card-open').first()
    await card.click()
    await expect(page.getByRole('dialog')).toBeVisible()

    await page.keyboard.press('Escape')
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await expect(card).toBeFocused()
    // Background scroll must be handed back, or the page is left unusable.
    await expect.poll(() => page.evaluate(() => document.documentElement.style.overflow + document.body.style.overflow)).toBe('')
  })

  test('rows reserve their metrics so the list never reflows as faces load', async ({ page }) => {
    watch(page, 'designer on a slow connection')
    // The test drives the face arriving itself. Left to the live font service,
    // the rows would be measured in whatever mix of skeletons and faces the
    // network happened to produce, so the same code could pass or fail.
    // Every stylesheet is held shut until the "before" snapshot is taken; the
    // FontFaceSet stub answers "not loaded" until the flag flips.
    await page.addInitScript(() => {
      window.__fontFaceReady = false
      Object.defineProperty(document, 'fonts', {
        configurable: true,
        value: {
          load: async () => window.__fontFaceReady ? [{}] : [],
          check: () => window.__fontFaceReady,
          ready: Promise.resolve(),
        },
      })
    })
    let releaseStylesheets
    const stylesheetGate = new Promise(resolve => { releaseStylesheets = resolve })
    await page.route('https://fonts.googleapis.com/css2**', async route => {
      await stylesheetGate
      await route.fulfill({ contentType: 'text/css', body: '/* registered by the test FontFaceSet */' })
    })

    await go(page, '/create/font-gallery')
    const rows = page.locator('.fg-card')
    await expect(rows.first()).toBeVisible()
    // Precondition: nothing has landed, so this snapshot is every row as a skeleton.
    await expect(page.locator('.fg-card-preview--pending')).toHaveCount(await rows.count())
    await expect(page.locator('.fg-card-sample')).toHaveCount(0)

    // For each row: where it sits, how tall it is, how tall the reserved sample
    // box is, and where the middle of the sample line falls inside that box.
    const measure = () => page.evaluate(() => [...document.querySelectorAll('.fg-card')].map((card) => {
      const row = card.getBoundingClientRect()
      const box = card.querySelector('.fg-card-preview').getBoundingClientRect()
      const line = card.querySelector('.fg-card-preview').firstElementChild.getBoundingClientRect()
      return {
        top: Math.round(row.top + window.scrollY),
        row: Math.round(row.height),
        box: Math.round(box.height),
        middle: line.top + line.height / 2 - box.top,
      }
    }))

    const before = await measure()
    expect(new Set(before.map((r) => r.row)).size, 'every gallery row must be the same reserved height').toBe(1)
    expect(new Set(before.map((r) => r.box)).size, 'every sample box must be the same reserved height').toBe(1)

    // Faces land: the rows in view swap their skeleton for a name in its own
    // face, and the rows below stay as skeletons — a mix of both states.
    await page.evaluate(() => { window.__fontFaceReady = true })
    releaseStylesheets()
    await expect(page.locator('.fg-card-sample').first()).toBeVisible()
    await expect(page.locator('.fg-card-preview--pending').first()).toBeAttached()

    const after = await measure()
    const fixed = (rs) => rs.map(({ top, row, box }) => ({ top, row, box }))
    expect(fixed(after), 'no row may move or change height when a face lands in it').toEqual(fixed(before))
    // The sample line itself differs by state (a skeleton is shorter than a name
    // line), so what must hold is that the box it sits in is fixed and its
    // middle stays on the same line.
    after.forEach((r, i) => {
      expect(
        Math.abs(r.middle - before[i].middle),
        `row ${i}: the sample line must stay centred in its reserved box whichever face is in it`,
      ).toBeLessThanOrEqual(1)
    })
  })

  test('a full-width row spends its width on the typeface, not on empty space', async ({ page }) => {
    // The point of one-per-row. The 2026-09-01 audit found a 790px row whose
    // content was composed for a 435px card, and one column by intent looks
    // exactly like one column by accident unless the row is rebuilt to want the
    // width — so this pins the three lines that do.
    watch(page, 'designer judging a typeface across a full-width row')
    // Two families with very different weight counts — nine against two — so the
    // row that varies most in ladder content is compared against the row that
    // varies least.
    await page.route('**/api/fonts', route => route.fulfill({ json: { fonts: [
      {
        family: 'Lora', category: 'serif', variants: [100, 300, 400, 500, 700, 900],
        subsets: ['latin', 'latin-ext', 'cyrillic', 'vietnamese'], popularity: 0,
      },
      {
        family: 'PT Sans', category: 'sans-serif', variants: [400, 700],
        subsets: ['latin', 'cyrillic'], popularity: 1,
      },
    ] } }))

    await go(page, '/create/font-gallery')
    const row = page.locator('.fg-card').first()
    await expect(row).toBeVisible()

    // The band spans the list edge to edge, and the click target fills the band.
    const rowBox = await row.boundingBox()
    const shot = await page.locator('.fg-card-open').first().boundingBox()
    expect(shot.width, 'the band button fills the band').toBeGreaterThanOrEqual(rowBox.width - 2)
    expect(shot.height, 'the band button fills the band height').toBeGreaterThanOrEqual(rowBox.height - 2)

    // The band holds the name and one meta line: no pangram or weight ladder
    // waits in it, and the meta line names the family's facts.
    await expect(page.locator('.fg-card-name').first()).toHaveText('Lora')
    await expect(page.locator('.fg-card-pangram, .fg-card-weights, .fg-card-reveal')).toHaveCount(0)
    await expect(page.locator('.fg-card-meta').first()).toHaveText('01 · Serif · 6 weights')
  })

  test('a held stylesheet keeps skeletons visible until the face registers, then reveals without FOUT', async ({ page }) => {
    watch(page, 'designer on a font stylesheet that is slow but succeeds')
    await page.addInitScript(() => {
      window.__fontFaceReady = false
      Object.defineProperty(document, 'fonts', {
        configurable: true,
        value: {
          load: async () => window.__fontFaceReady ? [{}] : [],
          check: () => window.__fontFaceReady,
          ready: Promise.resolve(),
        },
      })
    })
    await page.route('**/api/fonts', route => route.fulfill({ json: loraCatalog }))
    let releaseStylesheet
    const stylesheetGate = new Promise(resolve => { releaseStylesheet = resolve })
    await page.route(/https:\/\/fonts\.googleapis\.com\/css2\?family=Lora/, async route => {
      await stylesheetGate
      await route.fulfill({ contentType: 'text/css', body: '/* registered by the test FontFaceSet */' })
    })

    await go(page, '/create/font-gallery')
    const preview = page.locator('.fg-card-preview').first()
    await expect(preview).toHaveClass(/fg-card-preview--pending/)
    await expect(preview.locator('.fg-card-sample')).toHaveCount(0)
    await page.waitForTimeout(300)
    await expect(preview).toHaveClass(/fg-card-preview--pending/)

    await page.evaluate(() => { window.__fontFaceReady = true })
    releaseStylesheet()
    await expect(preview).not.toHaveClass(/fg-card-preview--pending/)
    await expect(preview.locator('.fg-card-sample')).toHaveText('Lora')
  })

  test('a blocked stylesheet reports fallback and a successful retry clears the failure', async ({ page }) => {
    watch(page, 'designer recovering a font after a content blocker is paused')
    await page.addInitScript(() => {
      window.__fontFaceReady = false
      Object.defineProperty(document, 'fonts', {
        configurable: true,
        value: {
          load: async () => window.__fontFaceReady ? [{}] : [],
          check: () => window.__fontFaceReady,
          ready: Promise.resolve(),
        },
      })
    })
    await page.route('**/api/fonts', route => route.fulfill({ json: loraCatalog }))
    let blocked = true
    await page.route('https://fonts.googleapis.com/css2**', route => (
      blocked
        ? route.abort('blockedbyclient')
        : route.fulfill({ contentType: 'text/css', body: '/* retry success */' })
    ))

    await go(page, '/create/font-gallery')
    await page.locator('.fg-card-open').first().click()
    const dialog = page.getByRole('dialog')
    await expect(dialog.locator('.typ-notice')).toContainText('fallback is shown')

    blocked = false
    await page.evaluate(() => { window.__fontFaceReady = true })
    await dialog.getByRole('button', { name: 'Retry this font' }).click()
    await expect(dialog.locator('.typ-notice')).toHaveCount(0)
    await expect(dialog.getByRole('heading', { level: 2, name: 'Lora', exact: true })).toBeVisible()
  })

  test('inconclusive multi-baseline evidence never reveals a fallback specimen as loaded', async ({ page }) => {
    watch(page, 'designer whose browser reports mixed font metrics')
    await installFontEvidenceMock(page, { fontApi: true, mode: 'mixed' })
    await page.route('**/api/fonts', route => route.fulfill({ json: loraCatalog }))
    await page.route(/https:\/\/fonts\.googleapis\.com\/css2\?family=Lora/, route => (
      route.fulfill({ contentType: 'text/css', body: '/* stylesheet settled */' })
    ))

    await go(page, '/create/font-gallery')
    const preview = page.locator('.fg-card-preview').first()
    await expect(preview).toHaveClass(/fg-card-preview--pending/)
    await expect(preview.locator('.fg-card-sample')).toHaveCount(0)
    await page.locator('.fg-card-open').first().click()
    const dialog = page.getByRole('dialog')
    await expect(dialog.locator('.typ-notice')).toContainText('fallback is shown')

    await page.evaluate(() => { window.__fontEvidenceMode = 'loaded' })
    await dialog.getByRole('button', { name: 'Retry this font' }).click()
    await expect(dialog.locator('.typ-notice')).toHaveCount(0)
  })

  test('without document.fonts a settled stylesheet still needs canvas proof and can retry', async ({ page }) => {
    watch(page, 'designer whose browser has no Font Loading API')
    await installFontEvidenceMock(page, { fontApi: false, mode: 'fallback' })
    await page.route('**/api/fonts', route => route.fulfill({ json: loraCatalog }))
    await page.route(/https:\/\/fonts\.googleapis\.com\/css2\?family=Lora/, route => (
      route.fulfill({ contentType: 'text/css', body: '/* binary intentionally missing */' })
    ))

    await go(page, '/create/font-gallery')
    const preview = page.locator('.fg-card-preview').first()
    await expect(preview).toHaveClass(/fg-card-preview--pending/)
    await expect(preview.locator('.fg-card-sample')).toHaveCount(0)
    await page.locator('.fg-card-open').first().click()
    const dialog = page.getByRole('dialog')
    await expect(dialog.locator('.typ-notice')).toContainText('font file did not become usable')

    await page.evaluate(() => { window.__fontEvidenceMode = 'loaded' })
    await dialog.getByRole('button', { name: 'Retry this font' }).click()
    await expect(dialog.locator('.typ-notice')).toHaveCount(0)
  })

  // The tablet band is the narrowest layout that still sets the meta line on one
  // row beside the name. The line is `nowrap`, so it either fits whole or is cut at
  // the band's edge; it must fit whole, and every band must hold the same height.
  test('the meta line is whole in the tablet band', async ({ page }) => {
    watch(page, 'a designer judging typefaces on an iPad')
    await page.setViewportSize({ width: 834, height: 1112 })
    await go(page, '/create/font-gallery')
    await expect(page.locator('.fg-card-meta').first()).toBeVisible()
    await page.evaluate(() => document.fonts.ready).catch(() => {})

    const report = await page.evaluate(() => {
      const cards = [...document.querySelectorAll('.fg-card')]
      const metas = [...document.querySelectorAll('.fg-card-meta')]
      return {
        count: metas.length,
        sample: metas[0].textContent.trim(),
        heights: [...new Set(cards.map((c) => Math.round(c.getBoundingClientRect().height)))],
        clipped: metas.map((m) => ({ text: m.textContent, lost: m.scrollWidth - m.clientWidth })).filter((m) => m.lost > 0),
      }
    })

    expect(report.count, 'the gallery should have bands to measure').toBeGreaterThan(0)
    expect(report.sample, 'the meta line holds rank, category and weights').toMatch(/^\d\d · .+ · \d+ weights?$/)
    expect(report.heights, 'every band must be the same height').toHaveLength(1)
    expect(report.clipped, 'meta lines cut at the band edge').toEqual([])
  })
})

test.describe('typography hand-offs', () => {
  test('a family carries from the gallery into Font Pair and on into the Type Scale', async ({ page }) => {
    watch(page, 'designer building a whole typography system')
    await go(page, '/create/font-gallery')

    await page.getByLabel('Search font families').fill('Merriweather')
    await page.locator('.fg-card-open').first().click()
    await page.getByRole('dialog').getByRole('button', { name: /Find a pairing/ }).click()

    await expect.poll(() => new URL(page.url()).pathname).toBe('/create/font-pair')
    // Never an empty tool: the chosen family arrives as the HEADING, which is
    // the Heading family card. Reading the Heading card by name (not the Body one)
    // is what fails a hand-off that lands in the body slot instead.
    await expect(page.locator('.fpr-fam').filter({ hasText: 'Heading family' }).locator('.fpr-fam-name')).toHaveText('Merriweather')
    await expect(page.locator('.fpr-card')).not.toHaveCount(0)

    // The hand-off lands with the pointer parked over the header's Tools trigger, so the
    // hover menu opens and covers the tool-to-tool strip. Move the pointer off the header and
    // wait for the panel to close, as a person reaching for the strip would.
    await page.mouse.move(5, 500)
    await expect(page.locator('#pnav-mega')).toHaveCount(0)
    await page.getByRole('link', { name: /^Type Scale, scale / }).click()
    await expect.poll(() => new URL(page.url()).pathname).toBe('/create/type-scale')
    await showTypeScaleLadder(page) // the screen opens on Page; the ladder is the Scale view
    // The family shows on first paint, while the catalogue is still loading, but
    // the read is polled so a render after the route change cannot fail it.
    await expect.poll(
      () => page.locator('.tsc-row-text--heading').first().evaluate((el) => getComputedStyle(el).fontFamily),
      { message: 'the heading rows are set in the family carried from Font Pair' },
    ).toContain('Merriweather')
  })

  test('a direct visit to a destination inherits nothing from an earlier hand-off', async ({ page }) => {
    watch(page, 'visitor arriving from a bookmark')
    await go(page, '/create/type-scale')
    // The slot is one-consumption and in-memory only: a fresh load has no draft,
    // so the tool opens on the saved kit rather than someone else's leftovers.
    await showTypeScaleLadder(page)
    await expect(page.locator('.tsc-row')).toHaveCount(5)
    await expect(page.locator('.toast.show')).toHaveCount(0)
  })
})

test.describe('typography tools under a failing font catalogue', () => {
  test('a catalogue source that never answers falls back within the request bound', async ({ page }) => {
    watch(page, 'visitor on a connection that stalls without failing')
    test.setTimeout(45000)
    let sourceStartedAt = null
    let sourceReleased = false
    // The static catalogue is a fast 404 here (base.js), so the proxy is the
    // only source left and its 8s header bound is what ends the wait.
    await page.route('**/api/fonts', async (route) => {
      sourceStartedAt = Date.now()
      await new Promise(resolve => setTimeout(resolve, 14000))
      sourceReleased = true
      await route.abort().catch(() => {})
    })

    await go(page, '/create/font-gallery')
    await expect.poll(() => sourceStartedAt).not.toBeNull()
    await expect(page.locator('.typ-notice')).toContainText('bundled list', { timeout: 11000 })
    expect(sourceReleased, 'the request bound must beat the deliberately held upstream').toBe(false)
    expect(
      Date.now() - sourceStartedAt,
      'the stalled source must fall back well before the 14s upstream release',
    ).toBeLessThan(11000)
    await expect(page.locator('.fg-card').first()).toBeVisible()
  })

  test('a blocked catalogue degrades visibly and still lets the tools work', async ({ page }) => {
    watch(page, 'visitor behind a content blocker')
    await go(page, '/create/font-gallery')

    // The sandbox blocks googleapis.com, so this is the real fallback path.
    const notice = page.locator('.typ-notice')
    await expect(notice).toBeVisible()
    await expect(notice).toContainText('bundled list')
    await expect(notice.getByRole('button', { name: /Try the full catalogue again/ })).toBeEnabled()

    // Degraded, not broken: the grid, the filters and the specimen all work.
    await expect(page.locator('.fg-card').first()).toBeVisible()
    await page.locator('.fg-card-open').first().click()
    await expect(page.getByRole('dialog')).toBeVisible()
  })

  test('going offline is reported without losing the workbench', async ({ page, context }) => {
    watch(page, 'visitor whose connection drops mid-session')
    await go(page, '/create/type-scale')
    await showTypeScaleLadder(page)

    await context.setOffline(true)
    await page.evaluate(() => window.dispatchEvent(new Event('offline')))
    await expect(page.locator('.typ-notice')).toContainText('offline')

    // The scale is pure maths — it must keep responding with the network gone.
    await chooseMenuOption(page, page.getByLabel('Scale ratio'), '1.5')
    // 15 x 1.5^4 = 75.94 at the opening base of 15.
    await expect(page.locator('.tsc-row').first().locator('.tsc-row-num')).toHaveText(/^75\.94 \//)

    await context.setOffline(false)
    await page.evaluate(() => window.dispatchEvent(new Event('online')))
    await expect(page.locator('.tsc-row').first()).toBeVisible()
  })
})

// ── Choosing a family is BROWSABLE, not recall-and-type ──────────────────────
// Picking a pair used to expect you to remember and type font names. The cause
// was structural rather than cosmetic: the picker
// was a native <select>, and a <select> renders every option in the UI font, so
// there was no arrangement of it that could show a face. These tests pin the
// property that fixes it — you can SEE what you are choosing — plus the
// keyboard contract the <select> used to give for free.
test.describe('the font picker is browsable', () => {
  test('a designer picks a heading face by looking at specimens', async ({ page }) => {
    watch(page, 'designer choosing a heading face')
    await go(page, '/fontpairs')

    const trigger = page.getByRole('button', { name: 'Browse heading family' })
    await expect(trigger).toBeVisible()
    await trigger.click()

    const dialog = page.getByRole('dialog')
    await expect(dialog).toBeVisible()
    await expect(dialog).toHaveAttribute('aria-modal', 'true')

    // THE POINT OF THE WHOLE CHANGE: each tile renders in its OWN family, so
    // the grid shows faces rather than a list of names in one font. A <select>
    // could never satisfy this, which is why it had to go.
    const families = await dialog.locator('.fbd-sample').evaluateAll(
      (nodes) => nodes.slice(0, 6).map((n) => getComputedStyle(n).fontFamily),
    )
    expect(families.length).toBeGreaterThan(3)
    expect(new Set(families).size, 'each specimen tile renders in its own family').toBeGreaterThan(1)

    // Search narrows, and picking a tile closes the dialog and applies the face.
    await dialog.getByLabel('Search font families').fill('Lora')
    const tile = dialog.locator('.fbd-card', { hasText: 'Lora' }).first()
    await expect(tile).toBeVisible()
    await tile.locator('.fbd-tile').click()

    await expect(page.getByRole('dialog')).toHaveCount(0)
    await expect(page.locator('.fpr-fam').first().locator('.fpr-fam-name')).toHaveText('Lora')
  })

  test('no specimen is trimmed to fit, at either end of the column range', async ({ page }) => {
    // #font-picker-shows-handgloves. The specimen IS the comparison surface, so
    // a trimmed one is the fault the tile geometry exists to prevent — the
    // stylesheet says exactly that. specimenSizeCqw used to budget its lines
    // with Math.ceil(chars / lines), which is a perfectly BALANCED split, and
    // browsers fill greedily and break at spaces instead. "Plus Jakarta Sans"
    // at a 9-character budget is "Plus" / "Jakarta" / "Sans" — three lines
    // inside a two-line clamp, silently trimmed.
    //
    // Four of the 84 bundled families are in that state, which is why this can
    // be measured here at all: the catalogue this build serves contains the
    // defect. Measured as CLIPPING rather than as arithmetic — scrollHeight
    // against clientHeight on the real box — because the arithmetic is what was
    // wrong, and a test written in the same model could not see it.
    watch(page, 'designer scanning the whole family grid')

    // TWO THINGS THIS TEST HAS TO ARRANGE, and both were found by measuring
    // rather than by reasoning.
    //
    // 1. THE BUNDLED CATALOGUE CANNOT SHOW THE DEFECT. This build serves the
    //    84-family fallback list; its longest name is 19 characters, and at the
    //    30px ceiling both the old size and the new one fit two lines, so a
    //    sweep of it stays green either way. Verified by mutation: reverting
    //    specimenSizeCqw leaves a bundled-only sweep passing. So the real
    //    catalogue's long tail is seeded into the cache the app already reads
    //    (googleFonts.js, 'vs-gf-catalog').
    //
    // 2. THE FACE HAS TO BE THE WORST-CASE ONE. Webfonts do not load here, so a
    //    'sans-serif' family renders in the platform sans at roughly 0.50em per
    //    character — narrower than the 0.60em the sizing is calibrated against,
    //    and wide enough to absorb the balanced split's over-run. Measured, at
    //    1440: "Noto Sans Inscriptional Parthian" is TWO lines under both
    //    formulas in the platform sans, and THREE under the old one in the
    //    platform monospace, which is exactly 0.60em. Seeding the long tail as
    //    monospace makes the fallback face the worst case the arithmetic claims
    //    to survive, rather than a comfortable middle one. This is the whole
    //    reason the defect shipped: it is invisible on most faces.
    const BUNDLED = ['Roboto Condensed', 'Shadows Into Light', 'Barlow Condensed', 'Plus Jakarta Sans']
    const LONG_TAIL = [
      // The first two are the only names in the live catalogue the 13px floor
      // pushes onto a third line at the narrowest shipped column.
      'Noto Sans Inscriptional Parthian', 'Noto Sans Inscriptional Pahlavi',
      'Noto Sans Anatolian Hieroglyphs', 'Noto Serif Khitan Small Script',
      'Alumni Sans Collegiate One', 'Atkinson Hyperlegible Mono',
      'Encode Sans Semi Condensed', 'IBM Plex Sans Condensed',
      // Controls: a short name, and the longest unbreakable word in the
      // catalogue, which has no space to wrap on.
      'Abel', 'UnifrakturMaguntia',
    ]
    const CATALOGUE = [...BUNDLED, ...LONG_TAIL]
    await page.addInitScript(([bundled, longTail]) => {
      try {
        localStorage.setItem('vs-gf-catalog', JSON.stringify({
          t: Date.now(),
          fonts: [
            ...bundled.map((family) => ({ family, category: 'sans-serif', variants: [400, 700], subsets: ['latin'] })),
            ...longTail.map((family) => ({ family, category: 'monospace', variants: [400, 700], subsets: ['latin'] })),
          ],
        }))
      } catch { /* private mode */ }
    }, [BUNDLED, LONG_TAIL])

    for (const width of [390, 1440]) {
      await page.setViewportSize({ width, height: 900 })
      await go(page, '/fontpairs')
      // From 768 the Browse button is on the heading card; on a phone it is in the
      // heading family sheet, opened from the dock's Heading pill.
      if (width < 768) await page.locator('.fpr-dock .fpr-pill').first().click()
      const trigger = page.getByRole('button', { name: 'Browse heading family' })
      await expect(trigger).toBeVisible()
      await trigger.click()
      const dialog = page.getByRole('dialog').filter({ has: page.getByLabel('Search font families') })
      await expect(dialog).toBeVisible()
      await expect(dialog.locator('.fbd-sample').first()).toBeVisible()

      // HOW MANY LINES THE NAME REALLY TAKES, measured by lifting the clamp and
      // reading the block height back. scrollHeight is the wrong instrument
      // here and quietly lies: a cursive face's ascenders and descenders
      // overflow a 1.15 line box, so "Shadows Into Light" reports 38px of
      // scroll inside a 35px single line and looks truncated when it is not.
      // Line boxes are what the clamp counts, so line boxes are what to count.
      const measure = (scope) => scope.locator('.fbd-sample').evaluateAll((nodes) => nodes.map((n) => {
        const cs = getComputedStyle(n)
        const lh = parseFloat(cs.lineHeight)
        const clamp = Number(cs.webkitLineClamp) || Number(cs.lineClamp) || 0
        const prev = { clamp: n.style.webkitLineClamp, display: n.style.display, overflow: n.style.overflow }
        n.style.webkitLineClamp = 'unset'
        n.style.display = 'block'
        n.style.overflow = 'visible'
        const lines = Math.max(1, Math.round(n.getBoundingClientRect().height / lh))
        n.style.webkitLineClamp = prev.clamp
        n.style.display = prev.display
        n.style.overflow = prev.overflow
        return {
          name: (n.textContent || '').trim(),
          lines,
          clamp,
          clipped: lines > clamp,
          overflowing: n.scrollWidth > n.clientWidth + 1,
          px: parseFloat(cs.fontSize),
          box: n.clientWidth,
        }
      }))

      const seen = await measure(dialog)

      // POSITIVE CONTROL, and it comes first. The grid renders a page of the
      // catalogue rather than all of it, so every seeded family is searched for
      // by name — without this the sweep is a clean pass over whichever short
      // names happened to be on screen, which were never in question.
      const search = dialog.getByLabel('Search font families')
      for (const family of CATALOGUE) {
        await search.fill(family)
        const card = dialog.locator('.fbd-card', { hasText: family }).first()
        await expect(card, `@${width}: ${family} is not reachable in the grid, so this test measured`
          + ' nothing that the old formula got wrong').toBeVisible()
        const [hit] = await measure(card)
        expect(hit, `@${width}: no specimen inside the ${family} card`).toBeTruthy()
        // WITHIN THE TWO LINES THE HELPER BUDGETED, not merely within the
        // three-line clamp. The clamp is three so that the two catalogue names
        // the 13px floor forces onto a third line are not trimmed; nothing that
        // fits its own budget should ever need it. A budget that stopped
        // solving the real wrap shows up here as a third line long before it
        // shows up as a trim, which is what makes this the earlier signal.
        //
        // One line is a pass: at 390 the dialog gives a single column ~265px
        // wide and the 30px ceiling lets "Roboto Condensed" sit on one line
        // there. The claim is a ceiling on lines, not a fixed number of them.
        expect(hit.lines,
          `@${width}: the ${family} specimen wraps to ${hit.lines} lines at ${hit.px}px`
          + ` in a ${hit.box}px box - the line budget is not solving the wrap the browser performs`)
          .toBeLessThanOrEqual(2)
        seen.push(hit)
      }
      await search.fill('')

      const clipped = seen.filter((s) => s.clipped || s.overflowing)
      expect(clipped.map((s) => `${s.name} ${s.lines} lines in a ${s.clamp}-line clamp @${s.px}px`),
        `@${width}: these specimens are trimmed or overflow their tile`).toEqual([])

      // Close what is open before the next width: an open sheet holds a history
      // entry on a phone, and widening the window hands it back mid-load.
      while (await page.getByRole('dialog').count()) {
        await page.keyboard.press('Escape')
        await page.waitForTimeout(400)
      }

      // And the specimen is still SET at a readable size rather than shrunk to
      // fit — the other way this could go green.
      const tiny = seen.filter((s) => s.px < 13)
      expect(tiny.map((s) => `${s.name} at ${s.px}px`),
        `@${width}: a specimen fell below the 13px clamp floor`).toEqual([])
    }
  })

  test('the picker dialog carries the same four tabs, In use included', async ({ page }) => {
    // Two dialogs show this dossier and they have drifted once before. The tab
    // is wired into both, so it is checked in both — a component that exists
    // is not a component that is mounted.
    watch(page, 'designer inspecting a face from inside the picker')
    await go(page, '/fontpairs')
    await page.getByRole('button', { name: 'Browse heading family' }).click()
    const dialog = page.getByRole('dialog')
    await expect(dialog).toBeVisible()
    await dialog.getByLabel('Search font families').fill('Lora')
    // The info button is always painted in the card's foot (188 pins that), so
    // it is reached without hovering the card first.
    const card = dialog.locator('.fbd-card', { hasText: 'Lora' }).first()
    await expect(card).toBeVisible()
    await dialog.getByRole('button', { name: /^About Lora/ }).first().click()

    const tabs = await dialog.locator('[role="tab"]').allTextContents()
    expect(tabs.map((s) => s.trim())).toEqual(['Specimen', 'About', 'Examples', 'In use'])
    await dialog.getByRole('tab', { name: 'In use' }).click()
    await expect(dialog.locator('.fdx-empty-head')).toHaveText('We have not added any documented uses of Lora yet')
    expect(await dialog.locator('.fdx-panel img').count(),
      'the picker dialog drew a placeholder image').toBe(0)
  })

  test('the browser closes from the keyboard and hands focus back', async ({ page }) => {
    watch(page, 'keyboard-only visitor choosing a face')
    await go(page, '/typescale')

    const trigger = page.locator('.typ-picker-trigger').first()
    await trigger.click()
    await expect(page.getByRole('dialog')).toBeVisible()

    await page.keyboard.press('Escape')
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await expect(trigger).toBeFocused()
    // Background scroll must be handed back, or the page is left unusable.
    await expect.poll(() => page.evaluate(() => document.documentElement.style.overflow + document.body.style.overflow)).toBe('')
  })

  test('the family card shows the current family in that family', async ({ page }) => {
    watch(page, 'designer glancing at the current selection')
    await go(page, '/fontpairs')

    // Font Pair's family card is a preview, not a label: the name is set in the
    // family it names, for both the heading and the body card.
    for (const card of await page.locator('.fpr-fam').all()) {
      const name = card.locator('.fpr-fam-name')
      const shown = await name.innerText()
      const stack = await name.evaluate((n) => getComputedStyle(n).fontFamily)
      expect(stack.toLowerCase(), `${shown} is not set in itself`).toContain(shown.toLowerCase())
    }
  })

  test('the Type Scale trigger shows the current family in that family', async ({ page }) => {
    watch(page, 'designer glancing at the current selection')
    await go(page, '/typescale')

    // The trigger is a preview, not a label: its specimen must resolve to the
    // selected family and not to the UI font.
    const face = page.locator('.typ-picker-face').first()
    const named = await page.locator('.typ-picker-name').first().innerText()
    const stack = await face.evaluate((n) => getComputedStyle(n).fontFamily)
    expect(stack.toLowerCase()).toContain(named.toLowerCase())
  })
})

test('coarse-pointer typography controls expose 44px hit targets', async ({ browser }) => {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  })
  const page = await context.newPage()
  watch(page, 'mobile designer using touch controls')
  const expectTarget = async (locator, label) => {
    const box = await locator.boundingBox()
    expect(box, `${label} should have a rendered box`).not.toBeNull()
    // Layout can land a 44px box a few hundred-thousandths short (43.99997) when its
    // position is fractional, so the size is read to the hundredth of a pixel.
    const px = (n) => Math.round(n * 100) / 100
    expect(px(box.width), `${label} width`).toBeGreaterThanOrEqual(44)
    expect(px(box.height), `${label} height`).toBeGreaterThanOrEqual(44)
  }

  await go(page, '/create/font-gallery')
  await expect(page.locator('.fg-card').first()).toBeVisible()
  await expectTarget(page.locator('.fg-card-compare').first(), 'Font Gallery compare')
  // The Filters sheet repeats the chip row's categories, each with its family count.
  await page.getByRole('button', { name: 'Filters', exact: true }).click()
  const sheet = page.getByRole('dialog', { name: 'Filters' })
  await expectTarget(sheet.getByRole('button', { name: /^All \d/ }), 'Font Gallery filter')
  await page.keyboard.press('Escape')
  await expect(sheet).toBeHidden()
  // The phone tray stands on the tab bar once two fonts are picked.
  await page.locator('.fg-card-compare').nth(0).click()
  await page.locator('.fg-card-compare').nth(1).click()
  // The tray's first button is Clear; Compare N follows once two are picked.
  await expectTarget(page.locator('.fg-compare-tray .fg-more-btn').first(), 'Font Gallery tray Clear')
  await expectTarget(page.locator('.fg-compare-tray .fg-dock-ink'), 'Font Gallery tray Compare')

  await go(page, '/create/font-pair')
  // On a phone the suggestion cards are in the Body family sheet the dock's Body pill opens.
  await page.locator('.fpr-dock .fpr-pill').nth(1).click()
  await expect(page.locator('.fpr-sheet .fpr-card').first()).toBeVisible()
  await expectTarget(page.locator('.fpr-sheet .fpr-card-apply').first(), 'Font Pair apply')

  await go(page, '/create/type-scale')
  // The phone has no view tabs: the width segment is the top of the one scroll.
  await expect(page.getByRole('tab')).toHaveCount(0)
  await expect(page.locator('#tsc-width')).toBeVisible()
  // The dock's scale trigger and Save are touch targets too.
  await expectTarget(page.locator('.tl-dock .tsc-dock-ratio'), 'Type Scale dock trigger')
  await expectTarget(page.locator('.tl-dock').getByRole('button', { name: 'Save to a project' }), 'Type Scale dock Save')
  await expectTarget(page.locator('#tsc-width button[aria-pressed="true"]'), 'Type Scale width')
  await context.close()
})
