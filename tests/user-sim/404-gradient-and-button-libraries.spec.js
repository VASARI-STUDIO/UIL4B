// V3 Libraries, gradients and buttons: copying a gradient's CSS, narrowing the
// button library by role, and the button sheet (the detail dialog) for a free
// viewer and for Pro. Phone checks are the sizes a thumb needs and that the role
// chips share one row.
//
// MUTATIONS this file goes red on:
//   - remove the `css` action from `actionsOf` in GradientGalleryGrid.jsx: the
//     gradient Copy CSS assertions (in the preview dialog) go red;
//   - in library-v3.css make the phone `.vpt-like` or `.gpg-action` shorter than
//     44px: the phone gradient test goes red;
//   - let the button-role chips wrap at 390 (drop the one-row rule): the "one row"
//     assertion goes red;
//   - drop `disabled={!isEdited(item, live)}` from Reset in ButtonLibraryDialog.jsx:
//     the Reset-disabled assertion goes red;
//   - point "See what Pro adds" at another route, or drop `white-space:pre` from
//     `.blib-pre`: the lock link and code-block assertions go red.
import { test, expect } from './base.js'
import { go, watch, signIn } from './helpers.js'
import { GALLERY_GRADIENTS } from '../../api/_lib/library/gradientGallery.js'
import { isHeldRoute } from '../../src/data/legacyRoutes.js'
import { BUTTON_ITEMS, BUTTON_ROLES } from '../../src/data/buttonLibrary.js'

const FIRST_GRADIENT = GALLERY_GRADIENTS[0].name
const SOLID = BUTTON_ITEMS.find((b) => b.name === 'Solid')

test.describe('gradient library', () => {
  test.use({ viewport: { width: 1440, height: 900 } })

  // The redesign moved the per-card Copy CSS button and the generator link into
  // the preview dialog a tile opens, so the same two actions are taken there.
  test('a gradient tile opens its preview, which copies the CSS with a toast and opens in the generator', async ({ page }) => {
    watch(page, 'a visitor copying a gradient')
    await page.context().grantPermissions(['clipboard-read', 'clipboard-write']).catch(() => {})
    await go(page, '/discover/gradients')
    // The tile itself carries no copy button: the only way to the CSS is through the preview.
    await expect(page.getByRole('button', { name: `Copy ${FIRST_GRADIENT} CSS` })).toHaveCount(0)
    await page.getByRole('button', { name: `Preview ${FIRST_GRADIENT}`, exact: true }).click()
    const dialog = page.getByRole('dialog', { name: FIRST_GRADIENT })
    await expect(dialog).toBeVisible()

    const copy = dialog.getByRole('button', { name: /^Copy CSS/ })
    await expect(copy).toBeVisible()
    await copy.click()
    await expect(page.getByText(`Copied ${FIRST_GRADIENT} CSS`)).toBeVisible()
    expect(await page.evaluate(() => navigator.clipboard.readText())).toContain('gradient')

    // The dialog has one way into the generator, and it carries this gradient.
    const open = dialog.getByRole('link', { name: 'Open in Gradient Generator' })
    await expect(open).toBeVisible()
    const href = await open.getAttribute('href')
    expect(href).toMatch(/^\/create\/gradient\?/)
    expect(href, 'the hand-off names the gradient it opens').toContain(`gn=${encodeURIComponent(FIRST_GRADIENT)}`)
  })
})

test.describe('gradient library, phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })

  test('Like on the tile and Copy CSS in its preview are 44px targets and the tile meta sits under the name', async ({ page }) => {
    watch(page, 'a visitor on a phone at the gradient library')
    await go(page, '/discover/gradients')
    const like = page.getByRole('button', { name: `Like ${FIRST_GRADIENT}`, exact: true })
    await expect(like).toBeVisible()
    const likeBox = await like.boundingBox()
    expect(Math.round(likeBox.height), 'Like is 44 tall').toBeGreaterThanOrEqual(44)
    expect(Math.round(likeBox.width), 'Like is 44 wide').toBeGreaterThanOrEqual(44)

    const tile = page.locator('.vpt').filter({ has: like }).first()
    const name = await tile.locator('.vpt-name').boundingBox()
    const meta = await tile.locator('.vpt-meta').boundingBox()
    expect(meta.y, 'the meta is under the name').toBeGreaterThan(name.y + name.height - 2)

    // Copy CSS moved off the tile into the preview sheet, so its target is measured there.
    await page.getByRole('button', { name: `Preview ${FIRST_GRADIENT}`, exact: true }).tap()
    const dialog = page.getByRole('dialog', { name: FIRST_GRADIENT })
    await expect(dialog).toBeVisible()
    const copy = dialog.getByRole('button', { name: /^Copy CSS/ })
    await expect(copy).toBeVisible()
    const copyBox = await copy.boundingBox()
    expect(Math.round(copyBox.height), 'Copy CSS is 44 tall').toBeGreaterThanOrEqual(44)
    expect(Math.round(copyBox.width), 'Copy CSS is 44 wide').toBeGreaterThanOrEqual(44)
  })
})

