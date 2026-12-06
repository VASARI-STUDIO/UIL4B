// /create/gradient: Save or share, the shared SaveShareMenu, the gallery's
// "Your submissions", and the code a person copies from the panel footer and the
// Export dialog.
//
// What this file pins:
//   1. The menu opens from the toolbar's "Save or share" and closes on Escape,
//      on a press outside, on its Close button and on the trigger, handing focus
//      back to the trigger for the keyboard and button routes.
//   2. A visitor who signs in AT the Save gate, with no reload, ends up with the
//      named project saved exactly once, on the gradient AND on the palette (the
//      save runs from an effect, not from the closure made before the account existed).
//   3. An empty name is refused in words under the field, on both tools; the free
//      cap's refusal and Overwrite (with its Undo toast) work.
//   4. Copy link writes the share URL (src=link, and no `gn`), for a signed-out
//      visitor too. The menu has no code rows of its own: Copy CSS, the CSS variable,
//      Tailwind and SVG are in the panel footer and the Export dialog (SVG needs an
//      account, and Conic has no SVG).
//   5. The menu's Community row submits to the account's review queue.
//   6. The gallery: a signed-out visitor with gradients left in this browser gets one
//      note, not a list; a signed-in member sees the account's own pending gradients
//      and can withdraw one; browser-held gradients are moved to the account once.
//   7. The menu is a sheet on the bottom edge below 768px and a popover from 768px up,
//      with touch-sized rows on a phone.
//
// Retired with the old page: the code well's Copy button swap, its Ctrl/Cmd+C
// shortcut and its tab labels (the footer has one Copy button and nothing handles
// Ctrl+C); the "Gallery gradient" lock note and the Pro prompt on a library hand-off
// (a hand-off opens editable); the page-height checks of the old layout (a new spec,
// 165-gradient-stable-height, holds the height of the new one); the Copy button's
// refused-clipboard toast (Copy now falls back to a hidden field, so a refusal cannot
// be forced the same way).
//
// Every expected string is written out by hand from the design (the share URL
// from the hand-off the test loads, the CSS from the stops it loads), not read
// back from the code that produces it.
//
// MUTATIONS (each is made in a THROWAWAY copy of src, never in the lane; the
// test named should go red; written from the code, not run here):
//   SaveShare.jsx doSave: replace `setPendingSave(name)` with
//     `saveProject(name); closeSave('item'); toast?.('Project saved'); return`
//       -> "a visitor who signs in at the gate gets the gradient saved once, with no reload"
//   SaveShare.jsx doSave: drop the `if (!name) {...}` line
//       -> "an empty name on the gradient is refused ..."
//   SaveShare.jsx copyLink: add `name: 'x',` to the gradientToolUrl argument
//       -> "Copy link writes the share URL, and leaves gn off"
//   SaveShare.jsx copyLink: drop `src: 'link',`
//       -> "Copy link writes the share URL ..."
//   ExportDialog.jsx: `caps.exports.svg && row('svg', ...)` -> `row('svg', ...)`
//       -> "the Export dialog has no SVG row for a Conic gradient"
//   SaveShareMenu.jsx: `closeRef.current?.('escape')` -> `closeRef.current?.('outside')`
//       -> "Escape closes the menu and focus goes back to the trigger"
//   SaveShare.jsx overwriteWith: drop the `action: {...}` object
//       -> "Overwrite existing replaces that project, and its Undo puts it back"
//   Panel.jsx Foot copyCode: `copy(codeText(kind, state, use))` -> `copy('')`
//       -> the panel footer Copy tests
import { test, expect } from './base.js'
import { go, signIn, watch, continueWithEmail } from './helpers.js'
import { controls, expectEditor, handles, hexField, isPhone, openGradient, saveButton, showTab, stopHexes } from './gradient-controls.js'

// Two stops, linear, 135deg, sRGB: what openGradient loads.
const CSS_SNIPPET = 'background: linear-gradient(135deg, #1F4B8E 0%, #3FA9A0 100%);'
const TAILWIND_V3 = 'bg-[linear-gradient(135deg,#1F4B8E_0%,#3FA9A0_100%)]'
const TAILWIND_V4 = 'bg-linear-135/srgb from-[#1F4B8E] from-0% to-[#3FA9A0] to-100%'
const CSS_VARIABLE = /^--gradient-[a-z0-9-]+: linear-gradient\(135deg, #1F4B8E 0%, #3FA9A0 100%\);$/
const COPY_LINK = '/create/gradient?gs=1F4B8E-0_3FA9A0-100&gt=linear&ga=135&gi=srgb&src=link'

const MENU_NAME = 'Save and share this gradient'
const menuOf = (page) => page.getByRole('dialog', { name: MENU_NAME })
const toastOf = (page) => page.locator('.toast.show')
const storedProjects = (page) => page.evaluate(
  () => Object.values(JSON.parse(localStorage.getItem('vs-projects') || '{}')).flat(),
)
// The Windows clipboard hands a written "\n" back as "\r\n".
const readClipboard = (page) => page.evaluate(() => navigator.clipboard.readText()).then((t) => t.replace(/\r\n/g, '\n'))
const grantClipboard = (page) => page.context().grantPermissions(['clipboard-read', 'clipboard-write'])
const nextFrames = (page) => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))))

const PALETTE_URL = '/create/palette?c=1F4B8E,2E7BB8,3FA9A0'
const paletteMenuOf = (page) => page.getByRole('dialog', { name: 'Save, share and export this palette' })

// The fixture cannot mint an account from the create-account form, so the
// visitor logs in instead (the same step spec 137 takes at the export gate).
async function logInAtTheGate(page) {
  await expect(page.locator('#ui-login-title')).toBeVisible()
  await page.getByRole('button', { name: /Have an account?/ }).click()
  await page.locator('#ui-login-email').fill('someone@uil4b.test')
  await continueWithEmail(page)
  await page.locator('#ui-login-password').fill('a-long-password')
  await page.locator('form.auth-form button[type="submit"]').click()
  await expect(page.locator('#ui-login-title')).toHaveCount(0)
}

/* ── 1 · The menu opens and closes ───────────────────────────────────────── */

test.describe('Save or share menu on the gradient', () => {
  test('the toolbar Save opens a dialog with the name, Save, Overwrite, Share, Export and Community', async ({ page }) => {
    watch(page, 'designer opening Save or share on a gradient')
    await signIn(page, { plan: 'free', projects: 1 })
    await openGradient(page)
    await expect(saveButton(page)).toHaveAttribute('aria-expanded', 'false')
    await expect(menuOf(page)).toHaveCount(0)

    await saveButton(page).click()
    const menu = menuOf(page)
    await expect(menu).toBeVisible()
    await expect(saveButton(page)).toHaveAttribute('aria-expanded', 'true')
    await expect(menu.getByLabel('Project name')).toBeVisible()
    await expect(menu.getByRole('button', { name: 'Save', exact: true })).toBeVisible()
    await expect(menu.getByText('Overwrite existing')).toBeVisible()
    await expect(menu.getByRole('button', { name: 'Copy link to this gradient' })).toBeVisible()
    await expect(menu.getByRole('button', { name: 'Export code or image' })).toBeVisible()
    await expect(menu.getByRole('button', { name: 'Submit to the community' })).toBeVisible()
    // The old browser-held "Submit for review" stays gone.
    await expect(menu.getByText(/submit for review/i)).toHaveCount(0)
  })

  test('the name starts as "<type> gradient" and is selected, so typing replaces it', async ({ page }) => {
    watch(page, 'designer naming a gradient')
    await signIn(page, { plan: 'free' })
    await openGradient(page)
    await saveButton(page).click()
    const field = menuOf(page).getByLabel('Project name')
    await expect(field).toHaveValue('Linear gradient')
    await expect(field).toBeFocused()
    await page.keyboard.type('Harbour dusk')
    await expect(field).toHaveValue('Harbour dusk')
  })

  test('Escape closes the menu and focus goes back to the trigger', async ({ page }) => {
    watch(page, 'keyboard designer dismissing Save or share')
    await signIn(page, { plan: 'free' })
    await openGradient(page)
    await saveButton(page).click()
    await expect(menuOf(page)).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(menuOf(page)).toHaveCount(0)
    await expect(saveButton(page)).toBeFocused()
    await expect(saveButton(page)).toHaveAttribute('aria-expanded', 'false')
  })

  test('a press outside closes the menu without pulling focus back to the trigger', async ({ page }) => {
    watch(page, 'designer clicking away from Save or share')
    await signIn(page, { plan: 'free' })
    await openGradient(page)
    await saveButton(page).click()
    await expect(menuOf(page)).toBeVisible()
    await page.locator('.gu-stagebox').click({ position: { x: 20, y: 20 } })
    await expect(menuOf(page)).toHaveCount(0)
    await expect(saveButton(page), 'focus belongs where the press landed').not.toBeFocused()
  })

  test('pressing the trigger again closes the menu and keeps focus on it', async ({ page }) => {
    watch(page, 'designer toggling Save or share')
    await signIn(page, { plan: 'free' })
    await openGradient(page)
    await saveButton(page).click()
    await expect(menuOf(page)).toBeVisible()
    await saveButton(page).click()
    await expect(menuOf(page)).toHaveCount(0)
    await expect(saveButton(page)).toBeFocused()
  })

  test('the Close button closes the menu and focus goes back to the trigger', async ({ page }) => {
    watch(page, 'designer closing Save or share with its X')
    await signIn(page, { plan: 'free' })
    await openGradient(page)
    await saveButton(page).click()
    await menuOf(page).getByRole('button', { name: 'Close' }).click()
    await expect(menuOf(page)).toHaveCount(0)
    await expect(saveButton(page)).toBeFocused()
  })
})

/* ── 2 · Saving ──────────────────────────────────────────────────────────── */

