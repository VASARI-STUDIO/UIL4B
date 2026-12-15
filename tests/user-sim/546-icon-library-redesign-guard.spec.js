// ICON LIBRARY REDESIGN GUARD: the bubble toolbar, calm tiles and the one-primary editor.
//
// /create/icons, signed out.
//   * the toolbar holds a Sort control whose menu offers the default order and Name A to Z, and
//     choosing A to Z puts `sort=az` in the URL
//   * hovering a tile draws no Copy button (and no pencil)
//   * the open editor has exactly one primary button (Copy SVG): the only opaque near-solid ink fill
//   * on a phone every editor control is at least 44px tall
//
// MUTATIONS (each seen red, then restored):
//   remove the Sort FacetChip from IconFacetBar        -> "the toolbar holds Sort ..."
//   draw a <button> inside IconCell on hover           -> "hovering a tile draws no Copy button"
//   give Save to project the .ied-pri fill             -> "the editor has exactly one primary button"
//   `.ied-pri{height:36px}` / the segment `height:34px` on the phone sheet -> "on a phone every editor control ..."
import { test, expect } from './base.js'
import { go } from './helpers.js'

const REAL_CELL = '.ig .ic:not(.ig-skel)'

async function openLibrary(page, width, height = 900) {
  await page.setViewportSize({ width, height })
  await go(page, '/create/icons')
  await expect(page.locator(REAL_CELL).first()).toBeVisible({ timeout: 20_000 })
}

test('the toolbar holds Sort with the default order and Name A to Z', async ({ page }) => {
  await openLibrary(page, 1440)
  await page.locator('.ibub').getByRole('button', { name: /^Sort/ }).click()
  const list = page.getByRole('listbox', { name: 'Sort' })
  await expect(list).toBeVisible()
  await expect(list.getByRole('option', { name: 'Recommended', exact: true })).toHaveAttribute('aria-selected', 'true')
  await list.getByRole('option', { name: 'Name A to Z', exact: true }).click()
  await expect(page).toHaveURL(/[?&]sort=az\b/)
  await expect(page.locator('.ibub').getByRole('button', { name: /Name A to Z/ })).toBeVisible()
})

test('hovering a tile draws no Copy button and no pencil', async ({ page }) => {
  await openLibrary(page, 1440)
  const tile = page.locator(REAL_CELL).nth(2)
  await tile.hover()
  // The wash is the whole hover: wait for it so the check runs on the settled hover, not before it.
  await expect(tile).not.toHaveCSS('background-color', 'rgba(0, 0, 0, 0)')
  await expect(tile.getByRole('button')).toHaveCount(0)
  await expect(tile.locator('.ic-copy, .ic-edit')).toHaveCount(0)
  await expect(page.locator('.ig').getByRole('button', { name: /^Copy$/ })).toHaveCount(0)
})

test('the editor has exactly one primary button, Copy SVG', async ({ page }) => {
  await openLibrary(page, 1440)
  await page.locator(REAL_CELL).nth(2).click()
  const dialog = page.getByRole('dialog').first()
  await expect(dialog.getByRole('button', { name: /Copy SVG/ })).toBeVisible()
  const solid = await dialog.evaluate((d) => {
    const lum = (c) => {
      const m = c.match(/[\d.]+/g).map(Number)
      const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4 }
      return { a: m[3] ?? 1, l: 0.2126 * f(m[0]) + 0.7152 * f(m[1]) + 0.0722 * f(m[2]) }
    }
    const surface = lum(getComputedStyle(d).backgroundColor === 'rgba(0, 0, 0, 0)' ? 'rgb(255,255,255)' : getComputedStyle(d).backgroundColor)
    const out = []
    for (const b of d.querySelectorAll('button')) {
      if (!b.offsetParent) continue
      const { a, l } = lum(getComputedStyle(b).backgroundColor)
      const ratio = (Math.max(l, surface.l) + 0.05) / (Math.min(l, surface.l) + 0.05)
      // An opaque fill that stands off the dialog surface hard enough to be the one loud button.
      if (a === 1 && ratio >= 8) out.push((b.getAttribute('aria-label') || b.textContent || '').trim().slice(0, 24))
    }
    return out
  })
  expect(solid.length, `solid buttons: ${solid.join(' | ')}`).toBe(1)
  expect(solid[0]).toMatch(/Copy SVG/)
})

test('on a phone every editor control is at least 44px tall', async ({ page }) => {
  await openLibrary(page, 390, 844)
  await page.locator(REAL_CELL).nth(2).click()
  const dialog = page.getByRole('dialog').first()
  await expect(dialog.getByRole('button', { name: /Copy SVG/ })).toBeVisible()
  // The dialog opens with a 200ms scale(.98) entrance, so a control measured mid-entrance reads
  // a fraction under its real height ("Copy SVG:44" at 43.6px). Measure the settled dialog.
  await page.evaluate(() => Promise.all(document.getAnimations().map((a) => a.finished.catch(() => {}))))
  const small = await dialog.evaluate((d) => [...d.querySelectorAll('button, [role=radio], input:not([type=hidden])')]
    .filter((e) => e.offsetParent && !e.closest('.ied-chips-row') && e.getBoundingClientRect().height > 0 && e.getBoundingClientRect().height < 44)
    // the disclosure row is held out here and pinned by the test below
    .filter((e) => !/Ends and corners/.test(e.getAttribute('aria-label') || e.textContent || ''))
    .map((e) => `${(e.getAttribute('aria-label') || e.textContent || '').trim().slice(0, 20)}:${Math.round(e.getBoundingClientRect().height)}`))
  expect(small, 'controls under 44px').toEqual([])
})

// The Ends and corners disclosure row on the phone sheet is a 44px target.
test('the Ends and corners row on a phone is at least 44px tall', async ({ page }) => {
  await openLibrary(page, 390, 844)
  await page.locator(REAL_CELL).nth(2).click()
  const row = page.getByRole('dialog').first().getByRole('button', { name: /Ends and corners/ })
  await expect(row).toBeVisible()
  const h = (await row.boundingBox()).height
  expect(h).toBeGreaterThanOrEqual(44)
})
