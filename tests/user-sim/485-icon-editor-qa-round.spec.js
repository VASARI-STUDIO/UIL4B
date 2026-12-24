// ICON EDITOR QA ROUND: the Pro picture for a line style, one feature per prompt, Custom at 390, Escape in the
// size field, the toast clear of the save sheet, Undo and tap size on Clear, one export size, and an honest search.
//
// HOW TO SEE EACH FAIL (src/pages/IconLibrary.jsx unless named):
//   isLineKey is false in tryPro (pair drawn as the whole icon)     -> "line style prompt: both sides draw ends and corners"
//   pickEndsCorners goes back to lineTryKey(lineStyleOf(...)?.id)    -> "a mixed pair that equals Crisp"
//   customPrompts goes back to customOpensProPrompt(...)             -> "free at 390: Custom opens the Pro prompt"
//   onSizeKey Escape only handles `sizeText !== String(size)`         -> "Escape in the Custom size field"
//   drop the onKeyDown on .ied-wcustom                               -> "Escape in the custom weight fields"
//   drop the stopPropagation in the textarea's Escape handler        -> "Escape in the paste box"
//   delete the `body:has(.ied-spn) .toast` rule (icon-editor.css)     -> "the toast stays clear of the save sheet"
//   handleClearRecents drops its toast action                         -> "Clear all recently copied can be undone"
//   .ig-rail-clear loses min-height (library.css)                     -> "both Clear buttons are tall enough"
//   the paste note asks for Pro to save                                -> "a Free account pastes an icon and saves it"
//   the stage caption reads `size` instead of exportPx                -> "the stage caption and the file chip agree"
//   `copied` stops comparing copiedMark.out with serializedOutput      -> "Copied! clears when the settings change"
//   the two setIcons([]) lines in doSearch are removed                -> "a search with no match never shows the last results"
import { test, expect } from './base.js'
import { ICONIFY_STUB_HEADER } from './iconify-stub.js'
import { go, signIn, watch } from './helpers.js'

const PERSONA = 'someone tuning an icon in the editor'

async function openEditor(browser, { plan = null, width = 1440, height = 900, touch = false } = {}) {
  const ctx = await browser.newContext({
    colorScheme: 'dark', viewport: { width, height }, ...(touch ? { hasTouch: true, isMobile: true } : {}),
    permissions: ['clipboard-read', 'clipboard-write'],
  })
  const page = await ctx.newPage()
  watch(page, PERSONA)
  if (plan) await signIn(page, { plan, projects: 1 })
  await go(page, '/create/icons')
  const cell = page.locator('.ig .ic').first()
  await expect(cell).toBeVisible({ timeout: 20_000 })
  await cell.click()
  await expect(page.locator('.ied-ground')).toBeVisible({ timeout: 20_000 })
  await expect(page.locator('.ied-cell-s[data-s="16"]')).toBeVisible({ timeout: 20_000 })
  return { ctx, page }
}

const sizeGroup = (page) => page.getByRole('radiogroup', { name: 'Export size' })
const svgText = (page, src) => page.evaluate(async (s) => (await fetch(s)).text(), src)

test('line style prompt: both sides draw ends and corners, and they differ', async ({ browser }) => {
  const { ctx, page } = await openEditor(browser)
  await page.getByRole('radiogroup', { name: 'Line style' }).getByRole('radio', { name: /^Sharp/ }).click()
  await expect(page.getByRole('dialog', { name: 'The Sharp line style is Pro', exact: true })).toBeVisible()
  const imgs = page.locator('.pg-pair-art img')
  await expect(imgs).toHaveCount(2)
  const [mine, pro] = [await svgText(page, await imgs.nth(0).getAttribute('src')), await svgText(page, await imgs.nth(1).getAttribute('src'))]
  expect(mine, 'your style draws round ends and corners').toContain('stroke-linecap="round"')
  expect(mine).toContain('stroke-linejoin="round"')
  expect(pro, 'the Pro style draws Sharp: square ends, mitred corners').toContain('stroke-linecap="square"')
  expect(pro).toContain('stroke-linejoin="miter"')
  // A heavy stroke on a sizeable drawing, so the ends and corners read.
  expect(Number((pro.match(/stroke-width="([\d.]+)"/) || [])[1])).toBeGreaterThanOrEqual(4)
  await ctx.close()
})