test.describe('saving a gradient to the account', () => {
  test('a signed-in member saves under the name in the field, the menu closes and a toast says so', async ({ page }) => {
    watch(page, 'member saving a gradient')
    const account = await signIn(page, { plan: 'free' })
    await openGradient(page)
    await saveButton(page).click()
    await menuOf(page).getByLabel('Project name').fill('Harbour dusk')
    await menuOf(page).getByRole('button', { name: 'Save', exact: true }).click()

    await expect(toastOf(page)).toContainText('Project saved')
    await expect(menuOf(page)).toHaveCount(0)
    await expect(saveButton(page)).toBeFocused()
    const saved = await storedProjects(page)
    expect(saved).toHaveLength(1)
    expect(saved[0].name).toBe('Harbour dusk')
    expect(saved[0].design.gradient.stops.map((s) => s.color)).toEqual(['#1F4B8E', '#3FA9A0'])
    expect(account.email).toBeTruthy()
  })

  test('Enter in the name field saves too', async ({ page }) => {
    watch(page, 'member pressing Enter to save a gradient')
    await signIn(page, { plan: 'free' })
    await openGradient(page)
    await saveButton(page).click()
    await menuOf(page).getByLabel('Project name').fill('Enter saves')
    await page.keyboard.press('Enter')
    await expect(toastOf(page)).toContainText('Project saved')
    expect((await storedProjects(page)).map((p) => p.name)).toEqual(['Enter saves'])
  })

  test('a free account at the cap is refused under the field, with the way forward, and nothing is written', async ({ page }) => {
    watch(page, 'free member at the project cap saving a gradient')
    // The free plan saves up to 3 projects (spec 72 reads the same number from the app).
    await signIn(page, { plan: 'free', projects: 3 })
    await openGradient(page)
    await saveButton(page).click()
    await menuOf(page).getByLabel('Project name').fill('One too many')
    await page.keyboard.press('Enter')

    const refusal = page.getByTestId('gradient-save-refusal')
    await expect(refusal).toContainText('You’ve used all 3 free projects. Replace one below, or see what Pro adds.')
    await expect(refusal.getByRole('link', { name: 'See what Pro adds' })).toHaveAttribute('href', '/plans')
    await expect(menuOf(page), 'the menu stays open over its own refusal').toBeVisible()
    await expect(page.locator('.toast-success.show')).toHaveCount(0)
    expect(await storedProjects(page)).toHaveLength(3)

    // Closing clears it, so a stale refusal cannot greet the next attempt.
    await page.keyboard.press('Escape')
    await saveButton(page).click()
    await expect(page.getByTestId('gradient-save-refusal')).toHaveCount(0)
  })

  test('Overwrite existing replaces that project instead of adding one, and its Undo puts it back', async ({ page }) => {
    watch(page, 'member overwriting a saved project with a gradient')
    await signIn(page, { plan: 'free', projects: 1 })
    await openGradient(page)
    await saveButton(page).click()
    const before = await storedProjects(page)
    expect(before).toHaveLength(1)
    await menuOf(page).getByRole('button', { name: 'Seeded Project 1' }).click()

    await expect(toastOf(page)).toContainText('Updated: Seeded Project 1')
    await expect(menuOf(page)).toHaveCount(0)
    const after = await storedProjects(page)
    expect(after, 'overwriting must not add a project').toHaveLength(1)
    expect(after[0].id).toBe(before[0].id)
    expect(after[0].design.gradient.stops.map((s) => s.color)).toEqual(['#1F4B8E', '#3FA9A0'])

    // The toast offers Undo, which puts the project's earlier design back.
    await toastOf(page).getByRole('button', { name: 'Undo' }).click()
    const undone = await storedProjects(page)
    expect(undone, 'undoing must not add or drop a project').toHaveLength(1)
    expect(undone[0].design, 'Undo restores the design the project held').toEqual(before[0].design)
  })

  // MUTATION: see the header ("doSave ... saveProject(name)").
  test('a visitor who signs in at the gate gets the gradient saved once, with no reload', async ({ page }) => {
    watch(page, 'visitor signing in part-way through saving a gradient')
    await signIn(page, { plan: 'free', lateSignIn: true, returning: false })
    await openGradient(page)
    await saveButton(page).click()
    await menuOf(page).getByLabel('Project name').fill('Late gradient')
    await menuOf(page).getByRole('button', { name: 'Save', exact: true }).click()
    await logInAtTheGate(page)

    await expect(toastOf(page), 'the save that was waiting on the account never ran').toContainText('Project saved')
    await expect(page.getByTestId('gradient-save-refusal')).toHaveCount(0)
    await expect(menuOf(page)).toHaveCount(0)
    // The toast is up: the effect has run. Let one more frame land so a second,
    // late save would have shown itself before the count.
    await nextFrames(page)
    const saved = await storedProjects(page)
    expect(saved, 'the hand-off saved other than exactly once').toHaveLength(1)
    expect(saved[0].name).toBe('Late gradient')
  })

  test('a visitor who closes the sign-in gate saves nothing', async ({ page }) => {
    watch(page, 'visitor dismissing the sign-in gate at Save')
    await signIn(page, { plan: 'free', lateSignIn: true, returning: false })
    await openGradient(page)
    await saveButton(page).click()
    await menuOf(page).getByRole('button', { name: 'Save', exact: true }).click()
    await expect(page.locator('#ui-login-title')).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(page.locator('#ui-login-title')).toHaveCount(0)
    expect(await storedProjects(page)).toHaveLength(0)
    // Escape on the sign-in took only the dialog: the menu is still there.
    await expect(menuOf(page)).toBeVisible()
  })

  // MUTATION: see the header ("drop the `if (!name)` line").
  test('an empty name on the gradient is refused in words under the field, and nothing is saved', async ({ page }) => {
    watch(page, 'member saving a gradient with no name')
    await signIn(page, { plan: 'free' })
    await openGradient(page)
    await saveButton(page).click()
    const field = menuOf(page).getByLabel('Project name')
    await field.fill('   ')
    await menuOf(page).getByRole('button', { name: 'Save', exact: true }).click()

    await expect(menuOf(page).getByRole('alert')).toHaveText('Name the project to save it.')
    await expect(field).toHaveAttribute('aria-invalid', 'true')
    await expect(menuOf(page)).toBeVisible()
    expect(await storedProjects(page)).toHaveLength(0)
    await expect(page.locator('.toast-success.show')).toHaveCount(0)

    // Typing clears the refusal.
    await field.fill('Named now')
    await expect(menuOf(page).getByRole('alert')).toHaveCount(0)
    await expect(field).not.toHaveAttribute('aria-invalid', 'true')
  })

  test('a signed-out visitor with an empty name meets the sign-in first, not a complaint about the name', async ({ page }) => {
    watch(page, 'visitor pressing Save with no name')
    await signIn(page, { plan: 'free', lateSignIn: true, returning: false })
    await openGradient(page)
    await saveButton(page).click()
    await menuOf(page).getByLabel('Project name').fill('')
    await menuOf(page).getByRole('button', { name: 'Save', exact: true }).click()
    await expect(page.locator('#ui-login-title')).toBeVisible()
    await expect(menuOf(page).getByRole('alert')).toHaveCount(0)
  })

  test.describe('on a phone', () => {
    test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })

    test('a signed-in member saves from the sheet under the name they type', async ({ page }) => {
      watch(page, 'phone member saving a gradient')
      await signIn(page, { plan: 'free' })
      await openGradient(page)
      expect(isPhone(page)).toBe(true)
      await saveButton(page).click()
      await menuOf(page).getByLabel('Project name').fill('Phone save')
      await menuOf(page).getByRole('button', { name: 'Save', exact: true }).click()
      await expect(toastOf(page)).toContainText('Project saved')
      await expect(menuOf(page)).toHaveCount(0)
      expect((await storedProjects(page)).map((p) => p.name)).toEqual(['Phone save'])
    })
  })
})

/* ── 2b · The palette shares the menu and the fixes ──────────────────────── */

test.describe('Save or share on the palette (same component)', () => {
  const PALETTE = '/create/palette?c=1F4B8E,2E7BB8,3FA9A0'
  const paletteMenu = (page) => page.getByRole('dialog', { name: 'Save, share and export this palette' })

  // MUTATION: see the header ("PaletteBuilder.jsx doSave ... saveProject(name)").
  test('a visitor who signs in at the gate gets the palette saved once, with no reload', async ({ page }) => {
    watch(page, 'visitor signing in part-way through saving a palette')
    await signIn(page, { plan: 'free', lateSignIn: true, returning: false })
    await go(page, PALETTE)
    await saveButton(page).click()
    await paletteMenu(page).getByLabel('Project name').fill('Late palette')
    await paletteMenu(page).getByRole('button', { name: 'Save', exact: true }).click()
    await logInAtTheGate(page)

    await expect(toastOf(page), 'the save that was waiting on the account never ran').toContainText('Project saved')
    await expect(page.getByTestId('palette-save-refusal')).toHaveCount(0)
    await expect(paletteMenu(page)).toHaveCount(0)
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))))
    const saved = await storedProjects(page)
    expect(saved, 'the hand-off saved other than exactly once').toHaveLength(1)
    expect(saved[0].name).toBe('Late palette')
    expect(saved[0].design.palette.colors.slice(0, 3)).toEqual(['#1F4B8E', '#2E7BB8', '#3FA9A0'])
  })

  // MUTATION: see the header ("PaletteBuilder.jsx doSave: drop the `if (!name)` line").
  test('an empty name on the palette is refused in words under the field, and nothing is saved', async ({ page }) => {
    watch(page, 'member saving a palette with no name')
    await signIn(page, { plan: 'free' })
    await go(page, PALETTE)
    await saveButton(page).click()
    const field = paletteMenu(page).getByLabel('Project name')
    await field.fill('')
    await paletteMenu(page).getByRole('button', { name: 'Save', exact: true }).click()

    await expect(paletteMenu(page).getByRole('alert')).toHaveText('Name the project to save it.')
    await expect(field).toHaveAttribute('aria-invalid', 'true')
    await expect(paletteMenu(page)).toBeVisible()
    expect(await storedProjects(page)).toHaveLength(0)

    await field.fill('Named now')
    await expect(paletteMenu(page).getByRole('alert')).toHaveCount(0)
  })

  test('the palette menu still opens, names a project and saves for a signed-in member', async ({ page }) => {
    watch(page, 'member saving a palette')
    await signIn(page, { plan: 'free' })
    await go(page, PALETTE)
    await saveButton(page).click()
    await paletteMenu(page).getByLabel('Project name').fill('Harbour palette')
    await page.keyboard.press('Enter')
    await expect(toastOf(page)).toContainText('Project saved')
    expect((await storedProjects(page)).map((p) => p.name)).toEqual(['Harbour palette'])
  })
})

/* ── 3 · Share ───────────────────────────────────────────────────────────── */

const COMMUNITY_ROW = 'Submit to the community'
const submitDialog = (page) => page.getByRole('dialog', { name: 'Submit gradient to the community' })

