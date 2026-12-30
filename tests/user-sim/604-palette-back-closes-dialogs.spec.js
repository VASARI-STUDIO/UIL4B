// A PHONE'S BACK BUTTON CLOSES EVERY MODAL DIALOG AND SHEET ON /create/palette.
//
// At 390x844 with touch, for each overlay below: open it the way a phone user does,
// press the system Back (page.goBack), and check that
//   1. the overlay is gone,
//   2. the page is still /create/palette,
//   3. focus is back on the control that opened it, and
//   4. one more Back then leaves the page, so no history entry was left behind.
//
// Overlays: Save colour ("Save to a project"), Submit to the community, Keyboard
// shortcuts, the More tools menu, a colour's menu, Explore, Adjust all, and the guards that already worked: Save or share,
// Palette CSS, Preview. (From image is left out: it is switched off the toolbar, so a
// phone user cannot open it. Add a case when FROM_IMAGE_LIVE is turned on.)
//
// Also: "Save this palette as a project" in Save colour hands over to the Save sheet, which
// stays open (no double pop) and closes on one Back; and closing Save colour with Escape or
// Close leaves no history entry, so a single Back leaves the page.
//
// MUTATIONS (each turns the cases named red):
//   drop the Back hook (useBackClosesDialog / useCloseOnBack) from the Save colour dialog -> "Save colour"
//   drop it from the Submit to the community dialog                                       -> "Submit to the community"
//   drop it from the Keyboard shortcuts dialog                                            -> "Keyboard shortcuts"
//   drop it from the menus (BoardMenu)                                                    -> "More tools", "a colour's menu"
//   drop it from SaveShareMenu, the Palette CSS sheet or PalettePreviewDialog             -> the case of that name
//   onSavePalette stops waiting for the dialog's pop (afterDialogBack removed)           -> "hands over to the Save sheet"
//   the Save colour dialog's entry is not taken off on Escape or Close                    -> "closing Save colour with"
//   a close path that leaves its pushed entry on the stack                                -> "one more Back leaves"
//   a close path that does not hand focus back to the opener                              -> "focus returns"
import { test, expect } from './base.js'
import { go, signIn, watch } from './helpers.js'
import { openPaletteTools, paletteToolbar } from './palette-helpers.js'
import { DEFAULT_DESIGN } from '../../src/data/designDefaults.js'

const PHONE = { width: 390, height: 844 }
test.use({ viewport: PHONE, hasTouch: true, isMobile: true })

const PALETTE = ['#1E3A8A', '#F59E0B', '#0F766E', '#F7F7F4', '#0B1220']
const PROJECTS = [{
  id: 'p-harbour',
  name: 'Harbour',
  design: structuredClone(DEFAULT_DESIGN),
  createdAt: '2026-09-01T09:00:00.000Z',
  updatedAt: '2026-10-01T09:00:00.000Z',
}]

const toolsButton = (page) => paletteToolbar(page).getByRole('button', { name: 'More tools', exact: true })
const saveButton = (page) => page.locator('button[aria-label="Save or share"]').first()

async function openSaveMenu(page) {
  await saveButton(page).tap()
  const menu = page.locator('.sav')
  await expect(menu).toBeVisible()
  return menu
}
async function openToolsRow(page, label) {
  const panel = await openPaletteTools(page)
  await panel.getByRole('menuitem', { name: new RegExp(`^${label}`) }).tap()
}