test('a mixed pair that equals Crisp: heading, body and picture name custom ends and corners', async ({ browser }) => {
  const { ctx, page } = await openEditor(browser)
  await page.getByRole('button', { name: /^Ends and corners/ }).click()
  await page.getByRole('radiogroup', { name: 'Ends across, corners down' }).getByRole('radio', { name: 'Flat ends, bevel corners, Pro' }).click()
  const dialog = page.getByRole('dialog', { name: 'Custom ends and corners are Pro', exact: true })
  await expect(dialog).toBeVisible()
  await expect(dialog, 'the body names the same feature').toContainText('custom ends and corners')
  await expect(dialog.locator('.vz-ends')).toBeVisible()
  await expect(page.getByRole('dialog', { name: /Crisp/ })).toHaveCount(0)
  await ctx.close()
})

test('free at 390: Custom opens the Pro prompt, not the field', async ({ browser }) => {
  const { ctx, page } = await openEditor(browser, { plan: 'free', width: 390, height: 844 })
  await sizeGroup(page).getByRole('radio', { name: /^Custom/ }).click()
  await expect(page.getByRole('dialog', { name: 'Custom export sizes are Pro', exact: true })).toBeVisible()
  await expect(page.getByRole('textbox', { name: 'Custom size' })).toHaveCount(0)
  await ctx.close()
})

test('Escape in the custom weight fields keeps the editor open and returns to Weight', async ({ browser }) => {
  const { ctx, page } = await openEditor(browser, { plan: 'pro' })
  await page.getByRole('radiogroup', { name: 'Weight' }).getByRole('radio', { name: 'Custom' }).click()
  for (const control of [page.getByRole('textbox', { name: 'Stroke width in pixels' }), page.getByRole('slider', { name: 'Stroke width' })]) {
    await control.focus()
    await control.press('Escape')
    await expect(page.locator('.ied-ground'), 'the editor is still open').toBeVisible()
    await expect(page.getByRole('radiogroup', { name: 'Weight' }).getByRole('radio', { name: 'Custom' })).toBeFocused()
  }
  await page.keyboard.press('Escape')
  await expect(page.locator('.ied-ground'), 'Escape from the Weight control closes the editor as everywhere else').toHaveCount(0)
  await ctx.close()
})

test('Escape in the Custom size field cancels the edit and keeps the editor open', async ({ browser }) => {
  const { ctx, page } = await openEditor(browser, { plan: 'pro' })
  await sizeGroup(page).getByRole('radio', { name: /^Custom/ }).click()
  const field = page.getByRole('textbox', { name: 'Custom size' })
  await expect(field).toBeVisible()
  const before = await field.inputValue()
  await field.fill('77')
  await field.press('Escape')
  await expect(page.locator('.ied-ground'), 'the editor is still open').toBeVisible()
  await expect(sizeGroup(page).getByRole('radio', { name: /^Custom/ })).toBeVisible()
  await expect(field).toHaveValue(before)
  // With nothing to revert, Escape still keeps the editor open.
  await field.focus()
  await field.press('Escape')
  await expect(page.locator('.ied-ground')).toBeVisible()
  // The next Escape, from outside the field, closes it as everywhere else.
  await page.keyboard.press('Escape')
  await expect(page.locator('.ied-ground')).toHaveCount(0)
  await ctx.close()
})

