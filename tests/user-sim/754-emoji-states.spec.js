// The Emoji library's small states: a search after opening an emoji, nothing found, the skin
// tones on a phone, the category list, the tile menu and the chosen art style.
//
// MUTATIONS (each should turn the named test red):
//   - in requestIndex (EmojiLibrary.jsx) return early when the index is loaded   -> "after opening an emoji"
//   - drop `action` or `onClear` from the empty state                            -> "nothing found"
//   - delete the phone rules for .emoji-tone-pop (icon-emoji-library.css)        -> "take the category row's place"
//   - delete the start-aligned .lbry-filtermenu rule                             -> "hangs from its own button"
//   - place the tile menu at the pointer again (useEmojiTileMenu.jsx)            -> "names the emoji"
//   - draw the chosen ring inside the tile again                                 -> "ring"
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'

const box = (l) => l.evaluate((el) => { const r = el.getBoundingClientRect(); return { left: r.left, right: r.right, top: r.top, bottom: r.bottom, width: r.width } })
const search = (page) => page.locator('.emoji-toolbar input[type="search"]')
const open = async (page, width, height = 900) => {
  watch(page, 'someone looking for one emoji')
  await page.setViewportSize({ width, height })
  await go(page, '/create/emoji')
  await expect(page.locator('.emoji-cell').first()).toBeVisible()
}

test('a search made after opening an emoji still finds things', async ({ page }) => {
  await open(page, 1440)
  await page.locator('.emoji-cell').nth(4).click()
  const dialog = page.getByRole('dialog')
  await expect(dialog.getByRole('heading', { level: 2 })).not.toHaveText('Loading…')
  await page.keyboard.press('Escape')
  await expect(dialog).toHaveCount(0)
  await search(page).fill('pizza')
  await expect(page.locator('.emoji-cell[title*="🍕"]')).toBeVisible()
})

for (const [width, height] of [[390, 664], [1440, 900]]) {
  test(`nothing found says so, clears the search and offers words that work at ${width}`, async ({ page }) => {
    await open(page, width, height)
    await search(page).fill('zzzzqqqq')
    const empty = page.locator('.emoji-empty')
    await expect(empty).toContainText('No emoji found for “zzzzqqqq”')
    await empty.getByRole('button', { name: 'party' }).click()
    await expect(page.locator('.emoji-cell').first()).toBeVisible()
    await search(page).fill('zzzzqqqq')
    const clear = empty.getByRole('button', { name: 'Clear search' })
    await expect(clear).toBeInViewport({ ratio: 1 })
    await clear.click()
    await expect(search(page)).toHaveValue('')
    await expect(search(page)).toBeFocused()
  })
}

test("on a phone the skin tones take the category row's place", async ({ page }) => {
  await open(page, 390, 664)
  const chip = await box(page.locator('.emoji-toolbar .lbry-filter').first())
  await page.getByRole('button', { name: 'Choose skin tone' }).click()
  const tones = page.getByRole('menu', { name: 'Skin tone' })
  await expect(tones).toBeVisible()
  const [pop, bar] = [await box(tones), await box(page.locator('.emoji-toolbar'))]
  expect(pop.left, 'a category shows beside the tones').toBeLessThanOrEqual(chip.left + 1)
  expect(pop.right).toBeGreaterThanOrEqual(bar.right - 12)
  expect(pop.top).toBeLessThanOrEqual(chip.top + 1)
  expect(pop.bottom).toBeGreaterThanOrEqual(chip.bottom - 1)
  await tones.getByRole('menuitemradio', { name: 'Skin tone 3' }).click()
  await expect(tones).toHaveCount(0)
})

test('the category list hangs from its own button, and the sort button says the order', async ({ page }) => {
  await open(page, 1440)
  const button = page.locator('.emoji-toolbar .lbry-filtertrig')
  await button.click()
  const [list, own] = [await box(page.locator('.emoji-toolbar .lbry-filtermenu')), await box(button)]
  expect(Math.abs(list.left - own.left), 'the list hangs back under the search').toBeLessThanOrEqual(1)
  await expect(page.locator('.emoji-toolbar .lbry-sort')).toContainText('Recommended')
  await expect(page.locator('.emoji-toolbar .lbry-sort-now')).toBeVisible()
})

test('the tile menu names the emoji and leaves it in view, at both ends of a row', async ({ page }) => {
  await open(page, 1440)
  const cells = page.locator('.emoji-vrow').first().locator('.emoji-cell')
  for (const cell of [cells.first(), cells.last()]) {
    const own = await box(cell)
    await cell.click({ button: 'right' })
    const menu = page.getByRole('menu', { name: /^Actions for [a-z]/i })
    await expect(menu).toBeVisible()
    await expect(menu.locator('.v3m-t')).toHaveText(/\p{L}{3}/u)
    await menu.evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)))
    const at = await box(menu)
    expect(at.left >= own.right || at.right <= own.left || at.top >= own.bottom || at.bottom <= own.top, 'the menu covers its emoji').toBe(true)
    await page.keyboard.press('Escape')
    await expect(menu).toHaveCount(0)
  }
})