const CASES = [
  {
    name: 'Save colour (Save to a project)',
    dialog: (p) => p.getByRole('dialog', { name: 'Save to a project', exact: true }),
    opener: (p) => p.locator('.pal-col').first().locator('[data-pal="more"]'),
    async open(p) {
      const col = p.locator('.pal-col').first()
      await col.locator('[data-pal="more"]').tap()
      const menu = p.locator('.pal-menu--colour')
      await expect(menu).toBeVisible()
      await menu.getByRole('menuitem', { name: 'Save to project', exact: true }).tap()
    },
  },
  {
    name: 'Submit to the community',
    dialog: (p) => p.getByRole('dialog', { name: /Submit .* to the community/ }),
    opener: saveButton,
    async open(p) {
      const menu = await openSaveMenu(p)
      await menu.getByRole('button', { name: /^Submit to the community/ }).tap()
    },
  },
  {
    name: 'More tools',
    dialog: (p) => p.getByRole('menu', { name: 'More tools', exact: true }),
    opener: toolsButton,
    open: (p) => toolsButton(p).tap(),
  },
  {
    name: 'Save or share',
    dialog: (p) => p.getByRole('dialog', { name: 'Save or share', exact: true }),
    opener: saveButton,
    open: (p) => saveButton(p).tap(),
  },
  {
    name: 'Palette CSS',
    // A step of the Save or share panel: Back returns to its first step, then closes it.
    dialog: (p) => p.getByRole('dialog', { name: 'CSS', exact: true }),
    step: true,
    opener: saveButton,
    async open(p) {
      const menu = await openSaveMenu(p)
      await menu.getByRole('button', { name: /^Show CSS/ }).tap()
    },
  },
  {
    name: 'Preview',
    dialog: (p) => p.getByRole('dialog', { name: 'Palette preview' }),
    opener: toolsButton,
    open: (p) => openToolsRow(p, 'Preview'),
  },
  {
    name: 'History',
    dialog: (p) => p.getByRole('menu', { name: 'Palette history' }),
    opener: toolsButton,
    open: (p) => openToolsRow(p, 'History'),
  },
  {
    name: 'a colour\'s menu',
    dialog: (p) => p.locator('.pal-menu--colour'),
    opener: (p) => p.locator('.pal-col').first().locator('[data-pal="more"]'),
    open: (p) => p.locator('.pal-col').first().locator('[data-pal="more"]').tap(),
  },
  {
    name: 'Explore',
    dialog: (p) => p.locator('.plb-sx'),
    opener: (p) => p.getByRole('button', { name: 'Explore palettes and brands', exact: true }).first(),
    open: (p) => p.getByRole('button', { name: 'Explore palettes and brands', exact: true }).first().tap(),
  },
  {
    name: 'Adjust all',
    dialog: (p) => p.getByRole('group', { name: 'Adjust every colour' }),
    opener: (p) => p.getByRole('button', { name: 'Adjust all', exact: true }),
    open: (p) => p.getByRole('button', { name: 'Adjust all', exact: true }).tap(),
  },
]

/** Signed in, palette seeded, on /create/palette having come from /, so a last Back has a page to land on. */
async function start(page, projects = PROJECTS) {
  await page.addInitScript((colors) => {
    localStorage.setItem('vs-current-design', JSON.stringify({
      palette: { base: colors[0], harmony: 'auto', extraColors: [], locked: [], activeIdx: 0, colors },
    }))
  }, PALETTE)
  await signIn(page, { plan: 'pro', projects })
  await go(page, '/')
  await go(page, '/create/palette')
  await expect(page.locator('.pal-col')).toHaveCount(PALETTE.length)
  await expect(paletteToolbar(page)).not.toHaveClass(/is-measuring/)
  return page.url()
}
const hasEntry = (page) => page.evaluate(() => Boolean(window.history.state?.dialogBack || (window.history.state?.__overlays || []).length))