test('Escape in the paste box leaves the box and keeps the editor open', async ({ browser }) => {
  const ctx = await browser.newContext({ colorScheme: 'dark', viewport: { width: 1440, height: 900 } })
  const page = await ctx.newPage()
  watch(page, PERSONA)
  await signIn(page, { plan: 'pro' })
  await go(page, '/create/icons')
  await page.getByRole('button', { name: /My icons/i }).first().click()
  await page.getByRole('button', { name: 'Add icon' }).first().click()
  const box = page.getByRole('textbox', { name: 'SVG markup' })
  await expect(box).toBeVisible()
  await box.fill('<svg viewBox="0 0 24 24"></svg>')
  await box.press('Escape')
  await expect(box, 'the pasted markup is kept').toHaveValue('<svg viewBox="0 0 24 24"></svg>')
  await expect(box).toBeVisible()
  await ctx.close()
})

test('a Free account pastes an icon and saves it, and the paste box says so', async ({ browser }) => {
  const ctx = await browser.newContext({ colorScheme: 'dark', viewport: { width: 1440, height: 900 } })
  const page = await ctx.newPage()
  watch(page, PERSONA)
  await signIn(page, { plan: 'free', projects: 1 })
  await go(page, '/create/icons')
  await page.getByRole('button', { name: /My icons/i }).first().click()
  await page.getByRole('button', { name: 'Add icon' }).first().click()
  const box = page.getByRole('textbox', { name: 'SVG markup' })
  await expect(box).toBeVisible()
  // Saving is free up to the project's icon limit, so the note may not ask for Pro.
  const note = page.locator('.ied-paste .ied-note')
  await expect(note).toContainText('save it to a project')
  await expect(note).not.toContainText(/\bPro\b/)
  await box.fill('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 12h16"/></svg>')
  await page.getByRole('button', { name: 'Add to stage', exact: true }).click()
  await page.getByRole('button', { name: 'Save to project', exact: true }).click()
  await page.locator('.ied-spn .ied-pj').first().click()
  await expect(page.locator('.ied-spn'), 'the save went through').toHaveCount(0)
  await expect(page.getByRole('dialog', { name: /Pro/ }), 'no upgrade prompt').toHaveCount(0)
  await expect.poll(() => page.evaluate(() => Object.values(localStorage).filter((v) => v.includes('M4 12h16')).length), { message: 'the icon was not stored' }).toBeGreaterThan(0)
  await ctx.close()
})

test('at 390 the toast stays clear of the save sheet', async ({ browser }) => {
  const { ctx, page } = await openEditor(browser, { plan: 'free', width: 390, height: 844, touch: true })
  await page.getByRole('button', { name: 'Copy SVG' }).click()
  await page.locator('#ied-save').click()
  await expect(page.locator('.ied-spn')).toBeVisible()
  const row = page.locator('.ied-newp').first()
  await expect(row).toBeVisible()
  const hidden = await page.evaluate(() => {
    const t = document.querySelector('.toast')
    if (!t) return true
    const cs = getComputedStyle(t)
    return cs.visibility === 'hidden' || Number(cs.opacity) === 0
  })
  expect(hidden, 'the toast is not drawn over the sheet').toBe(true)
  await ctx.close()
})

async function seedMyIcons(page) {
  await page.evaluate(() => {
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 12h16"/></svg>'
    const rec = (n) => ({ key: `vs-custom-icons:${n}`, ts: n, base: 'icon', iteration: n, name: `Custom (icon ${n})`, projectId: 'p', pack: null, cdn: false, svg, color: '', size: 24, stroke: 2, cap: 'round', join: 'round', isStroke: true, colored: false })
    localStorage.setItem('vs-custom-icons', JSON.stringify([rec(1), rec(2)]))
    const recent = (n) => ({ key: `local:r${n}`, action: 'copy', ts: n, cdn: false, name: `r${n}`, d: 'M4 12h16', filled: false })
    localStorage.setItem('vs-recent-icons', JSON.stringify([recent(1), recent(2), recent(3)]))
  })
}