test.describe('share rows on the gradient', () => {
  // MUTATION: see the header ("copyLink ... name: 'x'").
  test('Copy link writes the share URL, and leaves gn off while the gradient has no name', async ({ page }) => {
    watch(page, 'designer copying a link to an unnamed gradient')
    await grantClipboard(page)
    await signIn(page, { plan: 'free' })
    await openGradient(page)
    await saveButton(page).click()
    await menuOf(page).getByRole('button', { name: 'Copy link to this gradient' }).click()

    await expect(toastOf(page)).toContainText('Link copied')
    const origin = new URL(page.url()).origin
    const link = await readClipboard(page)
    expect(link).toBe(`${origin}${COPY_LINK}`)
    expect(link).not.toContain('gn=')
    await expect(menuOf(page)).toHaveCount(0)
    await expect(saveButton(page)).toBeFocused()
  })

  test('Copy link works for a signed-out visitor (a link is not an export)', async ({ page }) => {
    watch(page, 'visitor copying a gradient link')
    await grantClipboard(page)
    await openGradient(page)
    await saveButton(page).click()
    await menuOf(page).getByRole('button', { name: 'Copy link to this gradient' }).click()
    await expect(toastOf(page)).toContainText('Link copied')
    await expect(page.locator('#ui-login-title')).toHaveCount(0)
    expect(await readClipboard(page)).toContain('gs=1F4B8E-0_3FA9A0-100')
  })

  test('a copied link opens the gradient the person had, edit and all', async ({ page }) => {
    watch(page, 'designer sharing an edited gradient by link')
    await grantClipboard(page)
    await openGradient(page)
    await hexField(page).fill('#C0392B')
    await expect(handles(page).first()).toHaveAttribute('aria-label', /#C0392B/)
    await saveButton(page).click()
    await menuOf(page).getByRole('button', { name: 'Copy link to this gradient' }).click()
    await expect(toastOf(page)).toContainText('Link copied')
    const link = await readClipboard(page)
    expect(link).toContain('gs=C0392B-0_3FA9A0-100')

    // Someone else opens it.
    const other = await page.context().newPage()
    await go(other, link)
    await expectEditor(other)
    expect(await stopHexes(other)).toEqual([{ n: 1, hex: '#C0392B', p: 0 }, { n: 2, hex: '#3FA9A0', p: 100 }])
    await other.close()
  })

  test('Copy link says so when the browser refuses the clipboard', async ({ page }) => {
    watch(page, 'designer whose clipboard is blocked')
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        value: { writeText: () => Promise.reject(new Error('denied')), readText: () => Promise.resolve('') },
      })
    })
    await openGradient(page)
    await saveButton(page).click()
    await menuOf(page).getByRole('button', { name: 'Copy link to this gradient' }).click()
    await expect(page.locator('.toast-error.show')).toContainText('Couldn’t copy the link')
    await expect(page.locator('.toast-success.show')).toHaveCount(0)
  })

  test('there is no Submit for review on the page, and submitting is only in the menu', async ({ page }) => {
    watch(page, 'designer looking for the old submit button')
    await signIn(page, { plan: 'free' })
    await openGradient(page)
    await expect(saveButton(page)).toBeVisible()
    await expect(page.getByRole('button', { name: /submit/i })).toHaveCount(0)
    await saveButton(page).click()
    await expect(page.getByRole('button', { name: /submit for review/i })).toHaveCount(0)
    await expect(page.getByRole('button', { name: COMMUNITY_ROW })).toHaveCount(1)
  })

  test('a mesh cannot be submitted, and the row says why', async ({ page }) => {
    watch(page, 'member looking at Submit on a mesh')
    await signIn(page, { plan: 'pro' })
    await openGradient(page, { use: 'wall' })
    await showTab(page, 'Shape')
    await controls(page).getByRole('button', { name: 'Mesh', exact: true }).click()
    await expect(controls(page).getByRole('button', { name: 'Mesh', exact: true })).toHaveAttribute('aria-pressed', 'true')
    await saveButton(page).click()
    const row = menuOf(page).getByRole('button', { name: COMMUNITY_ROW })
    await expect(row).toHaveAttribute('aria-disabled', 'true')
    await expect(menuOf(page).getByText(/Meshes can.t be submitted yet/)).toBeVisible()
    await row.click({ force: true })
    await expect(submitDialog(page)).toHaveCount(0)
    await expect(page.locator('#ui-login-title')).toHaveCount(0)
  })

  // Seam: the Save or share menu -> "Submit to the community" -> the dialog.
  // The write is community-submissions only; the browser queue key is never written.
  test('signed in: submits a pending gradient to the account queue and says where to see it', async ({ page }) => {
    watch(page, 'member submitting a gradient')
    await signIn(page, { plan: 'free' })
    await page.addInitScript(() => localStorage.setItem('vs-community-handle', 'freya_free'))
    await openGradient(page)
    await saveButton(page).click()
    await menuOf(page).getByRole('button', { name: COMMUNITY_ROW }).click()
    const dialog = submitDialog(page)
    await expect(dialog).toBeVisible()
    await expect(dialog).toContainText('A reviewer checks every submission before it appears')
    await dialog.getByLabel('Gradient name for the community').fill('Harbour fade')
    await dialog.getByRole('button', { name: 'Submit gradient' }).click()
    await expect(page.getByTestId('community-submit-done')).toContainText('Your submissions')
    await expect(dialog.getByRole('link', { name: 'See your submissions' })).toHaveAttribute('href', '/discover/gradients')
    // Nothing is written to the browser queue.
    expect(await page.evaluate(() => localStorage.getItem('vs-gradient-submissions'))).toBeNull()
  })

  test('a refused write keeps the form and shows an inline error, never a success', async ({ page }) => {
    watch(page, 'member whose submission is refused')
    await signIn(page, { plan: 'free', deny: ['community-submissions'] })
    await page.addInitScript(() => localStorage.setItem('vs-community-handle', 'freya_free'))
    await openGradient(page)
    await saveButton(page).click()
    await menuOf(page).getByRole('button', { name: COMMUNITY_ROW }).click()
    const dialog = submitDialog(page)
    await dialog.getByLabel('Gradient name for the community').fill('Harbour fade')
    await dialog.getByRole('button', { name: 'Submit gradient' }).click()
    await expect(page.getByTestId('community-submit-error')).toBeVisible()
    await expect(page.getByTestId('community-submit-done')).toHaveCount(0)
    await expect(dialog.getByLabel('Gradient name for the community')).toHaveValue('Harbour fade')
  })

  test('signed out: the menu row asks to sign in, then opens the form', async ({ page }) => {
    watch(page, 'visitor trying to submit')
    await openGradient(page)
    await saveButton(page).click()
    await menuOf(page).getByRole('button', { name: COMMUNITY_ROW }).click()
    await expect(page.locator('#ui-login-title')).toBeVisible()
    await expect(submitDialog(page)).toHaveCount(0)
  })
})

/* ── 3b · Code and images: the panel footer and the Export dialog ─────────── */

// The code a person copies used to sit in the Save menu and the code well. Now the panel
// footer (the sheet's Export tab on a phone) holds the use's own export, and "More formats"
// opens the Export dialog with every format.
const footer = (page) => controls(page).locator('pre.gu-code')
const exportDialog = (page) => page.getByRole('dialog', { name: 'Export' })
const FORMAT_ROWS = {
  css: /^Copy CSS(?! variable)/,
  cssvar: /^Copy CSS variable/,
  tw: /^Copy Tailwind/,
  svg: /^SVG/,
}
const dockButton = (dialog) => dialog.locator('.gu-xd-dock').getByRole('button')
const widthOf = async (loc) => Math.round((await loc.boundingBox()).width * 100) / 100

/** Open the Export dialog from the panel footer's More formats (the sheet's Export tab on a phone). */
async function openExport(page) {
  await showTab(page, 'Export')
  await controls(page).getByRole('button', { name: 'More formats' }).click()
  const dialog = exportDialog(page)
  await expect(dialog).toBeVisible()
  return dialog
}

for (const screen of [{ w: 1440, h: 900, touch: false }, { w: 390, h: 844, touch: true }]) {
  test.describe(`copying code at ${screen.w}px`, () => {
    test.use({ viewport: { width: screen.w, height: screen.h }, hasTouch: screen.touch, isMobile: screen.touch })

    test('the footer shows the hero’s CSS and Copy CSS writes it, saying Copied without changing width', async ({ page }) => {
      watch(page, `designer copying CSS from the footer at ${screen.w}px`)
      await grantClipboard(page)
      await openGradient(page, { use: 'hero' })
      await showTab(page, 'Export')
      await expect(footer(page)).toHaveText(CSS_SNIPPET)
      const copy = controls(page).getByRole('button', { name: /^Copy CSS/ })
      const idle = await widthOf(copy)
      await copy.click()
      await expect(copy.locator('.gu-cp')).toHaveClass(/gu-on/)
      expect(await widthOf(copy), 'the button moved when it said Copied').toBe(idle)
      expect(await readClipboard(page)).toBe(CSS_SNIPPET)
      // The swap is a beat, not a state: it goes back by itself.
      await expect(copy.locator('.gu-cp')).not.toHaveClass(/gu-on/)
      await expect(page.locator('#ui-login-title'), 'free code needs no account').toHaveCount(0)
    })

    test('CSS only offers CSS, Variable and Tailwind, and Copy writes the one that is showing', async ({ page }) => {
      watch(page, `designer switching code formats at ${screen.w}px`)
      await grantClipboard(page)
      await openGradient(page, { use: 'css' })
      await showTab(page, 'Export')
      const tab = (name) => controls(page).getByRole('tab', { name, exact: true })

      await expect(tab('CSS')).toHaveAttribute('aria-selected', 'true')
      await expect(footer(page)).toHaveText(CSS_SNIPPET)
      await controls(page).getByRole('button', { name: /^Copy CSS(?! variable)/ }).click()
      expect(await readClipboard(page)).toBe(CSS_SNIPPET)

      await tab('Variable').click()
      await expect(tab('Variable')).toHaveAttribute('aria-selected', 'true')
      await expect(footer(page)).toHaveText(CSS_VARIABLE)
      await controls(page).getByRole('button', { name: /^Copy CSS variable/ }).click()
      expect(await readClipboard(page)).toMatch(CSS_VARIABLE)

      await tab('Tailwind').click()
      await expect(footer(page)).toHaveText(`${TAILWIND_V3}\n${TAILWIND_V4}`)
      await controls(page).getByRole('button', { name: /^Copy Tailwind/ }).click()
      expect(await readClipboard(page)).toBe(`${TAILWIND_V3}\n${TAILWIND_V4}`)
    })

    test('More formats opens the Export dialog on the hero’s own row, and it copies CSS', async ({ page }) => {
      watch(page, `designer opening the Export dialog at ${screen.w}px`)
      await grantClipboard(page)
      await openGradient(page, { use: 'hero' })
      const dialog = await openExport(page)
      await expect(dialog.getByRole('radio', { name: FORMAT_ROWS.css })).toHaveAttribute('aria-checked', 'true')
      await expect(dialog.getByText('SVG and PNG need a free account.'), 'code is free').toHaveCount(0)
      await dockButton(dialog).click()
      expect(await readClipboard(page)).toBe(CSS_SNIPPET)
      await page.keyboard.press('Escape')
      await expect(dialog).toHaveCount(0)
    })

    test('the Export dialog copies the CSS variable and the Tailwind class', async ({ page }) => {
      watch(page, `designer copying variable and Tailwind at ${screen.w}px`)
      await grantClipboard(page)
      await openGradient(page, { use: 'css' })
      const dialog = await openExport(page)
      await dialog.getByRole('radio', { name: FORMAT_ROWS.cssvar }).click()
      await expect(dialog.getByRole('radio', { name: FORMAT_ROWS.cssvar })).toHaveAttribute('aria-checked', 'true')
      await dockButton(dialog).click()
      expect(await readClipboard(page)).toMatch(CSS_VARIABLE)

      await dialog.getByRole('radio', { name: FORMAT_ROWS.tw }).click()
      await dockButton(dialog).click()
      expect(await readClipboard(page)).toBe(`${TAILWIND_V3}\n${TAILWIND_V4}`)
    })
  })
}

