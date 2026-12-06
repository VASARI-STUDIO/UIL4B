// Shared steps for the gradient specs: open /create/gradient on a known two-stop
// gradient, choose where it goes, reach the controls on a phone or a desktop.
//
// The page has two layouts. From 768px up: the uses down the left ("Where the
// gradient goes"), the scene, the stop rail and palette strip, and the "Controls"
// panel on the right. Under 768px: a list of uses first, then an editor with a bottom
// sheet (tabs Colours, Shape, Export). Opening with a hand-off link or with a last-used
// use stored skips the list, so every step below lands on the editor.
import { expect } from './base.js'
import { go } from './helpers.js'

export const ROUTE = '/create/gradient'
export const USE_NAMES = { hero: 'Website hero', app: 'App screen', post: 'Social post', icon: 'App icon', wall: 'Wallpaper', css: 'CSS only' }
export const LAST_USE_KEY = 'uil4b.grad.last'
export const STOPS = 'gs=1F4B8E-0_3FA9A0-100'

/**
 * The hand-off link: two stops, 1F4B8E at 0 and 3FA9A0 at 100 (or `stops`, in the link's own
 * `HEX-POSITION_HEX-POSITION` form), and a shared link's `src=link`.
 */
export function handoffUrl({ type = 'linear', angle = 135, centre, space = 'srgb', stops = STOPS.slice(3) } = {}) {
  return `${ROUTE}?gs=${stops}&gt=${type}&ga=${angle}&gi=${space}${centre ? `&gc=${centre}` : ''}&src=link`
}

export const isPhone = (page) => page.viewportSize().width < 768
export const controls = (page) => page.locator('aside[aria-label="Controls"]')
export const scene = (page) => page.locator('.gu-scene')
export const rail = (page) => page.getByRole('listbox', { name: /^Colour stops/ })
export const handles = (page) => rail(page).getByRole('option')
export const hexField = (page) => page.getByRole('textbox', { name: 'Hex colour' })
export const saveButton = (page) => page.getByRole('button', { name: 'Save or share' })
export const randomButton = (page) => page.getByRole('button', { name: 'Random', exact: true })
export const undoButton = (page) => page.getByRole('button', { name: 'Undo', exact: true })
export const redoButton = (page) => page.getByRole('button', { name: 'Redo', exact: true })

/** Open the editor on the hand-off gradient, for `use` (the use the hand-off is read into). */
export async function openGradient(page, { use = 'hero', ...link } = {}) {
  await page.addInitScript(([key, value]) => {
    if (!localStorage.getItem(key)) localStorage.setItem(key, value)
  }, [LAST_USE_KEY, use])
  await go(page, handoffUrl(link))
  await expectEditor(page)
}

/** The editor is showing (not the phone's list of uses). */
export async function expectEditor(page) {
  if (isPhone(page)) await expect(page.getByRole('button', { name: 'Back to the uses' })).toBeVisible()
  else await expect(page.getByRole('navigation', { name: 'Where the gradient goes' })).toBeVisible()
  await expect(scene(page)).toBeVisible()
}

/** Choose where the gradient goes. On a phone that is the back arrow, then a row of the list. */
export async function chooseUse(page, use) {
  const name = USE_NAMES[use]
  if (isPhone(page)) {
    await page.getByRole('button', { name: 'Back to the uses' }).click()
    await page.getByRole('button', { name: new RegExp(`^${name}`) }).click()
  } else {
    await page.getByRole('navigation', { name: 'Where the gradient goes' }).getByRole('button', { name, exact: true }).click()
    await expect(page.getByRole('navigation', { name: 'Where the gradient goes' }).getByRole('button', { name, exact: true })).toHaveAttribute('aria-current', 'true')
  }
  await expectEditor(page)
}

/** Show a section of the controls: a phone's sheet tab (this opens the sheet), nothing on a desktop. */
export async function showTab(page, tab) {
  if (!isPhone(page)) return
  await page.getByRole('tab', { name: tab, exact: true }).click()
  await expect(page.getByRole('tab', { name: tab, exact: true })).toHaveAttribute('aria-selected', 'true')
  await expect(page.locator('aside.gu-sheet')).toHaveAttribute('data-open', '1')
}

/** Random's settings popover (from the caret on a desktop, from the Colours tab on a phone). */
export async function openRandomSettings(page) {
  const menu = page.getByRole('dialog', { name: 'Random settings' })
  if (await menu.isVisible()) return menu
  if (isPhone(page)) {
    await showTab(page, 'Colours')
    await page.getByRole('button', { name: 'Random settings', exact: true }).click()
  } else {
    await page.getByRole('button', { name: 'Random settings', exact: true }).click()
  }
  await expect(menu).toBeVisible()
  return menu
}

/** The hex of every stop handle, left to right by position, read from the rail's own labels. */
export const stopHexes = (page) => handles(page).evaluateAll((els) => els
  .map((el) => el.getAttribute('aria-label'))
  .map((t) => /^Stop (\d+) of \d+, (#[0-9A-Fa-f]{6}), (\d+) percent$/.exec(t))
  .map((m) => ({ n: Number(m[1]), hex: m[2].toUpperCase(), p: Number(m[3]) }))
  .sort((a, b) => a.n - b.n))

/** The selected stop's hex field, with its Colours section showing (a phone's sheet tab opens first). */
export async function colourHex(page) {
  await showTab(page, 'Colours')
  const field = hexField(page)
  await expect(field).toHaveCount(1)
  return field
}

/** The selected stop's swatch (button.cpk-trigger.gu-sw), which opens the shared colour picker. */
export const stopSwatch = (page) => controls(page).getByRole('button', { name: 'Pick a colour', exact: true })

/** Stop `n` (1-based, left to right by position) on the rail. */
export const stopHandle = (page, n) => rail(page).getByRole('option', { name: new RegExp(`^Stop ${n} of \d+,`) })

/**
 * Make stop `n` the selected one, the way the keyboard does it (a handle's focus selects it).
 * A press on a handle also selects it, but the first and last handles sit on the rail's ends.
 */
export async function selectStop(page, n) {
  await stopHandle(page, n).focus()
  await expect(stopHandle(page, n)).toHaveAttribute('aria-selected', 'true')
}

/** The Tints button of the selected stop (a signed-out visitor's carries a "Pro" tag, so match the start of the name). */
export const tintsButton = (page, { pro = true } = {}) => controls(page).getByRole('button', pro ? { name: 'Tints', exact: true } : { name: /^Tints\b/ })

/** The hex a stop handle reads out ("Stop 2 of 2, #3FA9A0, 100 percent"). */
export const stopHexOf = async (page, n) => /#[0-9A-Fa-f]{6}/.exec(await stopHandle(page, n).getAttribute('aria-label'))[0].toUpperCase()