test('Clear all recently copied can be undone', async ({ browser }) => {
  const ctx = await browser.newContext({ colorScheme: 'dark', viewport: { width: 1440, height: 900 } })
  const page = await ctx.newPage()
  watch(page, PERSONA)
  await signIn(page, { plan: 'pro' })
  await go(page, '/create/icons')
  await seedMyIcons(page)
  await page.reload() // the page reads its recents once at load
  await page.getByRole('button', { name: /My icons/i }).first().click()
  await expect(page.getByRole('heading', { name: 'Recently copied' })).toBeVisible()
  await page.getByRole('button', { name: 'Clear all recently copied icons' }).click()
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('vs-recent-icons') || '[]').length)).toBe(0)
  await page.getByRole('button', { name: 'Undo' }).click()
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('vs-recent-icons') || '[]').length), 'Undo put the list back').toBe(3)
  await ctx.close()
})

for (const [label, touch, min] of [['desktop', false, 24], ['touch', true, 44]]) {
  test(`both Clear buttons are tall enough (${label}: ${min}px)`, async ({ browser }) => {
    const ctx = await browser.newContext({
      colorScheme: 'dark', viewport: touch ? { width: 390, height: 844 } : { width: 1440, height: 900 },
      ...(touch ? { hasTouch: true, isMobile: true } : {}),
    })
    const page = await ctx.newPage()
    watch(page, PERSONA)
    await signIn(page, { plan: 'pro' })
    await go(page, '/create/icons')
    await seedMyIcons(page)
    await page.reload() // the page reads its recents once at load
    await page.getByRole('button', { name: /My icons/i }).first().click()
    for (const name of ['Clear all saved icons', 'Clear all recently copied icons']) {
      const box = await page.getByRole('button', { name }).boundingBox()
      expect(box?.height ?? 0, name).toBeGreaterThanOrEqual(min)
    }
    await ctx.close()
  })
}

test('the stage caption and the file chip agree on one export size', async ({ browser }) => {
  const { ctx, page } = await openEditor(browser, { plan: 'pro' })
  await page.getByRole('button', { name: 'Download formats', exact: true }).click()
  await page.getByRole('menuitemradio').filter({ hasText: /^PNG 48px/ }).click()
  await expect(page.locator('.ied-fchip')).toHaveAttribute('title', /-48px\.png$/)
  await expect(page.locator('.ied-cap'), 'the caption names the PNG size, not the export size').toContainText('The 2x PNG exports at 48px')
  await ctx.close()
})

test('Copied! clears when the settings change', async ({ browser }) => {
  const { ctx, page } = await openEditor(browser)
  await page.getByRole('button', { name: 'Copy SVG' }).click()
  await expect(page.getByRole('button', { name: /Copied!/ })).toBeVisible()
  await sizeGroup(page).locator('.ied-cell-s[data-s="32"]').click()
  await expect(page.getByRole('button', { name: 'Copy SVG' }), 'the old confirmation is gone').toBeVisible()
  await ctx.close()
})

test('a search with no match never shows the last results while it waits', async ({ browser }) => {
  const ctx = await browser.newContext({ colorScheme: 'dark', viewport: { width: 1440, height: 900 } })
  const page = await ctx.newPage()
  watch(page, PERSONA)
  await go(page, '/create/icons')
  const input = page.locator('.lbry-search input').first()
  await expect(page.locator('.ig .ic').first()).toBeVisible({ timeout: 20_000 })
  await input.fill('arrow')
  await expect(page.locator('.ig .ic:not(.ig-skel)').first()).toBeVisible({ timeout: 20_000 })
  // The next answer is slow and empty.
  await page.route((u) => u.pathname.endsWith('/search'), async (route) => {
    await new Promise((r) => setTimeout(r, 2000))
    // Stamped as a stub answer, so the suite's Iconify audit counts it as served, not as a network call.
    await route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*', [ICONIFY_STUB_HEADER]: '1' }, body: JSON.stringify({ icons: [], total: 0 }) }).catch(() => {})
  })
  await input.fill('zzqxkwvv')
  await page.waitForTimeout(900)
  await expect(page.locator('.ig .ic:not(.ig-skel)'), 'the old results are gone while the new words load').toHaveCount(0)
  await expect(page.locator('.pl-empty')).toContainText('No icons match', { timeout: 15_000 })
  await ctx.close()
})