test.describe('the Export dialog and SVG', () => {
  test('the Save menu’s Export code or image row opens the Export dialog', async ({ page }) => {
    watch(page, 'designer going from Save or share to Export')
    await openGradient(page)
    await saveButton(page).click()
    await menuOf(page).getByRole('button', { name: 'Export code or image' }).click()
    await expect(exportDialog(page)).toBeVisible()
    await expect(menuOf(page)).toHaveCount(0)
  })

  // MUTATION: see the header (ExportDialog.jsx `caps.exports.svg &&`).
  test('the Export dialog has no SVG row for a Conic gradient, and has one for a Linear', async ({ page }) => {
    watch(page, 'visitor on a conic gradient looking at the export rows')
    await openGradient(page, { use: 'css', type: 'conic', angle: 90 })
    const dialog = await openExport(page)
    await expect(dialog.getByRole('radio', { name: FORMAT_ROWS.css })).toBeVisible()
    await expect(dialog.getByRole('radio', { name: FORMAT_ROWS.svg }), 'conic has no SVG form, so the row is not drawn').toHaveCount(0)
    await page.keyboard.press('Escape')
    await expect(dialog).toHaveCount(0)

    // The same page on Linear (the Shape type pills) has the row.
    await controls(page).getByRole('button', { name: 'Linear', exact: true }).click()
    const again = await openExport(page)
    await expect(again.getByRole('radio', { name: FORMAT_ROWS.svg })).toBeVisible()
  })

  test('a signed-in member downloads the SVG file', async ({ page }) => {
    watch(page, 'member downloading a gradient as SVG')
    await signIn(page, { plan: 'free' })
    await openGradient(page)
    const dialog = await openExport(page)
    await dialog.getByRole('radio', { name: FORMAT_ROWS.svg }).click()
    await expect(dockButton(dialog)).toContainText('Download SVG')
    const waiting = page.waitForEvent('download')
    await dockButton(dialog).click()
    expect((await waiting).suggestedFilename()).toMatch(/^gradient-[a-z0-9-]+\.svg$/)
  })

  test('a signed-out visitor is asked for an account first and downloads nothing', async ({ page }) => {
    watch(page, 'visitor trying to download an SVG')
    const downloads = []
    page.on('download', (d) => downloads.push(d))
    await openGradient(page)
    const dialog = await openExport(page)
    await dialog.getByRole('radio', { name: FORMAT_ROWS.svg }).click()
    // Signed out, the dialog says up front that a file needs a free account.
    await expect(dialog.getByText('SVG and PNG need a free account.')).toBeVisible()
    await dockButton(dialog).click()
    await expect(page.locator('#ui-login-title')).toBeVisible()
    await expect(page.getByRole('dialog', { name: /create your free account/i })).toContainText('download this gradient as an SVG')
    expect(downloads).toHaveLength(0)
  })
})

/* ── 4 · The gallery's "Your submissions" ─────────────────────────────────── */

const LEGACY_KEY = 'vs-gradient-submissions'
const legacyEntry = {
  id: 'g-old-ocean',
  name: 'Old ocean',
  author: 'Freya Free',
  type: 'Linear',
  angle: 45,
  stops: [{ color: '#0B3C5D', position: 0 }, { color: '#328CC1', position: 100 }],
  status: 'pending',
  submittedAt: 1760000000000,
}
const seedLegacy = (page) => page.addInitScript(([key, entry]) => {
  localStorage.setItem(key, JSON.stringify([entry]))
}, [LEGACY_KEY, legacyEntry])
const queueDoc = (id, over) => ({
  [`community-submissions/${id}`]: {
    kind: 'gradient',
    name: 'Harbour fade',
    authorUid: 'test-uid-free',
    authorName: 'Freya Free',
    status: 'pending',
    payload: { type: 'Linear', angle: 90, stops: [{ color: '#1F4B8E', position: 0 }, { color: '#3FA9A0', position: 100 }] },
    createdAt: '2026-10-20T09:00:00.000Z',
    ...over,
  },
})
const submissionsOf = (page) => page.locator('section.grg-queue')

