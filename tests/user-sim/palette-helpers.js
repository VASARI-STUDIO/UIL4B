// Palette Builder controls, by what a person sees on the page.
//
// The seed is a chip on the toolbar: a swatch and the hex, which opens the
// colour picker. Reading the seed reads the chip; setting it goes through the
// picker's "Colour value" field, the same way a person types one in.
import { expect } from './base.js'

export const seedChip = (page) => page.locator('.plb .plb-seedchip')

/** The seed hex as the chip shows it, e.g. "#3A7BD5". */
export const readSeed = async (page) => (await page.locator('.plb .plb-seedchip-hex').textContent()).trim()

/** Type a hex into the seed picker and apply it with Enter; the picker closes. */
export async function setSeed(page, hex) {
  await seedChip(page).click()
  const dialog = page.getByRole('dialog', { name: 'Pick seed colour' })
  await expect(dialog).toBeVisible()
  const field = dialog.getByRole('textbox', { name: 'Colour value' })
  await field.fill(hex)
  await field.press('Enter')
  await page.keyboard.press('Escape')
  await expect(dialog).toHaveCount(0)
}

/** The preview grows into place as it opens. Wait for its own opening animation before measuring a box inside it. */
export const previewOpened = (page) => page.getByRole('dialog', { name: 'Palette preview' }).locator('.plb-modal-card')
  .evaluate((card) => Promise.all(card.getAnimations().map((a) => a.finished)))

/** The palette's toolbar. */
export const paletteToolbar = (page) => page.locator('.plb .pal-bar')

/** The colours: columns on a wide screen, rows below it. */
export const columns = (page) => page.locator('.plb .pal-board .pal-col')
export const column = (page, i) => columns(page).nth(i)

/** After a move the columns slide to their new places. A pointer aimed at one that is still sliding ends up over the next. */
export const columnsStill = (page) => expect.poll(() => columns(page).evaluateAll((all) => all.flatMap((c) => c.getAnimations()).length), { message: 'the columns stop sliding' }).toBe(0)

/** A colour's three-dots button. */
export const colourMoreButton = (page, i) => column(page, i).locator('[data-pal="more"]')

/** A colour's menu, whichever way it was opened. */
export const colourMenu = (page) => page.locator('.pal-menu--colour')

/** Open a colour's menu from its three-dots button and return the menu. */
export async function openColourMenu(page, i) {
  await colourMoreButton(page, i).click()
  await expect(colourMenu(page)).toBeVisible()
  return colourMenu(page)
}

/** The toolbar's three-dots menu. */
export async function openPaletteTools(page) {
  await paletteToolbar(page).getByRole('button', { name: 'More tools', exact: true }).click()
  const menu = page.getByRole('menu', { name: 'More tools' })
  await expect(menu).toBeVisible()
  return menu
}

/** The bottom edit panel, and one of its tabs (Edit, Tints, Values, Nearest). */
export const editPanel = (page) => page.locator('.plb .pal-dock.one')
export const editTab = (page, name) => editPanel(page).locator('.pal-tabs').getByRole('button', { name, exact: true })

/** Adjust all: the panel's rest state on a computer, a button on a phone. */
export async function openAdjustAll(page) {
  const panel = page.getByRole('group', { name: 'Adjust every colour' })
  if (!(await panel.isVisible())) await page.getByRole('button', { name: 'Adjust all', exact: true }).click()
  await expect(panel).toBeVisible()
  return panel
}

/** The Explore panel: docked beside the columns, a dialog under the rows. */
export const explorePanel = (page) => page.locator('.plb .plb-sx')
export async function openExplore(page) {
  await clickPaletteAction(page, 'Explore palettes and brands', 'Explore')
  await expect(explorePanel(page)).toBeVisible()
  return explorePanel(page)
}

/**
 * Open the Colour system or Colour vision check list, from its button on the
 * row or, when the row has no room for it, from the three-dots menu. Returns the list.
 */