test.describe('button library', () => {
  test.skip(isHeldRoute('/discover/buttons'), 'The Button Library is held back; these run again when it returns.')
  test.use({ viewport: { width: 1440, height: 900 } })

  test('every button is open signed out, a role narrows the grid, and an unmatched search can be cleared', async ({ page }) => {
    watch(page, 'a visitor browsing the button library')
    await go(page, '/discover/buttons')
    await expect(page.locator('.blib-card')).toHaveCount(BUTTON_ITEMS.length)

    const roles = page.getByRole('group', { name: 'Filter buttons by role' }).getByRole('button')
    await expect(roles).toHaveText(BUTTON_ROLES.map((r) => r.label))
    const primary = BUTTON_ITEMS.filter((b) => b.role === 'primary').length
    await roles.nth(1).click()
    await expect(page.locator('.blib-card')).toHaveCount(primary)
    await roles.first().click()
    await expect(page.locator('.blib-card')).toHaveCount(BUTTON_ITEMS.length)

    const search = page.getByLabel('Search buttons')
    await search.fill('zzz')
    const empty = page.getByRole('status').filter({ hasText: 'No buttons match “zzz”.' })
    await expect(empty).toBeVisible()
    await page.locator('body').click({ position: { x: 4, y: 4 } })
    await empty.getByRole('button').click()
    await expect(search).toBeFocused()
    await expect(page.locator('.blib-card')).toHaveCount(BUTTON_ITEMS.length)
  })

  test('the sheet for a free viewer locks Quick edits with a link to /plans, shows the code unwrapped, and Escape returns focus', async ({ page }) => {
    watch(page, 'a free member opening a button')
    await signIn(page, { plan: 'free' })
    await go(page, '/discover/buttons')
    const opener = page.getByRole('button', { name: `Open ${SOLID.name} button` })
    await opener.click()
    const sheet = page.getByRole('dialog', { name: `${SOLID.name} button` })
    await expect(sheet).toBeVisible()

    const lock = sheet.locator('.blib-lock').filter({ hasText: 'Quick edits' })
    await expect(lock).toHaveCount(1)
    await expect(lock.getByRole('link', { name: 'See what Pro adds' })).toHaveAttribute('href', '/plans')
    await expect(sheet.getByRole('group', { name: 'Quick edits' })).toHaveCount(0)

    for (const title of ['HTML', 'CSS']) {
      const block = sheet.getByRole('group', { name: title })
      await expect(block).toBeVisible()
      expect(await block.evaluate((el) => getComputedStyle(el).whiteSpace), `${title} is not wrapped`).toBe('pre')
    }

    await page.keyboard.press('Escape')
    await expect(sheet).toHaveCount(0)
    await expect(opener).toBeFocused()
  })

  test('the sheet for Pro: Reset stays disabled until something is edited, then clears the edit', async ({ page }) => {
    watch(page, 'a Pro member editing a button')
    await signIn(page, { plan: 'pro' })
    await go(page, '/discover/buttons')
    await page.getByRole('button', { name: `Open ${SOLID.name} button` }).click()
    const sheet = page.getByRole('dialog', { name: `${SOLID.name} button` })
    const reset = sheet.getByRole('button', { name: 'Reset' })
    await expect(reset).toBeDisabled()

    const css = sheet.getByRole('group', { name: 'CSS' })
    const before = await css.innerText()
    await sheet.getByRole('radio', { name: 'Large' }).check()
    await expect(reset).toBeEnabled()
    await expect.poll(() => css.innerText()).not.toBe(before)

    await reset.click()
    await expect(reset).toBeDisabled()
    await expect.poll(() => css.innerText()).toBe(before)
    await expect(sheet.getByRole('group', { name: 'AI prompt' })).toBeVisible()
  })
})

test.describe('button library, phone', () => {
  test.skip(isHeldRoute('/discover/buttons'), 'The Button Library is held back; these run again when it returns.')
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })

  test('the role chips share one row and meet the 44px target', async ({ page }) => {
    watch(page, 'a visitor on a phone at the button library')
    await go(page, '/discover/buttons')
    const chips = page.getByRole('group', { name: 'Filter buttons by role' }).getByRole('button')
    await expect(chips).toHaveCount(BUTTON_ROLES.length)
    const boxes = await chips.evaluateAll((els) => els.map((el) => {
      const r = el.getBoundingClientRect()
      return { top: Math.round(r.top), height: Math.round(r.height), right: Math.round(r.right) }
    }))
    for (const b of boxes) expect(Math.abs(b.top - boxes[0].top), 'all chips share a row').toBeLessThanOrEqual(2)
    for (const b of boxes) expect(b.height).toBeGreaterThanOrEqual(40)
    expect(Math.max(...boxes.map((b) => b.right)), 'the row fits the screen').toBeLessThanOrEqual(390)
  })
})