test.describe('gradient gallery · Your submissions', () => {
  // MUTATION: see the header ("GradientGallery.jsx ... legacy").
  test('signed out, gradients left in this browser get one note and a sign-in, not a list', async ({ page }) => {
    watch(page, 'visitor with gradients left from an earlier visit')
    await seedLegacy(page)
    await go(page, '/discover/gradients')

    const section = submissionsOf(page)
    await expect(section.getByRole('heading', { name: 'Your submissions' })).toBeVisible()
    await expect(section).toContainText('1 gradient from this browser is waiting. Sign in to keep it with your account.')
    await expect(section.getByRole('button', { name: 'Sign in' })).toBeVisible()
    // Not listed, and not in the browse grid either: they were never published.
    await expect(page.getByText('Old ocean')).toHaveCount(0)
    await expect(section.locator('.grg-queue-item')).toHaveCount(0)
    // Looking at the page never changes what the browser holds.
    const kept = await page.evaluate((k) => JSON.parse(localStorage.getItem(k)), LEGACY_KEY)
    expect(kept).toEqual([legacyEntry])

    await section.getByRole('button', { name: 'Sign in' }).click()
    await expect(page.locator('#ui-login-title')).toBeVisible()
  })

  test('signed out with nothing left in the browser, there is no Your submissions section', async ({ page }) => {
    watch(page, 'visitor with a clean browser')
    await go(page, '/discover/gradients')
    await expect(page.getByRole('heading', { name: /gradient/i }).first()).toBeVisible()
    await expect(submissionsOf(page)).toHaveCount(0)
    await expect(page.getByText(/from this browser (is|are) waiting/)).toHaveCount(0)
  })

  // MUTATION: see the header ("GradientGallery.jsx ... listMySubmissions").
  test('signed in, the list is the account’s own pending gradients, and Withdraw removes one', async ({ page }) => {
    watch(page, 'member checking their submitted gradients')
    await signIn(page, {
      plan: 'free',
      docs: {
        ...queueDoc('mine-1', {}),
        ...queueDoc('mine-2', { name: 'Dune glow', createdAt: '2026-10-21T09:00:00.000Z', payload: { type: 'Radial', angle: 0, stops: [{ color: '#C1440E', position: 0 }, { color: '#F2C078', position: 100 }] } }),
        ...queueDoc('not-mine', { name: 'Someone else’s', authorUid: 'test-uid-stranger', authorName: 'A Stranger' }),
        ...queueDoc('withdrawn-one', { name: 'Already withdrawn', status: 'withdrawn' }),
        ...queueDoc('a-palette', { name: 'A palette entry', kind: 'palette' }),
      },
    })
    await go(page, '/discover/gradients')

    const section = submissionsOf(page)
    await expect(section.getByRole('heading', { name: 'Your submissions' })).toBeVisible()
    await expect(section.locator('.grg-queue-item')).toHaveCount(2)
    await expect(section).toContainText('Harbour fade')
    await expect(section).toContainText('Dune glow')
    await expect(section).toContainText('Pending review')
    await expect(section).not.toContainText('Someone else’s')
    await expect(section).not.toContainText('Already withdrawn')
    await expect(section).not.toContainText('A palette entry')
    // Signed in, the legacy sign-in note does not show.
    await expect(page.getByText(/from this browser (is|are) waiting/)).toHaveCount(0)

    const harbour = section.locator('.grg-queue-item').filter({ hasText: 'Harbour fade' })
    await expect(harbour.getByRole('link', { name: 'Open' }))
      .toHaveAttribute('href', '/create/gradient?gs=1F4B8E-0_3FA9A0-100&gt=linear&ga=90&gn=Harbour%20fade&src=link')
    await harbour.getByRole('button', { name: 'Withdraw' }).click()
    await expect(toastOf(page)).toContainText('Submission withdrawn')
    await expect(section.locator('.grg-queue-item')).toHaveCount(1)
    await expect(section).not.toContainText('Harbour fade')
    await expect(section).toContainText('Dune glow')
  })

  test('signed in with gradients left in the browser, nothing moves until the member presses Keep', async ({ page }) => {
    watch(page, 'member whose old browser-held gradient is asked about')
    await seedLegacy(page)
    await signIn(page, { plan: 'free' })
    await go(page, '/discover/gradients')

    const ask = page.getByRole('group', { name: 'Gradients from this browser' })
    await expect(ask).toContainText('1 gradient from this browser is waiting. Keep it with this account?')
    // The question has its own heading; "Your submissions" is for what the account holds.
    await expect(page.getByRole('heading', { name: 'Left in this browser' })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Your submissions' })).toHaveCount(0)
    // Asked, not moved: the account holds nothing yet and the browser still has it.
    await expect(submissionsOf(page).locator('.grg-queue-item')).toHaveCount(0)
    await expect(toastOf(page)).toHaveCount(0)
    expect(await page.evaluate((k) => JSON.parse(localStorage.getItem(k)), LEGACY_KEY)).toEqual([legacyEntry])

    await ask.getByRole('button', { name: 'Keep' }).click()
    await expect(toastOf(page)).toContainText('Kept 1 gradient from this browser with your account')
    const section = submissionsOf(page)
    await expect(section.locator('.grg-queue-item')).toHaveCount(1)
    await expect(section).toContainText('Old ocean')
    await expect(section).toContainText('Pending review')
    await expect(ask).toHaveCount(0)
    await expect.poll(() => page.evaluate((k) => localStorage.getItem(k), LEGACY_KEY)).toBeNull()
  })

  // MUTATION: useGradientSubmissionMigration.js drop `|| inFlight.has(user.uid)` AND the
  // button's `disabled={busy}`: the second press starts a second run.
  test('a double press on Keep keeps the gradient once and says so once', async ({ page }) => {
    watch(page, 'member double-pressing Keep')
    await seedLegacy(page)
    await signIn(page, { plan: 'free' })
    await go(page, '/discover/gradients')
    const ask = page.getByRole('group', { name: 'Gradients from this browser' })
    await ask.getByRole('button', { name: 'Keep' }).dblclick()
    await expect(toastOf(page)).toContainText('Kept 1 gradient from this browser with your account')
    await expect(submissionsOf(page).locator('.grg-queue-item')).toHaveCount(1)
    // A second run would end in "already with your account" and replace the toast.
    await page.waitForTimeout(600) // negative check: nothing further may happen, so there is nothing to wait for
    await expect(toastOf(page)).not.toContainText('already')
    await expect(submissionsOf(page).locator('.grg-queue-item')).toHaveCount(1)
  })

  test('"Not mine" moves nothing and puts the question away', async ({ page }) => {
    watch(page, 'member who does not own the browser-held gradient')
    await seedLegacy(page)
    await signIn(page, { plan: 'free' })
    await go(page, '/discover/gradients')

    const ask = page.getByRole('group', { name: 'Gradients from this browser' })
    await ask.getByRole('button', { name: 'Not mine' }).click()
    await expect(ask).toHaveCount(0)
    await expect(submissionsOf(page).locator('.grg-queue-item')).toHaveCount(0)
    expect(await page.evaluate((k) => JSON.parse(localStorage.getItem(k)), LEGACY_KEY), 'nothing may be removed').toEqual([legacyEntry])
  })

  // The gallery's "Make your own" call to action is for Pro viewers only, so it
  // is held in 57-palette-moods-and-gallery-cta.spec.js, which signs in as Pro.
})

/* ── 5 · The legacy-gradients prompt does not move the editor ─────────────── */

// The prompt about browser-held gradients mounts after the account answers. It sits
// below the workspace, so the stage, the rail and the controls must not move when it appears.
test.describe('the legacy-gradients prompt does not move the editor', () => {
  for (const screen of [{ w: 1440, h: 900 }, { w: 390, h: 844 }]) {
    test(`at ${screen.w}px the stage, rail and controls stay put when the prompt mounts after the account answers`, async ({ page }) => {
      watch(page, `member with browser-held gradients at ${screen.w}px`)
      await page.setViewportSize({ width: screen.w, height: screen.h })
      await seedLegacy(page)
      await signIn(page, { plan: 'free', authDelay: 2500 })
      await openGradient(page)

      const top = (sel) => page.locator(sel).first().evaluate((el) => Math.round((el.getBoundingClientRect().top + scrollY) * 10) / 10)
      const SPOTS = ['.gu-stagebox', '.gu-railwrap', 'aside[aria-label="Controls"]']
      const before = {}
      for (const s of SPOTS) before[s] = await top(s)
      // POSITIVE CONTROL: this really is the window before the account is known.
      await expect(page.locator('.gu-keep')).toHaveCount(0)

      await expect(page.locator('.gu-keep')).toBeVisible({ timeout: 10000 })
      const after = {}
      for (const s of SPOTS) after[s] = await top(s)
      expect(after, 'something above the prompt moved when it mounted').toEqual(before)
      await expect(page.locator('.gu-keep').getByRole('group', { name: 'Gradients from this browser' })).toBeVisible()
    })
  }
})

/* ── 6 · Save waits for the account ──────────────────────────────────────── */

test.describe('Save waits for the account', () => {
  const tools = [
    { tool: 'gradient', open: (page) => openGradient(page), dialog: menuOf },
    { tool: 'palette', open: (page) => go(page, PALETTE_URL), dialog: paletteMenuOf },
  ]
  for (const t of tools) {
    // MUTATION: SaveShareMenu.jsx remove `disabled={busy}` and the `if (busy) return`
    test(`on the ${t.tool}, Save is disabled and busy until the signed-in account answers, and a press before then does nothing`, async ({ page }) => {
      watch(page, `member pressing Save on the ${t.tool} before the account has answered`)
      await signIn(page, { plan: 'free', authDelay: 2500 })
      await t.open(page)
      await saveButton(page).click()
      const menu = t.dialog(page)
      const save = menu.getByRole('button', { name: 'Save', exact: true })
      await expect(save).toBeVisible()
      await expect(save, 'still checking the account').toBeDisabled()
      await expect(save).toHaveAttribute('aria-busy', 'true')

      // Enter in the field is the other way to press Save; it must not reach the
      // sign-in prompt a signed-in person would never have met.
      await menu.getByLabel('Project name').fill('Too early')
      await page.keyboard.press('Enter')
      await expect(page.locator('#ui-login-title')).toHaveCount(0)
      expect(await storedProjects(page)).toHaveLength(0)

      // The account answers: Save is live and saves without any sign-in.
      await expect(save).toBeEnabled({ timeout: 10000 })
      await expect(save).not.toHaveAttribute('aria-busy', /.*/)
      await save.click()
      await expect(toastOf(page)).toContainText('Project saved')
      await expect(page.locator('#ui-login-title')).toHaveCount(0)
      expect((await storedProjects(page)).map((p) => p.name)).toEqual(['Too early'])
    })
  }

  test('a visitor who is really signed out is not held: Save is enabled and goes to the sign-in', async ({ page }) => {
    watch(page, 'signed-out visitor pressing Save')
    await signIn(page, { plan: 'free', lateSignIn: true, returning: false })
    await openGradient(page)
    await saveButton(page).click()
    const save = menuOf(page).getByRole('button', { name: 'Save', exact: true })
    await expect(save).toBeEnabled()
    await save.click()
    await expect(page.locator('#ui-login-title')).toBeVisible()
  })
})

test.describe('a repeat Save with an empty name', () => {
  // MUTATION: SaveShareMenu.jsx remove the `if (nameError) { inputRef...focus(); setPressed(...) }` block
  //   -> focus stays on the Save button, and the alert node is the same one
  for (const t of [
    { tool: 'gradient', open: (page) => openGradient(page), dialog: menuOf },
    { tool: 'palette', open: (page) => go(page, PALETTE_URL), dialog: paletteMenuOf },
  ]) {
    test(`on the ${t.tool}, pressing Save again returns focus to the field and announces the refusal again`, async ({ page }) => {
      watch(page, `member pressing Save twice with no name on the ${t.tool}`)
      await signIn(page, { plan: 'free' })
      await t.open(page)
      await saveButton(page).click()
      const menu = t.dialog(page)
      const field = menu.getByLabel('Project name')
      const save = menu.getByRole('button', { name: 'Save', exact: true })
      await field.fill('')
      await save.click()
      const alert = menu.getByRole('alert')
      await expect(alert).toHaveText('Name the project to save it.')
      await expect(field, 'the first refusal sends focus to the field').toBeFocused()

      // Keep a handle on this very alert: a screen reader reads a NEW one.
      const first = await alert.elementHandle()
      // The person moves on to the button again; the same refusal is already showing.
      await save.click()
      await expect(field, 'the repeat press sends focus back to the field').toBeFocused()
      await expect(alert).toHaveText('Name the project to save it.')
      expect(await first.evaluate((n) => n.isConnected), 'the old alert was replaced by a new one').toBe(false)
      expect(await storedProjects(page)).toHaveLength(0)

      // And again by keyboard: Enter in the field remounts it too.
      const second = await alert.elementHandle()
      await page.keyboard.press('Enter')
      await expect.poll(() => second.evaluate((n) => n.isConnected)).toBe(false)
      await expect(alert).toHaveCount(1)
    })
  }
})

/* ── 7 · The menu's size on touch, and where it becomes a sheet ───────────── */

test.describe('the save sheet on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })

  // MUTATION: save-share-menu.css remove both `box-shadow: 0 -8px 40px ...` lines in the sheet rules
  test('the bottom sheet casts its shadow upward', async ({ page }) => {
    watch(page, 'phone designer opening the Save sheet')
    await signIn(page, { plan: 'free' })
    await openGradient(page)
    await saveButton(page).click()
    await expect(menuOf(page)).toBeVisible()
    await menuOf(page).evaluate((el) => Promise.all(el.getAnimations({ subtree: true }).map((a) => a.finished)))
    const shadow = await menuOf(page).evaluate((el) => getComputedStyle(el).boxShadow)
    // rgba(0, 0, 0, 0.28) 0px -8px 40px 0px: a negative y offset, so it falls above the sheet.
    expect(shadow).toMatch(/0px -8px 40px/)
  })
})

test.describe('Save or share menu geometry on the gradient', () => {
  test.describe('on a phone', () => {
    test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })

    test('the name field, Save and the rows are 44px tall on a coarse pointer', async ({ page }) => {
      watch(page, 'phone designer opening Save or share')
      await signIn(page, { plan: 'free' })
      await openGradient(page)
      expect(await page.evaluate(() => matchMedia('(pointer: coarse)').matches)).toBe(true)
      await saveButton(page).click()
      const menu = menuOf(page)
      await expect(menu).toBeVisible()
      const heights = {}
      for (const [label, loc] of [
        ['name field', menu.getByLabel('Project name')],
        ['Save', menu.getByRole('button', { name: 'Save', exact: true })],
        ['Copy link', menu.getByRole('button', { name: 'Copy link to this gradient' })],
        ['Export', menu.getByRole('button', { name: 'Export code or image' })],
        ['Submit', menu.getByRole('button', { name: COMMUNITY_ROW })],
      ]) heights[label] = Math.round((await loc.boundingBox()).height * 10) / 10
      for (const [label, h] of Object.entries(heights)) expect(h, `${label} is ${h}px tall`).toBeGreaterThanOrEqual(44)
      // The trigger is a touch target too.
      expect((await saveButton(page).boundingBox()).height).toBeGreaterThanOrEqual(44)
    })
  })

  for (const { width, sheet } of [{ width: 767, sheet: true }, { width: 768, sheet: false }]) {
    test(`${width}px: the menu is ${sheet ? 'a sheet on the bottom edge' : 'a popover, not a sheet'}`, async ({ page }) => {
      watch(page, `designer at ${width}px opening Save or share`)
      await page.setViewportSize({ width, height: 900 })
      await signIn(page, { plan: 'free' })
      await openGradient(page)
      await saveButton(page).click()
      await expect(menuOf(page)).toBeVisible()
      // The sheet slides up; measure it once it has landed, not in flight.
      await menuOf(page).evaluate((el) => Promise.all(el.getAnimations({ subtree: true }).map((a) => a.finished)))
      const box = await menuOf(page).boundingBox()
      if (sheet) {
        expect(Math.round(box.x), 'a sheet starts at the left edge').toBe(0)
        expect(Math.round(box.x + box.width), 'a sheet runs to the right edge').toBe(width)
        expect(Math.round(box.y + box.height), 'a sheet sits on the bottom edge').toBe(900)
      } else {
        expect(box.width, 'a popover is narrower than the screen').toBeLessThan(width - 24)
        expect(Math.round(box.y + box.height), 'a popover floats clear of the bottom edge').toBeLessThan(900)
      }
    })
  }
})