test('at 390 touch, "Save this palette as a project" hands over to the Save sheet, which stays open and Back walks out of it', async ({ page }) => {
  watch(page, 'phone user saving the whole palette from the Save colour dialog')
  const url = await start(page, PROJECTS.map((p) => ({ ...p, archived: true })))
  await CASES[0].open(page)
  const dialog = CASES[0].dialog(page)
  await expect(dialog).toBeVisible()
  await expect.poll(() => hasEntry(page), { message: 'the dialog never added its history entry' }).toBe(true)
  await dialog.getByRole('button', { name: 'Save this palette as a project', exact: true }).tap()
  // The sheet opens on its second step, which has the picker's title.
  await expect(dialog.and(page.locator(':not(.sav)'))).toHaveCount(0)
  const sheet = page.locator('.sav')
  await expect(sheet).toHaveAttribute('aria-label', 'Save to a project')
  await expect(sheet).toBeVisible()
  // A double pop would close the sheet a moment after it opens. There is nothing to observe while
  // waiting for something not to happen, so this one short wait is deliberate.
  await page.waitForTimeout(1000)
  await expect(sheet, 'the Save sheet was closed by a stray Back').toBeVisible()
  await expect(saveButton(page)).toHaveAttribute('aria-expanded', 'true')
  expect(page.url()).toBe(url)
  await expect.poll(() => hasEntry(page), { message: 'the Save sheet never added its history entry' }).toBe(true)

  await page.goBack()
  await expect(sheet, 'Back from the second step goes to the first').toHaveAttribute('aria-label', 'Save or share')
  expect(page.url()).toBe(url)
  await page.goBack()
  await expect(sheet, 'the Save sheet is still open after Back').toHaveCount(0)
  expect(page.url(), 'Back left the palette page instead of closing the sheet').toBe(url)
  await page.goBack()
  await expect(page, 'one more Back leaves the palette page').not.toHaveURL(/\/create\/palette/)
})

for (const how of ['Escape', 'the Close button']) {
  test(`at 390 touch, closing Save colour with ${how} leaves no history entry, so one Back leaves the page`, async ({ page }) => {
    watch(page, `phone user closing Save colour with ${how}`)
    const url = await start(page)
    await CASES[0].open(page)
    const dialog = CASES[0].dialog(page)
    await expect(dialog).toBeVisible()
    await expect.poll(() => hasEntry(page), { message: 'the dialog never added its history entry' }).toBe(true)
    if (how === 'Escape') await page.keyboard.press('Escape')
    else await dialog.getByRole('button', { name: 'Close', exact: true }).tap()
    await expect(dialog).toHaveCount(0)
    expect(page.url()).toBe(url)
    await expect.poll(() => hasEntry(page), { message: 'the closed dialog left its history entry behind' }).toBe(false)
    await expect(CASES[0].opener(page), 'focus returns to the opener').toBeFocused()
    await page.goBack()
    await expect(page, 'a single Back leaves the palette page').not.toHaveURL(/\/create\/palette/)
  })
}

for (const c of CASES) {
  test(`at 390 touch, Back closes ${c.name}, keeps the page, returns focus, and one more Back leaves`, async ({ page }) => {
    watch(page, `phone user pressing Back with ${c.name} open`)
    const url = await start(page)

    await c.open(page)
    const dialog = c.dialog(page)
    await expect(dialog, `${c.name} did not open`).toBeVisible()
    // The overlay pushes its history entry once it has settled; a Back before that would leave the page.
    await expect.poll(
      () => page.evaluate(() => Boolean(window.history.state?.dialogBack || (window.history.state?.__overlays || []).length)),
      { message: `${c.name} never added a history entry for Back to pop` },
    ).toBe(true)

    await page.goBack()
    await expect(dialog, `${c.name} is still open after Back`).toHaveCount(0)
    if (c.step) {
      await expect(page.locator('.sav'), 'Back from a step goes to the first one').toHaveAttribute('aria-label', 'Save or share')
      expect(page.url()).toBe(url)
      await page.goBack()
      await expect(page.locator('.sav')).toHaveCount(0)
    }
    expect(page.url(), 'Back left the palette page instead of closing the overlay').toBe(url)
    await expect(c.opener(page), 'focus returns to the opener').toBeFocused()

    // No leftover entry: the next Back goes to the page before.
    await page.goBack()
    await expect(page, 'one more Back leaves the palette page').not.toHaveURL(/\/create\/palette/)
  })
}
