// How /create/type-scale arranges its work column, for the specs that drive it.
//
// The Scale ladder is the only main view. There is no Scale / Page switch and no
// inline page preview: a Preview button (.tsc-preview-btn, in .tsc-view-bar) opens a
// modal dialog (.tsd) with the scenes. From 768 Code is a drawer opened by the Code
// button in the docked bar (.tsc-code-btn). A phone (1023px and under) has no drawer:
// the width and the ladder are one scroll, and Code is a tab in the settings sheet the
// dock opens.
//
// The column is measured after mount, so the first paint is the narrow layout even at
// 1440. Anything that reads the layout has to wait for the marker rather than look
// straight after `go()`.

import { expect } from './base.js'

// The widest viewport that gets the phone layout (the one scroll, with the sheet): 1023 and under.
// Duplicated from the page's media query for the same reason as SPLIT_MIN.
export const PHONE_MAX = 1023

// The column width at which the page splits. Duplicated from TypeScale.jsx on
// purpose: a spec that imported the constant would move with it and never notice.
export const SPLIT_MIN = 1024

/** Wait for the layout the screen calls for, and return which it is: 'stack' (1023 and under) or 'ladder' (from 1024). */
export async function settleTypeScaleView(page) {
  const viewport = page.viewportSize()
  const panel = page.locator('#tsc-view-panel')
  // Wide: the Preview button in the view bar. Phone: a toolbar item (.tsc-preview-tb), or inside More when the row is full.
  await expect(page.locator('.tsc-preview-btn, .tsc-preview-tb, .tsc-page .tl-more-btn').first(), 'the Preview button is the only way to the page preview').toBeVisible()
  if (viewport && viewport.width <= PHONE_MAX) {
    await expect(panel, 'a phone is one scroll').toHaveAttribute('data-view', 'stack')
    return 'stack'
  }
  await expect(panel, 'from 1024 the ladder is the one main view').toHaveAttribute('data-view', 'scale')
  await page.locator('.tsc-output').waitFor({ state: 'visible' })
  return 'ladder'
}

/**
 * Show the exported code the way a visitor does at the current width: press Code
 * in the docked bar to open the drawer from 768; on a phone open the settings
 * sheet from the dock and press its Code tab. Safe to call when the code is
 * already showing.
 */
export async function showTypeScaleCode(page) {
  const layout = await settleTypeScaleView(page)
  if (layout === 'stack') {
    const sheet = page.locator('#tsc-sheet')
    if ((await sheet.getAttribute('data-open')) !== 'true') await page.locator('.tsc-dock-ratio:visible').first().click()
    await expect(sheet).toBeVisible()
    await sheet.getByRole('button', { name: 'Code', exact: true }).click()
    await expect(page.locator('#tsc-export')).toBeVisible()
    return layout
  }
  const code = page.locator('.tsc-dock .tsc-code-btn')
  if ((await code.getAttribute('aria-expanded')) !== 'true') await code.click()
  await expect(page.locator('#tsc-code-drawer')).toBeVisible()
  await expect(page.locator('#tsc-export')).toBeVisible()
  return layout
}

/**
 * Close the Code drawer from 768 (it covers the foot of the page) and wait for it
 * to go. A phone's code is a tab in the settings sheet, so there is nothing to
 * close. Safe to call when the drawer is already closed.
 */
export async function hideTypeScaleCode(page) {
  const layout = await settleTypeScaleView(page)
  if (layout === 'stack') return layout
  const code = page.locator('.tsc-dock .tsc-code-btn')
  if ((await code.getAttribute('aria-expanded')) === 'true') await page.getByRole('button', { name: 'Close code' }).click()
  await expect(page.locator('#tsc-code-drawer')).toBeHidden()
  return layout
}

/**
 * Open the preview dialog the way a visitor does: press Preview. Safe to call when it is
 * already open. Returns the dialog locator (.tsd).
 */
export async function openTypeScalePreview(page) {
  await settleTypeScaleView(page)
  const dialog = page.getByRole('dialog', { name: 'Type scale preview' })
  if (!(await dialog.isVisible())) {
    const direct = page.locator('.tsc-preview-btn:visible, .tsc-preview-tb:visible').first()
    if (await direct.count()) await direct.click()
    else {
      await page.locator('.tsc-page .tl-more-btn').click()
      await page.getByRole('menuitem', { name: 'Preview' }).click()
    }
  }
  await expect(dialog).toBeVisible()
  return dialog
}

/** Shut the preview dialog with Escape and wait for it to go. Safe to call when it is already shut. */
export async function closeTypeScalePreview(page) {
  const dialog = page.getByRole('dialog', { name: 'Type scale preview' })
  if (await dialog.isVisible()) await page.keyboard.press('Escape')
  await expect(dialog).toHaveCount(0)
}

/**
 * Show the ladder: from 1024 it is the page itself; on a phone the settings are in the
 * sheet the dock opens, so open the sheet on its Settings tab.
 */
export async function showTypeScaleLadder(page) {
  // The ladder is on the page at every width (a phone's sheet no longer holds a second copy),
  // so this only waits for the rows.
  const layout = await settleTypeScaleView(page)
  await expect(page.locator('.tsc-output .tsc-row').first()).toBeVisible()
  return layout
}