/* ── 8 · The sign-up stash ───────────────────────────────────────────────── */

test.describe('the sign-up stash', () => {
  const stash = (page) => page.evaluate(() => JSON.parse(sessionStorage.getItem('vs-pending-save') || 'null'))
  for (const t of [
    { tool: 'gradient', open: (page) => openGradient(page), dialog: menuOf },
    { tool: 'palette', open: (page) => go(page, PALETTE_URL), dialog: paletteMenuOf },
  ]) {
    // MUTATION: drop `clearPendingSave()` from the waiting-save effect (or from the cancelled-sign-in line).
    test(`on the ${t.tool}, the typed name is held while the sign-in is open and gone once it is saved or cancelled`, async ({ page }) => {
      watch(page, `visitor signing in part-way through saving a ${t.tool}`)
      await signIn(page, { plan: 'free', lateSignIn: true, returning: false })
      await t.open(page)
      await saveButton(page).click()
      await t.dialog(page).getByLabel('Project name').fill('Held name')
      await t.dialog(page).getByRole('button', { name: 'Save', exact: true }).click()
      await expect(page.locator('#ui-login-title')).toBeVisible()
      expect(await stash(page), 'the name is stashed before the account is asked for').toMatchObject({ tool: t.tool, name: 'Held name' })

      // Cancelled: nothing may be left to reopen a menu the person walked away from.
      await page.keyboard.press('Escape')
      await expect(page.locator('#ui-login-title')).toHaveCount(0)
      expect(await stash(page), 'a cancelled sign-in drops it').toBeNull()

      // Signed in at the gate: the save runs, and the stash goes with it.
      await t.dialog(page).getByRole('button', { name: 'Save', exact: true }).click()
      await logInAtTheGate(page)
      await expect(toastOf(page)).toContainText('Project saved')
      expect(await stash(page), 'a save that ran leaves nothing to reopen').toBeNull()
    })
  }
})

test.describe('the sign-up stash when the save is refused', () => {
  // MUTATION: drop `clearPendingSave()` from the waiting-save effect in SaveShare.jsx. A refused
  // save keeps the menu open, so closeSave never runs and only the effect can drop the stash.
  test('a save refused at the free cap still leaves nothing stashed', async ({ page }) => {
    watch(page, 'visitor at the free cap signing in part-way through saving a gradient')
    await signIn(page, { plan: 'free', projects: 3, lateSignIn: true, returning: false })
    await openGradient(page)
    await saveButton(page).click()
    await menuOf(page).getByLabel('Project name').fill('One too many')
    await menuOf(page).getByRole('button', { name: 'Save', exact: true }).click()
    await logInAtTheGate(page)
    await expect(page.getByTestId('gradient-save-refusal')).toContainText('You’ve used all 3 free projects')
    await expect(menuOf(page), 'the refusal keeps the menu open').toBeVisible()
    expect(await page.evaluate(() => sessionStorage.getItem('vs-pending-save'))).toBeNull()
  })
})

/* ── 9 · Submit to the community from the menu ───────────────────────────── */

// What the review queue accepts, written out by hand from firestore.rules
// (`submissionPayloadOk` and `submissionShapeOk`), not read from the app. A key
// outside either list is refused by the real rules, so the fake store (which
// accepts anything) must be held to the same list here.
const RULES_PAYLOAD_KEYS = ['type', 'angle', 'stops', 'author', 'category', 'url', 'c1', 'c2', 'colors']
const RULES_RECORD_KEYS = ['kind', 'name', 'authorUid', 'authorName', 'status', 'payload', 'createdAt', 'localId']
const FORM_ROW = COMMUNITY_ROW
const NAME_FIELD = 'Gradient name for the community'

const queued = (page) => page.evaluate(
  () => window.__UIL4B_TEST_STORE__.list('community-submissions').map((d) => d.data),
)
const legacyQueue = (page) => page.evaluate((k) => localStorage.getItem(k), LEGACY_KEY)

async function openAt(browser, { width, height = 900, touch = false, theme = 'light' }) {
  const ctx = await browser.newContext({
    viewport: { width, height }, hasTouch: touch, isMobile: touch, colorScheme: theme,
  })
  await ctx.addInitScript((t) => {
    try { localStorage.setItem('vs-t', t); localStorage.setItem('vs-community-handle', 'freya_free') } catch { /* private mode */ }
  }, theme)
  return { ctx, page: await ctx.newPage() }
}

// A returning visitor's prompt opens on the log-in form already; a new one needs the toggle.
async function logInInThePrompt(page) {
  await expect(page.locator('#ui-login-title')).toBeVisible()
  const toggle = page.getByRole('button', { name: /Have an account?/ })
  if (await toggle.count()) await toggle.click()
  await page.locator('#ui-login-email').fill('someone@uil4b.test')
  await continueWithEmail(page)
  await page.locator('#ui-login-password').fill('a-long-password')
  await page.locator('form.auth-form button[type="submit"]').click()
  await expect(page.locator('#ui-login-title')).toHaveCount(0)
}

const sideScroll = (scope) => scope.evaluate((el) => ({
  card: el.scrollWidth - el.clientWidth,
  doc: document.documentElement.scrollWidth - document.documentElement.clientWidth,
}))