for (const theme of ['light', 'dark']) {
  test(`the chosen art style has a ring clear of its tile, ${theme}`, async ({ page }) => {
    await page.addInitScript((t) => localStorage.setItem('vs-t', t), theme)
    await open(page, 1440)
    await page.locator('.emoji-cell').nth(4).click()
    const pick = page.locator('.emd-style-pick').first()
    await expect(pick).toBeVisible()
    await pick.click()
    await expect(pick).toHaveAttribute('aria-pressed', 'true')
    // The ring eases in; read it once it has arrived.
    await pick.evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)))
    const { shadow, ink } = await pick.evaluate((el) => {
      const probe = document.createElement('i'); probe.style.color = 'var(--t0)'; el.parentElement.append(probe)
      const ink = getComputedStyle(probe).color; probe.remove()
      return { shadow: getComputedStyle(el).boxShadow, ink }
    })
    expect(shadow, 'no ring in the page ink, 4px out').toContain(`${ink} 0px 0px 0px 4px`)
    expect(shadow, 'the ring is inside the tile').not.toContain('inset')
  })
}

// BREAK: drop the `max-height: 479px` rule for .emoji-empty.
test('on a phone held sideways, an empty search shows every way back at once', async ({ page }) => {
  await page.setViewportSize({ width: 667, height: 331 })
  await go(page, '/create/emoji')
  await page.locator('.emoji-toolbar input').first().fill('zzqx')
  const buttons = page.locator('.emoji-empty button')
  await expect(buttons).toHaveCount(5)
  for (const b of await buttons.all()) await expect(b).toBeInViewport({ ratio: 1 })
})

// BREAK: drop the .emoji-ink rule from the forced-colors block, or the check in atlasSupported().
test('in forced colours every emoji keeps its own colours', async ({ page }) => {
  await page.emulateMedia({ forcedColors: 'active' })
  await open(page, 390)
  await expect(page.locator('.emoji-cell .emoji-char').first(), 'the cells are drawn by a canvas, in one ink').toBeVisible()
  await expect(page.locator('.emoji-bitmap')).toHaveCount(0)
  await page.locator('.emoji-tone-btn').click()
  const tones = page.locator('.emoji-skin-btn .emoji-ink')
  await expect(tones).toHaveCount(6)
  for (const el of [...await tones.all(), page.locator('.emoji-tone-current'), page.locator('.emoji-char').first()]) {
    await expect(el).toHaveCSS('font-variant-emoji', 'emoji')
  }
  await page.keyboard.press('Escape')
  await page.locator('.emoji-toolbar input').first().fill('waving hand')
  await page.locator('.emoji-cell').first().click()
  const own = page.locator('.emd-tone')
  await expect(own).toHaveCount(6)
  for (const el of await own.all()) await expect(el).toHaveCSS('font-variant-emoji', 'emoji')
})

// BREAK: drop the `.emoji-menu` rules for a phone on its side.
test('sideways, every action in the right-click menu is above Cancel', async ({ page }) => {
  await page.setViewportSize({ width: 667, height: 331 })
  await go(page, '/create/emoji')
  await page.locator('.emoji-cell').first().click({ button: 'right' })
  const rows = page.locator('.emoji-menu [role="menuitem"]')
  await expect(rows).toHaveCount(3)
  await expect.poll(async () => { const r = await rows.last().boundingBox(); const c = await page.locator('.v3m-cancel').boundingBox(); return r.y + r.height <= c.y }).toBe(true)
  // The laid-out height: a box read while the sheet slides up can round to 43.99998.
  expect(await rows.last().evaluate((el) => el.offsetHeight)).toBeGreaterThanOrEqual(44)
})

// BREAK: drop the .lbry-filtermenu rules from the forced-colors block.
for (const theme of ['light', 'dark']) {
  test(`in forced colours the category list has an edge and a tick, from the ${theme} theme`, async ({ page }) => {
    await page.addInitScript((t) => localStorage.setItem('vs-t', t), theme)
    await page.emulateMedia({ forcedColors: 'active', colorScheme: 'dark' })
    await open(page, 1440)
    await page.locator('.emoji-toolbar .lbry-filtertrig').first().click()
    const list = page.locator('.lbry-filtermenu')
    await expect(list).toHaveCSS('border-top-width', '1px')
    const tick = await list.locator('[data-active="true"]').evaluate((el) => getComputedStyle(el, '::after').backgroundColor)
    expect(tick).toBe('rgb(255, 255, 255)')
  })
}