export async function openPaletteList(page, label) {
  const inline = paletteToolbar(page).getByRole('button', { name: new RegExp(`^${label}:`) })
  if (await inline.count() && await inline.isVisible()) await inline.click()
  else {
    const row = { 'Colour system': /^System/, 'Colour vision check': /^Vision/ }[label]
    await (await openPaletteTools(page)).getByRole('menuitem', { name: row }).click()
  }
  const list = page.getByRole('menu', { name: label })
  await expect(list).toBeVisible()
  return list
}

/** Choose a colour system by name, e.g. "Analogous". */
export async function chooseColourSystem(page, name) {
  await (await openPaletteList(page, 'Colour system')).getByRole('menuitemradio', { name: new RegExp(`^${name}`) }).click()
}

/** One of the four sliders that move every colour: Hue, Saturation, Lightness or Temperature. */
export const everyColour = (page, name) => page.getByRole('slider', { name: `${name}, every colour` })

const startsWith = (label) => new RegExp(`^${label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`)

/**
 * Run an action that may be on the toolbar row or, when the row is too narrow
 * for it, in the toolbar's three-dots menu. `inlineName` is the button's
 * accessible name on the row; `menuLabel` the row it becomes in the menu.
 */
export async function clickPaletteAction(page, inlineName, menuLabel = inlineName) {
  const bar = paletteToolbar(page)
  await expect(bar).toBeVisible()
  const inline = bar.getByRole('button', { name: inlineName, exact: true })
  if (await inline.count() && await inline.isVisible()) {
    await inline.click()
    return
  }
  const menu = await openPaletteTools(page)
  await menu.getByRole('menuitem', { name: startsWith(menuLabel) }).click()
}

/**
 * Open the docked Suggest panel, apply the first free variation, and click the
 * Compare button that "Your palette" shows once something is applied. Compare
 * only appears after an apply, so a person has to try a variation first.
 */
export async function openCompareFromSuggest(page) {
  const panel = await openExplore(page)
  // Locked (Pro-only) rows carry no aria-pressed, so this skips them.
  const row = panel.locator('button.plb-sw-row[aria-pressed="false"]').first()
  await expect(row).toBeVisible()
  await row.click()
  const compare = panel.locator('.pal-now').getByRole('button', { name: /^Compare .* with your palette$/ })
  await expect(compare).toBeVisible()
  await compare.click()
}

/**
 * The card's wordmark and number are printed on a render, so their ground is pixels. This hides each
 * one, screenshots the box it occupied, and rates its ink against the pixel with the LEAST contrast
 * behind it. Returns one ratio per printed text.
 */
export async function cardInkRatios(page) {
  await page.waitForFunction(() => [...document.querySelectorAll('.rc-base')].every((i) => i.complete && i.naturalWidth > 0))
  const out = []
  for (const sel of ['.ty-card-mark', '.ty-card-num']) {
    const el = page.locator(sel)
    await el.scrollIntoViewIfNeeded()
    const box = await el.boundingBox()
    const ink = await el.evaluate((e) => getComputedStyle(e).color)
    await el.evaluate((e) => { e.style.visibility = 'hidden' })
    const png = (await page.screenshot({ clip: box })).toString('base64')
    await el.evaluate((e) => { e.style.visibility = '' })
    const ratio = await page.evaluate(async ([b64, color]) => {
      const lin = (c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4 }
      const lum = (r, g, b) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b)
      const [ir, ig, ib] = color.match(/[\d.]+/g).map(Number)
      const li = lum(ir, ig, ib)
      const img = new Image()
      img.src = `data:image/png;base64,${b64}`
      await img.decode()
      const cv = document.createElement('canvas')
      cv.width = img.width
      cv.height = img.height
      const cx = cv.getContext('2d')
      cx.drawImage(img, 0, 0)
      const px = cx.getImageData(0, 0, cv.width, cv.height).data
      let worst = Infinity
      for (let i = 0; i < px.length; i += 4) {
        const lg = lum(px[i], px[i + 1], px[i + 2])
        worst = Math.min(worst, (Math.max(li, lg) + 0.05) / (Math.min(li, lg) + 0.05))
      }
      return worst
    }, [png, ink])
    out.push({ sel, ratio: Math.round(ratio * 100) / 100 })
  }
  return out
}