test.describe('Submit to the community from the Save or share menu', () => {
  // MUTATIONS (each restored after):
  //   utils/gradientSubmissions.js buildGradientPayload: add `note: 'x'` to the payload object
  //     -> "one pending record ... every key the rules allow"
  //   GradientGenerator.jsx submitToCommunity catch: replace its body with `{}` (swallow the error)
  //     -> both refusal tests (the form shows "done" although nothing was written)
  //   GradientGenerator.jsx submitToCommunity: add `localStorage.setItem('vs-gradient-submissions', '[]')`
  //     after publishToQueue -> the "nothing goes to the browser queue" assertions
  //   communityQueue.js buildQueueRecord: restore `(user.displayName || 'Anonymous')` for authorName
  //     -> "the record carries the @handle as authorName ..." and the handle-picker test
  //   GradientGenerator.jsx submitToCommunity: remove the Promise.race (await `write` alone)
  //     -> all four "a write that never settles" tests (no error ever shows)
  //   GradientGenerator.jsx: `if (!submitAttemptRef.current)` -> always `submitAttemptRef.current = newSubmissionId()`
  //     -> "a retry after the timeout writes to the same document id"
  //   GradientGenerator.jsx timeout branch: delete the `write.then(succeeded, () => {})` line
  //     -> "a write that lands late flips the form to done" and the toast test
  //   CommunitySubmitDialog.jsx: delete the `titleRef.current?.focus(...)` line
  //     -> "after submitting, focus is on the dialog title"
  //   colour.css: delete the `.plb-submitcard` media block -> the 44px tests at 390 and 320
  for (const { label, width, touch } of [
    { label: '1440 desktop', width: 1440, touch: false },
    { label: '390 touch', width: 390, touch: true },
  ]) {
    for (const theme of ['light', 'dark']) {
      test(`${label} ${theme}: row in the menu, form fits, one pending record`, async ({ browser }) => {
        const height = touch ? 844 : 900
        const { ctx, page } = await openAt(browser, { width, height, touch, theme })
        try {
          watch(page, `member submitting a gradient at ${width}px in ${theme}`)
          await signIn(page, { plan: 'free' })
          await openGradient(page)
          await expect(page.locator('html')).toHaveAttribute('data-theme', theme)
          expect(await page.evaluate(() => matchMedia('(pointer: coarse)').matches)).toBe(touch)

          const trigger = saveButton(page)
          await trigger.click()
          const menu = menuOf(page)
          await expect(menu).toBeVisible()
          await menu.evaluate((el) => Promise.all(el.getAnimations({ subtree: true }).map((a) => a.finished)))
          const row = menu.getByRole('button', { name: FORM_ROW })
          await expect(row).toBeVisible()
          // Popover on a desktop, sheet on the bottom edge on a phone; the row is inside the screen either way.
          const box = await menu.boundingBox()
          const rowBox = await row.boundingBox()
          if (touch) {
            expect(Math.round(box.y + box.height), 'a phone menu is a sheet on the bottom edge').toBe(height)
            expect(rowBox.height, 'the row is a touch target').toBeGreaterThanOrEqual(44)
          } else {
            expect(box.width, 'a desktop menu is a popover').toBeLessThan(width - 24)
          }
          expect(rowBox.y + rowBox.height, 'the row is on screen').toBeLessThanOrEqual(height)
          expect(rowBox.x + rowBox.width, 'the row is inside the screen').toBeLessThanOrEqual(width)

          await row.click()
          const dialog = submitDialog(page)
          await expect(dialog).toBeVisible()
          await expect(menu, 'the menu gives way to the form').toHaveCount(0)

          // The form fits and its controls are real touch targets.
          const over = await sideScroll(dialog.locator('.plb-modal-card'))
          expect(over.card, 'the card scrolls sideways').toBeLessThanOrEqual(0)
          expect(over.doc, 'the page scrolls sideways').toBeLessThanOrEqual(0)
          const field = dialog.getByLabel(NAME_FIELD)
          const submit = dialog.getByRole('button', { name: 'Submit gradient' })
          const close = dialog.getByRole('button', { name: 'Close', exact: true })
          for (const [what, loc] of [['name field', field], ['Submit', submit], ['Close', close]]) {
            const b = await loc.boundingBox()
            expect(b.x, `${what} starts on screen`).toBeGreaterThanOrEqual(0)
            expect(b.x + b.width, `${what} ends on screen`).toBeLessThanOrEqual(width)
          }

          await field.fill('Harbour fade')
          await submit.click()
          await expect(page.getByTestId('community-submit-done')).toBeVisible()
          await expect(page.getByTestId('community-submit-error')).toHaveCount(0)

          const docs = await queued(page)
          expect(docs, 'exactly one document').toHaveLength(1)
          const [rec] = docs
          for (const k of Object.keys(rec)) expect(RULES_RECORD_KEYS, `record key "${k}" is not in the rules' list`).toContain(k)
          for (const k of Object.keys(rec.payload)) expect(RULES_PAYLOAD_KEYS, `payload key "${k}" is not in the rules' allow-list`).toContain(k)
          expect(rec).toMatchObject({
            kind: 'gradient', name: 'Harbour fade', authorUid: 'test-uid-free', status: 'pending',
          })
          expect(rec.createdAt).toMatch(/^\d{4}-\d{2}-\d{2}T/)
          expect(rec.payload).toEqual({
            type: 'Linear',
            angle: 135,
            stops: [{ color: '#1F4B8E', position: 0 }, { color: '#3FA9A0', position: 100 }],
            c1: '#1F4B8E',
            c2: '#3FA9A0',
            author: '@freya_free',
          })
          expect(await legacyQueue(page), 'nothing goes to the browser queue').toBeNull()

        } finally {
          await ctx.close()
        }
      })
    }
  }

  for (const [type, link] of [['Radial', { use: 'hero', type: 'radial', angle: 90 }], ['Conic', { use: 'css', type: 'conic', angle: 90 }]]) {
    test(`a ${type} gradient is written as what the person made`, async ({ page }) => {
      watch(page, `member submitting a ${type} gradient`)
      await signIn(page, { plan: 'free' })
      await page.addInitScript(() => localStorage.setItem('vs-community-handle', 'freya_free'))
      await openGradient(page, link)
      await saveButton(page).click()
      await menuOf(page).getByRole('button', { name: FORM_ROW }).click()
      const dialog = submitDialog(page)
      await dialog.getByLabel(NAME_FIELD).fill(`${type} sample`)
      await dialog.getByRole('button', { name: 'Submit gradient' }).click()
      await expect(page.getByTestId('community-submit-done')).toBeVisible()
      const docs = await queued(page)
      expect(docs, `one ${type} document`).toHaveLength(1)
      expect(docs[0].payload).toMatchObject({
        type, angle: 90, c1: '#1F4B8E', c2: '#3FA9A0',
        stops: [{ color: '#1F4B8E', position: 0 }, { color: '#3FA9A0', position: 100 }],
      })
      expect(await legacyQueue(page)).toBeNull()
    })
  }

  test('a person with no handle picks one first, and it is the author on the record', async ({ page }) => {
    watch(page, 'member submitting a gradient with no handle yet')
    await signIn(page, { plan: 'free' })
    await openGradient(page)
    await saveButton(page).click()
    await menuOf(page).getByRole('button', { name: FORM_ROW }).click()
    const dialog = submitDialog(page)
    await expect(dialog.getByLabel(NAME_FIELD), 'no name field before there is a handle').toHaveCount(0)
    await dialog.getByLabel('Community handle').fill('harbour_hand')
    await dialog.getByRole('button', { name: 'Set handle' }).click()
    await dialog.getByLabel(NAME_FIELD).fill('Harbour fade')
    await dialog.getByRole('button', { name: 'Submit gradient' }).click()
    await expect(page.getByTestId('community-submit-done')).toBeVisible()
    expect((await queued(page))[0].payload.author).toBe('@harbour_hand')
    expect((await queued(page))[0].authorName, 'the record is credited to the handle just picked').toBe('@harbour_hand')
  })

  test('signed out: the sign-in prompt comes first, and after signing in the form opens and submits', async ({ page }) => {
    watch(page, 'visitor signing in at the moment of submitting a gradient')
    await signIn(page, { plan: 'free', lateSignIn: true })
    await page.addInitScript(() => localStorage.setItem('vs-community-handle', 'freya_free'))
    await openGradient(page)
    await saveButton(page).click()
    await menuOf(page).getByRole('button', { name: FORM_ROW }).click()
    await expect(page.locator('#ui-login-title')).toBeVisible()
    await expect(submitDialog(page), 'no form while signed out').toHaveCount(0)
    expect(await queued(page)).toHaveLength(0)
    await logInInThePrompt(page)
    const dialog = submitDialog(page)
    await expect(dialog, 'signing in opens the form').toBeVisible()
    await dialog.getByLabel(NAME_FIELD).fill('After sign-in')
    await dialog.getByRole('button', { name: 'Submit gradient' }).click()
    await expect(page.getByTestId('community-submit-done')).toBeVisible()
    expect(await queued(page)).toHaveLength(1)
  })

  test('signed out: closing the sign-in prompt opens no form and writes nothing', async ({ page }) => {
    watch(page, 'visitor who backs out of signing in to submit')
    await signIn(page, { plan: 'free', lateSignIn: true })
    await openGradient(page)
    await saveButton(page).click()
    await menuOf(page).getByRole('button', { name: FORM_ROW }).click()
    await expect(page.locator('#ui-login-title')).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(page.locator('#ui-login-title')).toHaveCount(0)
    await expect(submitDialog(page)).toHaveCount(0)
    expect(await queued(page)).toHaveLength(0)
  })

  for (const [why, code, words] of [
    ['the rules refuse it', 'permission-denied', /wouldn.t accept that from this account/],
    ['the network is down', 'unavailable', /Couldn.t reach the review queue/],
  ]) {
    test(`${why}: an inline error, the form kept as it was, and no success`, async ({ page }) => {
      watch(page, `member whose submission fails (${code})`)
      await signIn(page, { plan: 'free', deny: [{ path: 'community-submissions', code }] })
      await page.addInitScript(() => localStorage.setItem('vs-community-handle', 'freya_free'))
      await openGradient(page)
      await saveButton(page).click()
      await menuOf(page).getByRole('button', { name: FORM_ROW }).click()
      const dialog = submitDialog(page)
      await dialog.getByLabel(NAME_FIELD).fill('Harbour fade')
      const submit = dialog.getByRole('button', { name: 'Submit gradient' })
      await submit.click()
      await expect(page.getByTestId('community-submit-error')).toHaveText(words)
      await expect(page.getByTestId('community-submit-done'), 'never a success').toHaveCount(0)
      await expect(dialog.getByLabel(NAME_FIELD)).toHaveValue('Harbour fade')
      await expect(submit, 'the button is free to try again').toBeEnabled()
      await expect(page.locator('.toast.show'), 'no "submitted" toast either').toHaveCount(0)
      expect(await queued(page)).toHaveLength(0)
      expect(await legacyQueue(page), 'a failed write is not parked in the browser').toBeNull()
    })
  }

  // Focus. The Submit button is replaced by the confirmation, so the focused element leaves the page.
  for (const route of ['Done', 'Close', 'Escape']) {
    test(`after submitting, ${route} closes the dialog and focus returns to Save or share`, async ({ page }) => {
      watch(page, `member closing the submit dialog with ${route}`)
      await signIn(page, { plan: 'free' })
      await page.addInitScript(() => localStorage.setItem('vs-community-handle', 'freya_free'))
      await openGradient(page)
      const trigger = saveButton(page)
      await trigger.click()
      await menuOf(page).getByRole('button', { name: FORM_ROW }).click()
      const dialog = submitDialog(page)
      await dialog.getByLabel(NAME_FIELD).fill('Harbour fade')
      await dialog.getByRole('button', { name: 'Submit gradient' }).click()
      await expect(page.getByTestId('community-submit-done')).toBeVisible()
      if (route === 'Escape') await page.keyboard.press('Escape')
      else if (route === 'Close') await dialog.getByRole('button', { name: 'Close', exact: true }).click()
      else await dialog.getByRole('button', { name: 'Done' }).click()
      await expect(dialog).toHaveCount(0)
      await expect(trigger, 'focus returns to the Save or share trigger').toBeFocused()
    })
  }

  test('closing the form before submitting returns focus to Save or share', async ({ page }) => {
    watch(page, 'member backing out of the submit dialog')
    await signIn(page, { plan: 'free' })
    await page.addInitScript(() => localStorage.setItem('vs-community-handle', 'freya_free'))
    await openGradient(page)
    const trigger = saveButton(page)
    await trigger.click()
    await menuOf(page).getByRole('button', { name: FORM_ROW }).click()
    const dialog = submitDialog(page)
    await expect(dialog).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(dialog).toHaveCount(0)
    await expect(trigger).toBeFocused()
    expect(await queued(page)).toHaveLength(0)
  })

  test('when the confirmation replaces the form, focus stays inside the dialog', async ({ page }) => {
    watch(page, 'keyboard member submitting a gradient')
    await signIn(page, { plan: 'free' })
    await page.addInitScript(() => localStorage.setItem('vs-community-handle', 'freya_free'))
    await openGradient(page)
    await saveButton(page).click()
    await menuOf(page).getByRole('button', { name: FORM_ROW }).click()
    const dialog = submitDialog(page)
    await dialog.getByLabel(NAME_FIELD).fill('Harbour fade')
    await page.keyboard.press('Enter')
    await expect(page.getByTestId('community-submit-done')).toBeVisible()
    // The field and the Submit button it was on are gone; focus must not fall to <body>.
    await expect.poll(() => dialog.evaluate((el) => el.contains(document.activeElement)), 'focus is inside the dialog').toBe(true)
  })

  // Touch targets: every control in the form, measured together so one failure names them all.
  for (const width of [390, 320]) {
    test(`${width}px touch: the form fits and every control is at least 44px`, async ({ browser }) => {
      const { ctx, page } = await openAt(browser, { width, height: 844, touch: true })
      try {
        watch(page, `member on a ${width}px phone submitting a gradient`)
        await signIn(page, { plan: 'free' })
        await openGradient(page)
        await saveButton(page).click()
        await menuOf(page).getByRole('button', { name: FORM_ROW }).click()
        const dialog = submitDialog(page)
        await expect(dialog).toBeVisible()
        await dialog.getByLabel(NAME_FIELD).fill('x'.repeat(80))
        const over = await sideScroll(dialog.locator('.plb-modal-card'))
        expect(over.card, 'the card scrolls sideways').toBeLessThanOrEqual(0)
        expect(over.doc, 'the page scrolls sideways').toBeLessThanOrEqual(0)
        const small = []
        for (const [what, loc] of [
          ['name field', dialog.getByLabel(NAME_FIELD)],
          ['dice', dialog.getByRole('button', { name: 'Generate a themed name' })],
          ['Submit', dialog.getByRole('button', { name: 'Submit gradient' })],
          ['Close', dialog.getByRole('button', { name: 'Close', exact: true })],
          ['change handle', dialog.getByRole('button', { name: 'change', exact: true })],
        ]) {
          if (!(await loc.count())) continue
          const b = await loc.boundingBox()
          expect(b.x + b.width, `${what} ends on screen`).toBeLessThanOrEqual(width)
          if (b.width < 44 || b.height < 44) small.push(`${what} is ${Math.round(b.width)}x${Math.round(b.height)}`)
        }
        expect(small, `touch targets under 44px: ${small.join(', ')}`).toEqual([])
        expect(
          await dialog.getByLabel(NAME_FIELD).evaluate((el) => getComputedStyle(el).fontSize),
          'a 16px name field, so a phone does not zoom in on focus',
        ).toBe('16px')
        // The confirmation that replaces the form has its own controls.
        await dialog.getByLabel(NAME_FIELD).fill('Harbour fade')
        await dialog.getByRole('button', { name: 'Submit gradient' }).click()
        await expect(page.getByTestId('community-submit-done')).toBeVisible()
        for (const [what, loc] of [
          ['Done', dialog.getByRole('button', { name: 'Done' })],
          ['Close', dialog.getByRole('button', { name: 'Close', exact: true })],
        ]) {
          const b = await loc.boundingBox()
          expect(Math.min(b.width, b.height), `${what} on the confirmation is a touch target`).toBeGreaterThanOrEqual(44)
        }
      } finally {
        await ctx.close()
      }
    })
  }

  // The record names who submitted, and the reviewers' queue shows that name. The
  // signed-in `user` the page holds is { email, uid } only, so the name has to be passed in:
  // the public handle the dialog shows ("Posting as @freya_free"). Never "Anonymous", never
  // the address (the collection is readable by every member once an item is approved).
  test('the record carries the @handle as authorName, never "Anonymous" and never the email', async ({ page }) => {
    watch(page, 'member whose submission a reviewer will read')
    const account = await signIn(page, { plan: 'free' })
    await page.addInitScript(() => localStorage.setItem('vs-community-handle', 'freya_free'))
    await openGradient(page)
    await saveButton(page).click()
    await menuOf(page).getByRole('button', { name: FORM_ROW }).click()
    await expect(submitDialog(page).locator('.plb-submit-as strong')).toHaveText('@freya_free')
    await submitDialog(page).getByLabel(NAME_FIELD).fill('Harbour fade')
    await submitDialog(page).getByRole('button', { name: 'Submit gradient' }).click()
    await expect(page.getByTestId('community-submit-done')).toBeVisible()
    const [rec] = await queued(page)
    expect(rec.authorName).toBe('@freya_free')
    expect(rec.authorName).not.toBe('Anonymous')
    expect(JSON.stringify(rec).toLowerCase(), 'no copy of the address anywhere in the record').not.toContain(account.email.toLowerCase())
  })

  // Focus. The Submit button is replaced by the confirmation; focus goes to the title, which
  // names the new state, and the sentence under it stays a polite status region.
  test('after submitting, focus is on the dialog title and the confirmation is a status', async ({ page }) => {
    watch(page, 'keyboard member submitting a gradient')
    await signIn(page, { plan: 'free' })
    await page.addInitScript(() => localStorage.setItem('vs-community-handle', 'freya_free'))
    await openGradient(page)
    await saveButton(page).click()
    await menuOf(page).getByRole('button', { name: FORM_ROW }).click()
    const dialog = submitDialog(page)
    await dialog.getByLabel(NAME_FIELD).fill('Harbour fade')
    await expect(dialog.locator('.plb-pop-title')).toHaveText('Submit to the community')
    await page.keyboard.press('Enter')
    const title = dialog.locator('.plb-pop-title')
    await expect(title).toHaveText('Submitted for review')
    await expect(title, 'focus moved to the title, not left on <body>').toBeFocused()
    await expect(dialog.getByRole('status')).toHaveAttribute('data-testid', 'community-submit-done')
    // And focus stays there: nothing in the page pulls it away after the write.
    await expect(title).toBeFocused()
  })

  // Touch targets. The 44px floor is scoped to the dialog's own card (`.plb-submitcard`), so
  // the shared close button and rows elsewhere keep their size, and it applies to a narrow
  // screen or a coarse pointer only.
  test('1440 desktop: the dialog controls keep their desktop size (26px close, 13px name field)', async ({ page }) => {
    watch(page, 'desktop member opening the submit dialog')
    await signIn(page, { plan: 'free' })
    await page.addInitScript(() => localStorage.setItem('vs-community-handle', 'freya_free'))
    await page.setViewportSize({ width: 1440, height: 900 })
    await openGradient(page)
    expect(await page.evaluate(() => matchMedia('(pointer: coarse)').matches)).toBe(false)
    await saveButton(page).click()
    await menuOf(page).getByRole('button', { name: FORM_ROW }).click()
    const dialog = submitDialog(page)
    await expect(dialog).toBeVisible()
    const close = await dialog.getByRole('button', { name: 'Close', exact: true }).boundingBox()
    expect([Math.round(close.width), Math.round(close.height)], 'Close is the shared 26px button').toEqual([26, 26])
    const field = dialog.getByLabel(NAME_FIELD)
    expect(await field.evaluate((el) => getComputedStyle(el).fontSize), 'the name field is 13px on a desktop').toBe('13px')
    const fieldBox = await field.boundingBox()
    expect(fieldBox.height, 'the name field is not stretched to a touch target').toBeLessThan(40)
    const submit = await dialog.getByRole('button', { name: 'Submit gradient' }).boundingBox()
    expect(submit.height, 'Submit is not stretched to a touch target').toBeLessThan(40)
  })

  // Offline. Firestore queues a write it cannot send and neither resolves nor rejects it, so
  // the form would say "Submitting…" for ever. The fake store models that with `holdWrites`:
  // the write stays pending until the spec releases it. These run on the real 8 s timer (a
  // fake clock would freeze the app's own animations and focus handling too), so each takes
  // about nine seconds.
  test.describe('a write that never settles (offline)', () => {
    test.setTimeout(60_000)
    const WAIT_MS = 8000

    async function submitHeld(page) {
      await signIn(page, { plan: 'free', holdWrites: ['community-submissions'] })
      await page.addInitScript(() => localStorage.setItem('vs-community-handle', 'freya_free'))
      await openGradient(page)
      await saveButton(page).click()
      await menuOf(page).getByRole('button', { name: FORM_ROW }).click()
      const dialog = submitDialog(page)
      await dialog.getByLabel(NAME_FIELD).fill('Harbour fade')
      // The button's own name changes while it waits ("Submitting…"), so it is found by either.
      const submit = dialog.getByRole('button', { name: /^Submit(ting…| gradient)$/ })
      const startedAt = Date.now()
      await submit.click()
      return { dialog, submit, startedAt }
    }
    const attempts = (page) => page.evaluate(() => [...window.__UIL4B_TEST_WRITES__].filter((p) => p.includes('community-submissions')))
    const release = (page) => page.evaluate(() => window.__UIL4B_TEST_HOLD__.releaseWrites())

    test('after about 8 s it says so, keeps the name and frees the button; nothing is shown as sent', async ({ page }) => {
      watch(page, 'member submitting a gradient while offline')
      const { dialog, submit, startedAt } = await submitHeld(page)
      // Still waiting right after the press: busy, no error, no success.
      await expect(submit).toHaveText('Submitting…')
      await expect(page.getByTestId('community-submit-error')).toHaveCount(0)
      const error = page.getByTestId('community-submit-error')
      await expect(error).toBeVisible({ timeout: WAIT_MS + 6000 })
      const elapsed = Date.now() - startedAt
      expect(elapsed, 'the error does not come early').toBeGreaterThanOrEqual(WAIT_MS - 500)
      expect(elapsed, 'the error comes at about 8 s').toBeLessThan(WAIT_MS + 4000)
      await expect(error).toContainText(/taking too long.*offline/i)
      await expect(error).toContainText('Your gradient is still here')
      await expect(dialog.getByLabel(NAME_FIELD), 'the name is kept').toHaveValue('Harbour fade')
      await expect(submit, 'the button is free to try again').toBeEnabled()
      await expect(submit).toHaveText('Submit gradient')
      await expect(page.getByTestId('community-submit-done'), 'never a success').toHaveCount(0)
      await expect(page.locator('.toast.show')).toHaveCount(0)
      expect(await queued(page), 'nothing has landed').toHaveLength(0)
    })

    test('a write that lands late flips the form to done and clears the error', async ({ page }) => {
      watch(page, 'member whose offline submission reaches the queue late')
      const { dialog } = await submitHeld(page)
      await expect(page.getByTestId('community-submit-error')).toBeVisible({ timeout: WAIT_MS + 6000 })
      await release(page)
      await expect(page.getByTestId('community-submit-done')).toBeVisible()
      await expect(page.getByTestId('community-submit-error'), 'the false failure is gone').toHaveCount(0)
      await expect(dialog.locator('.plb-pop-title')).toHaveText('Submitted for review')
      await expect(dialog.getByLabel(NAME_FIELD)).toHaveCount(0)
      expect(await queued(page), 'one document').toHaveLength(1)
    })

    test('a late write after the dialog was closed is announced with a toast instead', async ({ page }) => {
      watch(page, 'member who closed the form while offline, then reconnected')
      const { dialog } = await submitHeld(page)
      await expect(page.getByTestId('community-submit-error')).toBeVisible({ timeout: WAIT_MS + 6000 })
      await dialog.getByRole('button', { name: 'Close', exact: true }).click()
      await expect(dialog).toHaveCount(0)
      await release(page)
      await expect(page.locator('.toast.show')).toContainText('Gradient submitted for review')
      expect(await queued(page)).toHaveLength(1)
    })

    test('a retry after the timeout writes to the same document id, so one document lands, not two', async ({ page }) => {
      watch(page, 'member retrying an offline submission')
      const { dialog, submit } = await submitHeld(page)
      await expect(page.getByTestId('community-submit-error')).toBeVisible({ timeout: WAIT_MS + 6000 })
      await submit.click()
      await expect(submit).toHaveText('Submitting…')
      await expect.poll(() => attempts(page).then((a) => a.length)).toBe(2)
      const [first, second] = await attempts(page)
      expect(first).toMatch(/^community-submissions\/.+/)
      expect(second, 'the retry reuses the first attempt’s document id').toBe(first)
      await release(page)
      await expect(page.getByTestId('community-submit-done')).toBeVisible()
      await expect(page.getByTestId('community-submit-error')).toHaveCount(0)
      const docs = await queued(page)
      expect(docs, 'one document, not two').toHaveLength(1)
      expect(docs[0]).toMatchObject({ kind: 'gradient', name: 'Harbour fade', authorName: '@freya_free' })
      await expect(dialog.locator('.plb-pop-title')).toHaveText('Submitted for review')
    })
  })
})
