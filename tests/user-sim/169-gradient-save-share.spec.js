// /create/gradient: the shared Save or share panel, the gallery's
// "Your submissions", and the code well's Copy button (gradient slice S4).
//
// What this file pins:
//   1. The menu opens from the toolbar's "Save or share" and closes on Escape,
//      on a press outside and on the trigger, handing focus back to the trigger
//      for the keyboard and button routes.
//   2. A visitor who signs in AT the Save gate, with no reload, ends up with the
//      named project saved exactly once, on the gradient AND on the palette (the
//      stale-closure fix: the save runs from an effect, not from the closure
//      that was made before the account existed).
//   3. An empty name is refused in words under the field, on both tools.
//   4. Copy link writes the share URL (no `gn` while the gradient is unnamed);
//      Copy CSS and Copy Tailwind write the snippet; Download SVG is
//      absent for Conic and works for Linear.
//   5. The browser-held "Submit for review" is gone (see also spec 14); the
//      menu's Community row submits to the account's review queue instead.
//   6. The gallery: a signed-out visitor with gradients left in this browser by
//      an earlier visit gets one note, not a list; a signed-in member sees the
//      account's own pending gradients and can withdraw one; browser-held
//      gradients are moved to the account once.
//   7. The toolbar's Copy button: its label follows the code box tab, "Copied" swaps in
//      without moving the button, Ctrl/Cmd+C with nothing selected copies the
//      whole snippet and with a selection leaves the browser's own copy alone.
//   8. The page does not change height (0px) while any of that happens, at 1440
//      and at 390 on a touch screen.
//
// Every expected string is written out by hand from the design (the share URL
// from the hand-off the test loads, the CSS from the stops it loads), not read
// back from the code that produces it.
//
// MUTATIONS (each is made in a THROWAWAY copy of src, never in the lane; the
// test named must go red):
//   GradientGenerator.jsx doSave: replace `setPendingSave(name)` with
//     `saveProject(name); closeSave('item'); toast?.('Project saved'); return`
//       -> "a visitor who signs in at the gate gets the gradient saved once, with no reload"
//   PaletteBuilder.jsx doSave: replace `setPendingSave(name)` with
//     `saveProject(name); setSaveOpen(false); toast?.('Project saved'); return`
//       -> "... saves the palette once, with no reload"
//   GradientGenerator.jsx doSave: drop the `if (!name) {...}` line
//       -> "an empty name on the gradient is refused ..."
//   PaletteBuilder.jsx doSave: drop the `if (!name) {...}` line
//       -> "an empty name on the palette is refused ..."
//   GradientGenerator.jsx copyLink: add `, name: 'x'` to the gradientToolUrl argument
//       -> "Copy link writes the share URL, and leaves gn off while the gradient has no name"
//   GradientGenerator.jsx: draw the Download SVG row whatever `svgAvailable` says
//       -> "Download SVG is absent on a Conic gradient"
//   SaveShareMenu.jsx: `closeRef.current?.('escape')` -> `closeRef.current?.('outside')`
//       -> "Escape closes the menu and focus goes back to the trigger"
//   GradientGallery.jsx: make the signed-out note render `readLegacyGradientSubmissions()`
//     as a list, or drop the `!user &&` check -> the signed-out and signed-in gallery tests
//   GradientGenerator.jsx copyCode: `clearTimeout(...); setCopied(true)` removed
//       -> "Copy swaps to Copied ..."
//   GradientGenerator.jsx onCodeKeyDown: delete the `window.getSelection()?.toString()` guard
//       -> "Ctrl+C with a selection leaves the browser's own copy alone"
//   gradient.css `.grd .grd-copy-size { visibility: hidden }` -> `display: none`
//       -> "the Copy button keeps one width ..." and the height test
import { test, expect } from './base.js'
import { savePanel, newProjectField, toProjectStep } from './save-panel.js'
import { go, signIn, watch, continueWithEmail, openGradientControls, closeGradientControls } from './helpers.js'

const ROUTE = '/create/gradient'
// Two stops, linear, 135deg: the hand-off the tool decodes into its starting gradient.
const HANDOFF = `${ROUTE}?gs=1F4B8E-0_3FA9A0-100&gt=linear&ga=135&gi=srgb`
const HANDOFF_CONIC = `${ROUTE}?gs=1F4B8E-0_3FA9A0-100&gt=conic&ga=90`
const CSS_SNIPPET = 'background: linear-gradient(135deg, #1F4B8E 0%, #3FA9A0 100%);'
const TAILWIND_SNIPPET = 'bg-[linear-gradient(135deg,_#1F4B8E_0%,_#3FA9A0_100%)]'

const saveButton = (page) => page.getByRole('button', { name: 'Save or share' })
const menuOf = (page) => savePanel(page)
const rowOf = (page, name) => menuOf(page).getByRole('button', { name, exact: true })
const SUBMIT_ROW = /^Submit to the community/
// The toolbar's Copy button (computer and tablet). It follows the format chosen in the code box.
const barCopy = (page) => page.locator('.grd-bar-copy')
const toastOf = (page) => page.locator('.toast.show')
// Saving speaks through the site toast; the tool's own messages are .grd-msg. "Nothing claimed" needs both.
const successOf = (page) => page.locator('.toast-success.show, .grd-msg--success').filter({ hasText: /saved|submitted|copied/i })
const storedProjects = (page) => page.evaluate(
  () => Object.values(JSON.parse(localStorage.getItem('vs-projects') || '{}')).flat(),
)
const readClipboard = (page) => page.evaluate(() => navigator.clipboard.readText())
const grantClipboard = (page) => page.context().grantPermissions(['clipboard-read', 'clipboard-write'])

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
  test('the toolbar button opens a dialog with Save, Share, Export and Community', async ({ page }) => {
    watch(page, 'designer opening Save or share on a gradient')
    await signIn(page, { plan: 'free' })
    await go(page, HANDOFF)
    await expect(saveButton(page)).toHaveAttribute('aria-expanded', 'false')
    await expect(menuOf(page)).toHaveCount(0)

    await saveButton(page).click()
    const menu = menuOf(page)
    await expect(menu).toBeVisible()
    await expect(saveButton(page)).toHaveAttribute('aria-expanded', 'true')
    await expect(menu).toHaveAttribute('aria-label', 'Save or share')
    await expect(rowOf(page, 'Save to a project')).toBeVisible()
    await expect(rowOf(page, 'Copy link')).toBeVisible()
    await expect(menu.getByRole('button', { name: 'Copy CSS', exact: true })).toBeVisible()
    await expect(menu.getByRole('button', { name: 'Copy Tailwind class' })).toBeVisible()
    await expect(menu.getByRole('button', { name: /Download SVG/ })).toBeVisible()
    await expect(menu.getByRole('button', { name: /^Download PNG/ })).toBeVisible()
    await expect(menu.getByRole('button', { name: SUBMIT_ROW })).toBeVisible()
    // The old browser-held "Submit for review" stays gone.
    await expect(menu.getByText(/submit for review/i)).toHaveCount(0)
    await expect((await newProjectField(page))).toBeVisible()
    await expect(rowOf(page, 'Save')).toBeVisible()
  })

  test('the name field starts empty and holds focus, so typing names it', async ({ page }) => {
    watch(page, 'designer naming a gradient')
    await signIn(page, { plan: 'free' })
    await go(page, HANDOFF)
    await saveButton(page).click()
    const field = await newProjectField(page)
    await expect(field).toHaveValue('')
    await expect(field).toBeFocused()
    await page.keyboard.type('Harbour dusk')
    await expect(field).toHaveValue('Harbour dusk')
  })

  test('Escape closes the menu and focus goes back to the trigger', async ({ page }) => {
    watch(page, 'keyboard designer dismissing Save or share')
    await signIn(page, { plan: 'free' })
    await go(page, HANDOFF)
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
    await go(page, HANDOFF)
    await saveButton(page).click()
    await expect(menuOf(page)).toBeVisible()
    await page.locator('.grd-stage').click({ position: { x: 20, y: 20 } })
    await expect(menuOf(page)).toHaveCount(0)
    await expect(saveButton(page), 'focus belongs where the press landed').not.toBeFocused()
  })

  test('pressing the trigger again closes the menu and keeps focus on it', async ({ page }) => {
    watch(page, 'designer toggling Save or share')
    await signIn(page, { plan: 'free' })
    await go(page, HANDOFF)
    await saveButton(page).click()
    await expect(menuOf(page)).toBeVisible()
    await saveButton(page).click()
    await expect(menuOf(page)).toHaveCount(0)
    await expect(saveButton(page)).toBeFocused()
  })

  test('the Close button closes the menu and focus goes back to the trigger', async ({ page }) => {
    watch(page, 'designer closing Save or share with its X')
    await signIn(page, { plan: 'free' })
    await go(page, HANDOFF)
    await saveButton(page).click()
    await menuOf(page).getByRole('button', { name: 'Close' }).click()
    await expect(menuOf(page)).toHaveCount(0)
    await expect(saveButton(page)).toBeFocused()
  })
})

/* ── 2 · Saving ──────────────────────────────────────────────────────────── */

test.describe('saving a gradient to the account', () => {
  test('a signed-in member saves under the name in the field, the panel says where and a toast says so', async ({ page }) => {
    watch(page, 'member saving a gradient')
    const account = await signIn(page, { plan: 'free' })
    await go(page, HANDOFF)
    await saveButton(page).click()
    await (await newProjectField(page)).fill('Harbour dusk')
    await rowOf(page, 'Save').click()

    await expect(toastOf(page)).toContainText('Project saved')
    await expect(rowOf(page, 'Saved to Harbour dusk')).toBeVisible()
    const saved = await storedProjects(page)
    expect(saved).toHaveLength(1)
    expect(saved[0].name).toBe('Harbour dusk')
    expect(saved[0].design.gradient.stops.map((s) => s.color)).toEqual(['#1F4B8E', '#3FA9A0'])
    expect(saved[0].design.gradient.stops.map((s) => s.position)).toEqual([0, 100])
    expect(saved[0].design.gradient).toMatchObject({ type: 'Linear', angle: 135 })
    expect(account.email).toBeTruthy()

    await page.keyboard.press('Escape')
    await expect(menuOf(page)).toHaveCount(0)
    await expect(saveButton(page)).toBeFocused()
  })

  test('Enter in the name field saves too', async ({ page }) => {
    watch(page, 'member pressing Enter to save a gradient')
    await signIn(page, { plan: 'free' })
    await go(page, HANDOFF)
    await saveButton(page).click()
    await (await newProjectField(page)).fill('Enter saves')
    await page.keyboard.press('Enter')
    await expect(toastOf(page)).toContainText('Project saved')
    expect((await storedProjects(page)).map((p) => p.name)).toEqual(['Enter saves'])
  })

  test('a free account at the cap is told before a name is typed, with the way forward, and nothing is written', async ({ page }) => {
    watch(page, 'free member at the project cap saving a gradient')
    // The free plan saves up to 3 projects (spec 72 reads the same number from the app).
    await signIn(page, { plan: 'free', projects: 3 })
    await go(page, HANDOFF)
    const before = await storedProjects(page)
    await saveButton(page).click()
    const panel = await toProjectStep(page)

    await expect(panel).toContainText('Your 3 projects are saved. Choose one to save to.')
    await expect(panel.getByLabel('New project')).toHaveCount(0)
    await expect(rowOf(page, 'Save')).toHaveCount(0)
    await expect(panel.getByRole('link', { name: 'See what Pro adds' })).toHaveAttribute('href', '/plans')
    await page.keyboard.press('Enter')
    await expect(successOf(page)).toHaveCount(0)
    expect(await storedProjects(page)).toEqual(before)
  })

  test('saving into another project happens at once, replaces it instead of adding one, and Undo puts it back', async ({ page }) => {
    watch(page, 'member overwriting a saved project with a gradient')
    await signIn(page, { plan: 'free', projects: 1 })
    await go(page, HANDOFF)
    await saveButton(page).click()
    const before = await storedProjects(page)
    expect(before).toHaveLength(1)
    await toProjectStep(page)
    await menuOf(page).locator('.sav-pj').filter({ hasText: 'Seeded Project 1' }).click()

    await expect(toastOf(page)).toContainText('Saved over “Seeded Project 1”')
    const after = await storedProjects(page)
    expect(after, 'overwriting must not add a project').toHaveLength(1)
    expect(after[0].id).toBe(before[0].id)
    expect(after[0].design.gradient.stops.map((s) => s.color)).toEqual(['#1F4B8E', '#3FA9A0'])

    await toastOf(page).getByRole('button', { name: 'Undo' }).click()
    await expect.poll(async () => (await storedProjects(page))[0].design, 'Undo restores what the project held').toEqual(before[0].design)
    expect(await storedProjects(page)).toHaveLength(1)
  })

  // MUTATION: see the header ("doSave ... saveProject(name)").
  test('a visitor who signs in at the gate gets the gradient saved once, with no reload', async ({ page }) => {
    watch(page, 'visitor signing in part-way through saving a gradient')
    await signIn(page, { plan: 'free', lateSignIn: true, returning: false })
    await go(page, HANDOFF)
    await saveButton(page).click()
    // Signed out there is no name field yet: the panel asks for the account first.
    await rowOf(page, 'Log in to save').click()
    await logInAtTheGate(page)
    await menuOf(page).getByLabel('New project').fill('Late gradient')
    await rowOf(page, 'Save').click()

    await expect(toastOf(page), 'the save that was waiting on the account never ran').toContainText('Project saved')
    await expect(rowOf(page, 'Saved to Late gradient')).toBeVisible()
    // The toast is up: the effect has run. Let one more frame land so a second,
    // late save would have shown itself before the count.
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))))
    const saved = await storedProjects(page)
    expect(saved, 'the hand-off saved other than exactly once').toHaveLength(1)
    expect(saved[0].name).toBe('Late gradient')
    expect(saved[0].design.gradient.stops.map((s) => s.color)).toEqual(['#1F4B8E', '#3FA9A0'])
  })

  test('a visitor who closes the sign-in gate saves nothing', async ({ page }) => {
    watch(page, 'visitor dismissing the sign-in gate at Save')
    await signIn(page, { plan: 'free', lateSignIn: true, returning: false })
    await go(page, HANDOFF)
    await saveButton(page).click()
    await rowOf(page, 'Log in to save').click()
    await expect(page.locator('#ui-login-title')).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(page.locator('#ui-login-title')).toHaveCount(0)
    expect(await storedProjects(page)).toHaveLength(0)
    // Escape on the sign-in took only the dialog: the panel is still there.
    await expect(menuOf(page)).toBeVisible()
  })

  // MUTATION: see the header ("drop the `if (!name)` line").
  test('an empty name on the gradient is refused in words under the field, and nothing is saved', async ({ page }) => {
    watch(page, 'member saving a gradient with no name')
    await signIn(page, { plan: 'free' })
    await go(page, HANDOFF)
    await saveButton(page).click()
    const field = await newProjectField(page)
    await field.fill('   ')
    await rowOf(page, 'Save').click()

    await expect(menuOf(page).getByRole('alert')).toHaveText('Give the project a name.')
    await expect(field).toHaveAttribute('aria-invalid', 'true')
    await expect(menuOf(page)).toBeVisible()
    expect(await storedProjects(page)).toHaveLength(0)
    await expect(successOf(page)).toHaveCount(0)

    // Typing clears the refusal.
    await field.fill('Named now')
    await expect(menuOf(page).getByRole('alert')).toHaveCount(0)
    await expect(field).not.toHaveAttribute('aria-invalid', 'true')
  })

  test('a signed-out visitor meets the sign-in first, not a name field or a complaint about the name', async ({ page }) => {
    watch(page, 'visitor pressing Save with no name')
    await signIn(page, { plan: 'free', lateSignIn: true, returning: false })
    await go(page, HANDOFF)
    await saveButton(page).click()
    await expect(menuOf(page).getByLabel('New project')).toHaveCount(0)
    await rowOf(page, 'Log in to save').click()
    await expect(page.locator('#ui-login-title')).toBeVisible()
    await expect(menuOf(page).getByRole('alert')).toHaveCount(0)
  })
})

/* ── 2b · The palette shares the menu and the fixes ──────────────────────── */

test.describe('Save or share on the palette (same component)', () => {
  const PALETTE = '/create/palette?c=1F4B8E,2E7BB8,3FA9A0'
  const paletteMenu = (page) => page.locator('.sav')

  // MUTATION: see the header ("PaletteBuilder.jsx doSave ... saveProject(name)").
  test('a visitor who signs in at the gate gets the palette saved once, with no reload', async ({ page }) => {
    watch(page, 'visitor signing in part-way through saving a palette')
    await signIn(page, { plan: 'free', lateSignIn: true, returning: false })
    await go(page, PALETTE)
    await saveButton(page).click()
    // Signed out there is no name field yet: the panel asks for the account first.
    await paletteMenu(page).getByRole('button', { name: 'Log in to save' }).click()
    await logInAtTheGate(page)
    await paletteMenu(page).getByLabel('New project').fill('Late palette')
    await paletteMenu(page).getByRole('button', { name: 'Save', exact: true }).click()

    await expect(toastOf(page), 'the save that was waiting on the account never ran').toContainText('Project saved')
    await expect(page.getByTestId('palette-save-refusal')).toHaveCount(0)
    // The panel stays open, back on its first step.
    await expect(paletteMenu(page)).toHaveAttribute('aria-label', 'Save or share')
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
    const field = await newProjectField(page)
    await field.fill('')
    await paletteMenu(page).getByRole('button', { name: 'Save', exact: true }).click()

    await expect(paletteMenu(page).getByRole('alert')).toHaveText('Give the project a name.')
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
    await (await newProjectField(page)).fill('Harbour palette')
    await page.keyboard.press('Enter')
    await expect(toastOf(page)).toContainText('Project saved')
    expect((await storedProjects(page)).map((p) => p.name)).toEqual(['Harbour palette'])
  })
})

/* ── 3 · Share and export rows ───────────────────────────────────────────── */

test.describe('share and export rows on the gradient', () => {
  // MUTATION: see the header ("copyLink ... name: 'x'").
  test('Copy link writes the share URL, and leaves gn off while the gradient has no name', async ({ page }) => {
    watch(page, 'designer copying a link to an unnamed gradient')
    await grantClipboard(page)
    await signIn(page, { plan: 'free' })
    await go(page, HANDOFF)
    await saveButton(page).click()
    await rowOf(page, 'Copy link').click()

    await expect(rowOf(page, 'Link copied')).toBeVisible()
    const origin = new URL(page.url()).origin
    const link = await readClipboard(page)
    expect(link).toBe(`${origin}/create/gradient?gs=1F4B8E-0_3FA9A0-100&gt=linear&ga=135&gi=srgb`)
    expect(link).not.toContain('gn=')
    // The panel stays open after a copy; closing it gives focus back.
    await page.keyboard.press('Escape')
    await expect(menuOf(page)).toHaveCount(0)
    await expect(saveButton(page)).toBeFocused()
  })

  test('Copy link works for a signed-out visitor (a link is not an export)', async ({ page }) => {
    watch(page, 'visitor copying a gradient link')
    await grantClipboard(page)
    await go(page, HANDOFF)
    await saveButton(page).click()
    await rowOf(page, 'Copy link').click()
    await expect(rowOf(page, 'Link copied')).toBeVisible()
    await expect(page.locator('#ui-login-title')).toHaveCount(0)
    expect(await readClipboard(page)).toContain('gs=1F4B8E-0_3FA9A0-100')
  })

  test('Copy link says so when the browser refuses the clipboard', async ({ page }) => {
    watch(page, 'designer whose clipboard is blocked')
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        value: { writeText: () => Promise.reject(new Error('denied')), readText: () => Promise.resolve('') },
      })
    })
    await go(page, HANDOFF)
    await saveButton(page).click()
    await rowOf(page, 'Copy link').click()
    await expect(rowOf(page, 'Couldn’t copy. Try again.')).toBeVisible()
    await expect(rowOf(page, 'Link copied')).toHaveCount(0)
    await expect(successOf(page)).toHaveCount(0)
  })

  test('Copy CSS writes the declaration, as a free visitor needs no account', async ({ page }) => {
    watch(page, 'visitor copying CSS from Save or share')
    await grantClipboard(page)
    await go(page, HANDOFF)
    await saveButton(page).click()
    await rowOf(page, 'Copy CSS').click()
    await expect(rowOf(page, 'CSS copied')).toBeVisible()
    await expect(page.locator('#ui-login-title')).toHaveCount(0)
    expect(await readClipboard(page)).toBe(CSS_SNIPPET)
  })

  test('Copy Tailwind class writes the arbitrary-value class', async ({ page }) => {
    watch(page, 'visitor copying a Tailwind class from Save or share')
    await grantClipboard(page)
    await go(page, HANDOFF)
    await saveButton(page).click()
    await rowOf(page, 'Copy Tailwind class').click()
    await expect(rowOf(page, 'Class copied')).toBeVisible()
    expect(await readClipboard(page)).toBe(TAILWIND_SNIPPET)
  })

  // MUTATION: see the header (draw the Download SVG row whatever svgAvailable says).
  test('Download SVG is absent on a Conic gradient', async ({ page }) => {
    watch(page, 'visitor on a conic gradient looking at the export rows')
    await go(page, HANDOFF_CONIC)
    await saveButton(page).click()
    await expect(menuOf(page).getByRole('button', { name: /Copy CSS/ })).toBeVisible()
    await expect(menuOf(page).getByRole('button', { name: /Download SVG/ }), 'conic has no SVG form, so the row is not drawn').toHaveCount(0)
  })

  test('Download SVG on a Linear gradient is not disabled and a signed-in member gets the file', async ({ page }) => {
    watch(page, 'member downloading a gradient as SVG')
    await signIn(page, { plan: 'free' })
    await go(page, HANDOFF)
    await saveButton(page).click()
    const row = menuOf(page).getByRole('button', { name: /Download SVG/ })
    await expect(row).not.toHaveAttribute('aria-disabled', 'true')
    const waiting = page.waitForEvent('download')
    await row.click()
    expect((await waiting).suggestedFilename()).toBe('untitled-gradient.svg')
  })

  test('Download SVG asks a signed-out visitor for an account first and downloads nothing', async ({ page }) => {
    watch(page, 'visitor trying to download an SVG')
    const downloads = []
    page.on('download', (d) => downloads.push(d))
    await go(page, HANDOFF)
    await saveButton(page).click()
    const row = menuOf(page).getByRole('button', { name: /Download SVG/ })
    // Signed out, the row says up front that a file needs a free account.
    await expect(row).toContainText('Free account')
    await row.click()
    await expect(menuOf(page), 'the panel closes before the sign-in opens').toHaveCount(0)
    await expect(page.locator('#ui-login-title')).toBeVisible()
    await expect(page.getByRole('dialog', { name: /create your free account/i })).toContainText('download this gradient as an SVG')
    expect(downloads).toHaveLength(0)
  })

  test('there is no Submit for review on the page, and submitting is only in the menu', async ({ page }) => {
    watch(page, 'designer looking for the old submit button')
    await signIn(page, { plan: 'free' })
    await go(page, HANDOFF)
    await expect(saveButton(page)).toBeVisible()
    await expect(page.getByRole('button', { name: /submit/i })).toHaveCount(0)
    await saveButton(page).click()
    await expect(page.getByRole('button', { name: /submit for review/i })).toHaveCount(0)
    await expect(page.getByRole('button', { name: SUBMIT_ROW })).toHaveCount(1)
  })

  // Seam: the Save or share menu -> "Submit to the community…" -> the dialog.
  // The write is community-submissions only; the browser queue key is never written.
  // MUTATION: in GradientGenerator.jsx submitToCommunity, drop `await` before
  // publishToQueue -> the failure test goes red (a false "Submitted").
  const COMMUNITY_ROW = SUBMIT_ROW
  const submitDialog = (page) => page.getByRole('dialog', { name: 'Submit gradient to the community' })

  test('signed in: submits a pending gradient to the account queue and says where to see it', async ({ page }) => {
    watch(page, 'member submitting a gradient')
    await signIn(page, { plan: 'free' })
    await page.addInitScript(() => localStorage.setItem('vs-community-handle', 'freya_free'))
    await go(page, HANDOFF)
    await saveButton(page).click()
    await menuOf(page).getByRole('button', { name: COMMUNITY_ROW }).click()
    const dialog = submitDialog(page)
    await expect(dialog).toBeVisible()
    await expect(dialog).toContainText('A reviewer checks every submission before it appears')
    await dialog.getByLabel('Gradient name for the community').fill('Harbour fade')
    await dialog.getByRole('button', { name: 'Submit gradient' }).click()
    await expect(page.getByTestId('community-submit-done')).toContainText('Your submissions')
    await expect(dialog.getByRole('link', { name: 'See your submissions' })).toHaveAttribute('href', '/discover/gradients#your-submissions')
    // Nothing is written to the browser queue.
    expect(await page.evaluate(() => localStorage.getItem('vs-gradient-submissions'))).toBeNull()
  })

  test('a refused write keeps the form and shows an inline error, never a success', async ({ page }) => {
    watch(page, 'member whose submission is refused')
    await signIn(page, { plan: 'free', deny: ['community-submissions'] })
    await page.addInitScript(() => localStorage.setItem('vs-community-handle', 'freya_free'))
    await go(page, HANDOFF)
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
    await go(page, HANDOFF)
    await saveButton(page).click()
    await menuOf(page).getByRole('button', { name: COMMUNITY_ROW }).click()
    await expect(page.locator('#ui-login-title')).toBeVisible()
    await expect(submitDialog(page)).toHaveCount(0)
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

/* ── 5 · The code well's Copy button ─────────────────────────────────────── */

test.describe('the code well Copy button', () => {
  const well = (page) => page.locator('.grd-code')
  const copyBtn = barCopy
  const tab = (page, name) => well(page).getByRole('tab', { name, exact: true })
  const widthOf = async (loc) => Math.round((await loc.boundingBox()).width * 100) / 100

  test('its label names the tab that is showing', async ({ page }) => {
    watch(page, 'designer switching code tabs')
    await go(page, HANDOFF)
    await expect(copyBtn(page)).toHaveAccessibleName('Copy CSS')
    await tab(page, 'Tailwind').click()
    await expect(copyBtn(page)).toHaveAccessibleName('Copy Tailwind')
    await tab(page, 'SVG').click()
    await expect(copyBtn(page)).toHaveAccessibleName('Copy SVG')
    await tab(page, 'CSS').click()
    await expect(copyBtn(page)).toHaveAccessibleName('Copy CSS')
  })

  // MUTATION: see the header ("copyCode ... setCopied(true)" and ".grd-copy-size").
  test('Copy writes the snippet on each tab, swaps to Copied, goes back, and never changes width', async ({ page }) => {
    watch(page, 'designer copying from the code well')
    await grantClipboard(page)
    await go(page, HANDOFF)
    const idleWidths = {}
    const expected = { CSS: CSS_SNIPPET, Tailwind: TAILWIND_SNIPPET }
    for (const name of ['CSS', 'Tailwind', 'SVG']) {
      await tab(page, name).click()
      await expect(copyBtn(page)).toHaveAccessibleName(`Copy ${name}`)
      idleWidths[name] = await widthOf(copyBtn(page))

      await copyBtn(page).click()
      await expect(copyBtn(page)).toHaveAccessibleName('Copied')
      await expect(copyBtn(page)).toHaveClass(/is-copied/)
      expect(await widthOf(copyBtn(page)), `${name}: the button moved when it said Copied`).toBe(idleWidths[name])

      const clip = await readClipboard(page)
      if (expected[name]) expect(clip).toBe(expected[name])
      else {
        expect(clip.startsWith('<svg')).toBe(true)
        expect(clip.trimEnd().endsWith('</svg>')).toBe(true)
        expect(clip).toContain('linearGradient')
        expect(clip).toContain('#1F4B8E')
        expect(clip).toContain('#3FA9A0')
      }
      // The swap is a beat, not a state: it goes back by itself.
      await expect(copyBtn(page)).toHaveAccessibleName(`Copy ${name}`)
    }
    // One width at every label, so the row never reflows as the tab changes.
    expect(new Set(Object.values(idleWidths)).size, `widths by tab: ${JSON.stringify(idleWidths)}`).toBe(1)
  })

  test('there is one Copy button, and a copy is spoken once', async ({ page }) => {
    watch(page, 'screen reader user in the code well')
    await grantClipboard(page)
    await go(page, HANDOFF)
    await expect(page.getByRole('toolbar', { name: 'Gradient' }).getByRole('button', { name: /^Copy/ })).toHaveCount(1)
    await expect(well(page).getByRole('button', { name: /^Copy/ })).toHaveCount(0)
    await copyBtn(page).click()
    await expect(page.locator('.grd-copy-note')).toHaveText(['Copied'])
  })

  test('a refused clipboard says to select the code, once, and does not claim it copied', async ({ page }) => {
    watch(page, 'designer whose clipboard is blocked')
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        value: { writeText: () => Promise.reject(new Error('denied')), readText: () => Promise.resolve('') },
      })
    })
    await go(page, HANDOFF)
    await copyBtn(page).click()
    await expect(page.locator('.grd-msg')).toHaveText('Couldn’t copy. Select the code.')
    await expect(page.locator('.toast.show'), 'one message, not two').toHaveCount(0)
    await expect(copyBtn(page)).toHaveAccessibleName('Copy CSS')
    await expect(copyBtn(page)).not.toHaveClass(/is-copied/)

    // With another panel over the code, the message offers the way to it.
    await page.locator('.grd-fill-trigger:visible').click()
    await expect(well(page)).toHaveCount(0)
    await copyBtn(page).click()
    await expect(page.locator('.grd-msg-text')).toHaveText('Couldn’t copy. Copy it from the code.')
    await page.getByRole('button', { name: 'See the code' }).click()
    await expect(tab(page, 'CSS')).toBeFocused()
    await expect(page.locator('.grd-code-text')).toBeInViewport()
  })

  // MUTATION: see the header ("onCodeKeyDown").
  test('Ctrl+C with nothing selected copies the whole snippet', async ({ page }) => {
    watch(page, 'keyboard designer copying the snippet')
    await grantClipboard(page)
    await go(page, HANDOFF)
    await page.evaluate(() => navigator.clipboard.writeText('sentinel'))
    await well(page).locator('pre.grd-code-text').focus()
    await page.evaluate(() => window.getSelection().removeAllRanges())
    await page.keyboard.press('Control+c')

    await expect.poll(() => readClipboard(page)).toBe(CSS_SNIPPET)
    await expect(copyBtn(page)).toHaveAccessibleName('Copied')
  })

  test('Cmd+C (Meta) with nothing selected copies the whole snippet too', async ({ page }) => {
    watch(page, 'Mac designer copying the snippet')
    await grantClipboard(page)
    await go(page, HANDOFF)
    await tab(page, 'Tailwind').click()
    await page.evaluate(() => navigator.clipboard.writeText('sentinel'))
    await well(page).locator('pre.grd-code-text').focus()
    await page.evaluate(() => window.getSelection().removeAllRanges())
    await page.keyboard.press('Meta+c')
    await expect.poll(() => readClipboard(page)).toBe(TAILWIND_SNIPPET)
  })

  test('Ctrl+C with a control of the code box focused copies the snippet as well', async ({ page }) => {
    watch(page, 'keyboard designer on a format tab')
    await grantClipboard(page)
    await go(page, HANDOFF)
    await page.evaluate(() => navigator.clipboard.writeText('sentinel'))
    await tab(page, 'CSS').focus()
    await page.keyboard.press('Control+c')
    await expect.poll(() => readClipboard(page)).toBe(CSS_SNIPPET)
  })

  test('Ctrl+C on the Copy button copies the snippet, but selected text wins', async ({ page }) => {
    watch(page, 'keyboard designer on the Copy button')
    await grantClipboard(page)
    await go(page, HANDOFF)
    await page.evaluate(() => navigator.clipboard.writeText('sentinel'))
    await copyBtn(page).focus()
    await page.keyboard.press('Control+c')
    await expect.poll(() => readClipboard(page)).toBe(CSS_SNIPPET)

    await page.evaluate(() => {
      const range = document.createRange()
      const text = document.createTreeWalker(document.querySelector('.grd-code-text code'), NodeFilter.SHOW_TEXT).nextNode()
      range.setStart(text, 0)
      range.setEnd(text, 4)
      window.getSelection().removeAllRanges()
      window.getSelection().addRange(range)
    })
    const picked = await page.evaluate(() => window.getSelection().toString())
    expect(picked).toHaveLength(4)
    await expect(copyBtn(page)).toBeFocused()
    await page.keyboard.press('Control+c')
    await expect.poll(async () => (await readClipboard(page)).trim(), 'the browser copied the selection').toBe(picked.trim())
  })

  test('Ctrl+C with a selection leaves the browser’s own copy alone', async ({ page }) => {
    watch(page, 'designer copying part of the snippet')
    await grantClipboard(page)
    await go(page, HANDOFF)
    await page.evaluate(() => navigator.clipboard.writeText('sentinel'))
    const pre = well(page).locator('pre.grd-code-text')
    await pre.focus()
    // Select the word "linear-gradient" inside the snippet.
    await page.evaluate(() => {
      const walk = document.createTreeWalker(document.querySelector('.grd-code-text code'), NodeFilter.SHOW_TEXT)
      let node = walk.nextNode()
      while (node && !node.textContent.includes('linear-gradient')) node = walk.nextNode()
      const text = node.textContent
      const start = text.indexOf('linear-gradient')
      const range = document.createRange()
      range.setStart(node, start)
      range.setEnd(node, start + 'linear-gradient'.length)
      const sel = window.getSelection()
      sel.removeAllRanges()
      sel.addRange(range)
    })
    expect(await page.evaluate(() => window.getSelection().toString())).toBe('linear-gradient')
    // Watch what the keydown ends up as: a handler that took the key would have
    // called preventDefault, which also stops the browser's own copy.
    await page.evaluate(() => {
      window.__ctrlC = []
      window.addEventListener('keydown', (e) => { if (e.key.toLowerCase() === 'c') window.__ctrlC.push(e.defaultPrevented) })
    })
    await page.keyboard.press('Control+c')

    expect(await page.evaluate(() => window.__ctrlC)).toEqual([false])
    await expect.poll(() => readClipboard(page), 'the browser copied the selection').toBe('linear-gradient')
    await expect(copyBtn(page), 'the code well must not claim it copied the snippet').toHaveAccessibleName('Copy CSS')
  })

  test('Ctrl+Shift+C and Ctrl+Alt+C are not the copy shortcut', async ({ page }) => {
    watch(page, 'designer pressing other chords')
    await grantClipboard(page)
    await go(page, HANDOFF)
    await page.evaluate(() => navigator.clipboard.writeText('sentinel'))
    await well(page).locator('pre.grd-code-text').focus()
    await page.evaluate(() => window.getSelection().removeAllRanges())
    await page.keyboard.press('Control+Shift+C')
    await page.keyboard.press('Control+Alt+c')
    await expect(copyBtn(page)).toHaveAccessibleName('Copy CSS')
    expect(await readClipboard(page)).toBe('sentinel')
  })

  test('Ctrl+C outside the code well is left alone', async ({ page }) => {
    watch(page, 'designer pressing Ctrl+C on the canvas')
    await grantClipboard(page)
    await go(page, HANDOFF)
    await page.evaluate(() => navigator.clipboard.writeText('sentinel'))
    await saveButton(page).focus()
    await page.keyboard.press('Control+c')
    await expect(copyBtn(page)).toHaveAccessibleName('Copy CSS')
    expect(await readClipboard(page)).toBe('sentinel')
  })
})

/* ── 6 · The page does not change height ─────────────────────────────────── */

const SCREENS = [
  { w: 1440, h: 900, touch: false },
  { w: 390, h: 844, touch: true },
]

async function shapeOf(page) {
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))))
  return page.evaluate(() => {
    const h = (sel) => {
      const el = document.querySelector(sel)
      return el ? Math.round(el.getBoundingClientRect().height * 100) / 100 : null
    }
    return {
      page: document.documentElement.scrollHeight,
      panel: h('.grd-side'),
      main: h('.tl-main'),
      stage: h('.grd-stage'),
      code: h('.grd-side .grd-code'),
    }
  })
}

for (const screen of SCREENS) {
  test.describe(`the page keeps its height at ${screen.w}px${screen.touch ? ' (touch)' : ''}`, () => {
    test.use({
      viewport: { width: screen.w, height: screen.h },
      hasTouch: screen.touch,
      isMobile: screen.touch,
    })

    test('switching tabs, copying, opening the menu and its refusals change nothing (0px)', async ({ page }, testInfo) => {
      watch(page, `designer using Save or share and Copy at ${screen.w}px`)
      await grantClipboard(page)
      await signIn(page, { plan: 'free' })
      await go(page, HANDOFF)
      const phone = screen.w < 768
      // The touch pass is only meaningful if the page really is coarse.
      expect(await page.evaluate(() => matchMedia('(pointer: coarse)').matches)).toBe(screen.touch)

      const first = await shapeOf(page)
      expect(first.page).toBeGreaterThan(0)
      expect(first.stage).toBeGreaterThan(0)
      // The side panel and its code box are only in the page from 768.
      for (const k of ['panel', 'code']) expect(first[k] !== null, `${k} measured`).toBe(!phone)
      const rows = []
      const mark = async (step) => rows.push({ step, ...(await shapeOf(page)) })

      // On a phone the code is a sheet under More; a sheet is as tall as its content.
      if (phone) {
        await page.getByRole('toolbar', { name: 'Gradient' }).getByRole('button', { name: 'More', exact: true }).click()
        await page.getByRole('menuitem', { name: 'See the code' }).click()
      }
      const codeBox = page.locator('.grd-code')
      for (const name of ['Tailwind', 'SVG', 'CSS']) {
        await codeBox.getByRole('tab', { name, exact: true }).click()
        await mark(`tab ${name}`)
      }
      if (phone) await closeGradientControls(page)
      const copy = page.locator(phone ? '.grd-dock-copy' : '.grd-bar-copy')
      await copy.click()
      await expect(copy).toHaveAccessibleName('Copied')
      await mark('Copied showing')
      await expect(copy).toHaveAccessibleName('Copy CSS')
      await mark('Copied gone')

      await saveButton(page).click()
      await expect(menuOf(page)).toBeVisible()
      await mark('menu open')
      await (await newProjectField(page)).fill('')
      await rowOf(page, 'Save').click()
      await expect(menuOf(page).getByRole('alert')).toBeVisible()
      await mark('name refused')
      await menuOf(page).getByLabel('New project').fill('Height check')
      await rowOf(page, 'Save').click()
      await expect(rowOf(page, 'Saved to Height check')).toBeVisible()
      await mark('saved')
      await page.keyboard.press('Escape')
      await expect(menuOf(page)).toHaveCount(0)
      await mark('closed')

      // A viewport screenshot only: a fullPage capture switches pointer:coarse
      // off for the touch pass and would measure a different page.
      await testInfo.attach(`viewport-${screen.w}`, { body: await page.screenshot(), contentType: 'image/png' })

      const drift = []
      for (const r of rows) {
        // An open phone sheet shortens the picture to suit its content (by design): hold the page only.
        const keys = phone && r.step.startsWith('tab ') ? ['page'] : ['page', 'panel', 'main', 'stage', 'code']
        for (const k of keys) {
          if (r[k] !== first[k]) drift.push(`${r.step}: ${k} is ${r[k]}px, was ${first[k]}px`)
        }
      }
      // POSITIVE CONTROL: every step was measured.
      expect(rows.length).toBe(9)
      expect(drift, drift.join('\n')).toEqual([])
    })

    test('a Conic gradient with the menu open does not move the page either', async ({ page }) => {
      watch(page, `designer on a conic gradient at ${screen.w}px`)
      await go(page, HANDOFF_CONIC)
      const first = await shapeOf(page)
      await saveButton(page).click()
      await expect(menuOf(page)).toBeVisible()
      expect(await shapeOf(page)).toEqual(first)
    })
  })
}

/* ── 7 · The menu's size on touch, and where it becomes a sheet ───────────── */

test.describe('Save or share menu geometry on the gradient', () => {
  test.describe('on a phone', () => {
    test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })

    test('the name field, Save and the rows are 44px tall on a coarse pointer', async ({ page }) => {
      watch(page, 'phone designer opening Save or share')
      await signIn(page, { plan: 'free' })
      await go(page, HANDOFF)
      expect(await page.evaluate(() => matchMedia('(pointer: coarse)').matches)).toBe(true)
      await saveButton(page).click()
      const menu = menuOf(page)
      await expect(menu).toBeVisible()
      const heights = {}
      const measure = async (list) => {
        for (const [label, loc] of list) heights[label] = Math.round((await loc.boundingBox()).height * 10) / 10
      }
      await measure([['Save to a project', rowOf(page, 'Save to a project')], ['Copy link', rowOf(page, 'Copy link')], ['Copy CSS', rowOf(page, 'Copy CSS')]])
      const field = await newProjectField(page)
      await measure([['name field', field], ['Save', rowOf(page, 'Save')]])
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
      await go(page, HANDOFF)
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

/* ── 8 · Fix round 2 ─────────────────────────────────────────────────────── */

// A free account sees the lock note and the Pro prompt on a library hand-off;
// a Pro one never does, so these run as a free member and as a signed-out visitor.
const LOCK_NOTE = '.grd-libnote'
const LOCK_WORDS = 'From the library. Free to copy and preview.'
// An edit to stop 1: open its picker and type a new colour.
async function recolourStop1(page) {
  await openGradientControls(page)
  await page.getByRole('button', { name: 'Pick stop 1 colour', exact: true }).click()
  const value = page.getByRole('textbox', { name: 'Colour value' })
  await value.fill('#FF0000')
  await value.press('Enter')
}
// The picker (and the Pro prompt over it) hide the page from role queries until closed.
async function closeDialogs(page) {
  await expect(async () => {
    await page.keyboard.press('Escape')
    await expect(page.getByRole('dialog')).toHaveCount(0, { timeout: 500 })
    // The picker takes the stop list's place until it is closed.
    await expect(page.locator('.grd-lst')).toBeVisible({ timeout: 500 })
  }).toPass()
}
// By attribute, not role: the value is read whether or not something is over the page.
const stop1 = (page) => page.locator('.grd-stop-select[data-stop="0"]')
const PRO_PROMPT = 'Make this gradient your own'
const PALETTE_URL = '/create/palette?c=1F4B8E,2E7BB8,3FA9A0'
const paletteMenuOf = (page) => page.locator('.sav')

test.describe('copied links open editable, library hand-offs stay locked', () => {
  // MUTATION: GradientGenerator.jsx `setFromLibrary(!incoming.link)` -> `setFromLibrary(true)`
  //   -> "opening a copied link (src=link) gets an editable gradient" (the lock note comes back)
  for (const who of ['a free member', 'a signed-out visitor']) {
    test(`${who} opening a copied link (src=link) gets an editable gradient with no lock note`, async ({ page }) => {
      watch(page, `${who} opening a gradient link someone copied`)
      if (who === 'a free member') await signIn(page, { plan: 'free' })
      await go(page, `${HANDOFF}&src=link`)
      await expect(page.locator('.grd-stage')).toBeVisible()
      await expect(page.locator(LOCK_NOTE)).toHaveCount(0)
      // Behaviour, not just the note: recolouring a stop works and raises no Pro prompt.
      await recolourStop1(page)
      await expect(page.getByText(PRO_PROMPT)).toHaveCount(0)
      await closeDialogs(page)
      await openGradientControls(page)
      await expect(stop1(page)).toHaveAttribute('aria-label', /^Select stop 1, #FF0000/i)
      // The hand-off keys are tidied out of the address bar, src included.
      await expect.poll(() => new URL(page.url()).search).toBe('')
    })

    test(`${who} opening a library hand-off (no src) still gets the lock note and the Pro prompt`, async ({ page }) => {
      watch(page, `${who} opening a gradient from the library`)
      if (who === 'a free member') await signIn(page, { plan: 'free' })
      await go(page, HANDOFF)
      await expect(page.locator(LOCK_NOTE)).toContainText(LOCK_WORDS)
      // The picker opens for everyone; the first colour change raises the Pro prompt and changes nothing.
      await recolourStop1(page)
      await expect(page.getByText(PRO_PROMPT)).toBeVisible()
      await closeDialogs(page)
      await openGradientControls(page)
      await expect(stop1(page)).toHaveAttribute('aria-label', /^Select stop 1, #1F4B8E/i)
    })
  }

  test('a src that is not "link" is a library hand-off and stays locked', async ({ page }) => {
    watch(page, 'visitor opening a hand-off with a src that is not link')
    await signIn(page, { plan: 'free' })
    await go(page, `${HANDOFF}&src=gallery`)
    await expect(page.locator(LOCK_NOTE)).toContainText(LOCK_WORDS)
  })

  // MUTATION: GradientGenerator.jsx copyLink `src: fromLibrary ? undefined : 'link'` -> `src: undefined`
  //   -> "a link copied from the person's own gradient carries src=link and opens editable"
  test('a link copied from the person’s own gradient carries src=link and opens editable', async ({ page }) => {
    watch(page, 'member copying a link to a gradient they made')
    await grantClipboard(page)
    await signIn(page, { plan: 'free' })
    await go(page, HANDOFF)
    await expect(page.locator(LOCK_NOTE)).toHaveCount(1)
    // Random starts an editable gradient of their own and lifts the lock.
    await page.locator(LOCK_NOTE).getByRole('button', { name: 'Make my own' }).click()
    await expect(page.locator(LOCK_NOTE)).toHaveCount(0)
    await saveButton(page).click()
    await rowOf(page, 'Copy link').click()
    await expect(rowOf(page, 'Link copied')).toBeVisible()
    const link = await readClipboard(page)
    expect(new URL(link).searchParams.get('src')).toBe('link')

    // Opening that link, as someone else would, is editable.
    await go(page, link)
    await expect(page.locator(LOCK_NOTE)).toHaveCount(0)
    await recolourStop1(page)
    await expect(page.getByText(PRO_PROMPT)).toHaveCount(0)
  })

  test('a link copied while the gradient is still the library’s carries no src', async ({ page }) => {
    watch(page, 'member copying a link to an unchanged library gradient')
    await grantClipboard(page)
    await signIn(page, { plan: 'free' })
    await go(page, HANDOFF)
    await saveButton(page).click()
    await rowOf(page, 'Copy link').click()
    await expect(rowOf(page, 'Link copied')).toBeVisible()
    expect(await readClipboard(page)).not.toContain('src=')
  })
})

test.describe('the legacy-gradients prompt does not move the editor', () => {
  // MUTATION: GradientGenerator.jsx: move the `.grd-keep` block back above `{editLocked && ...}`
  //   inside <ToolMain>. The canvas then drops by the prompt's height.
  for (const screen of [{ w: 1440, h: 900 }, { w: 390, h: 844 }]) {
    test(`at ${screen.w}px the canvas and code well stay put when the prompt mounts after the account answers`, async ({ page }) => {
      watch(page, `member with browser-held gradients at ${screen.w}px`)
      await page.setViewportSize({ width: screen.w, height: screen.h })
      await seedLegacy(page)
      await signIn(page, { plan: 'free', authDelay: 2500 })
      await go(page, HANDOFF)

      const top = (sel) => page.locator(sel).first().evaluate((el) => Math.round((el.getBoundingClientRect().top + scrollY) * 10) / 10)
      const SPOTS = screen.w >= 768 ? ['.grd-stage', '.grd-rail', '.grd-code'] : ['.grd-stage', '.grd-rail']
      const before = {}
      for (const s of SPOTS) before[s] = await top(s)
      // POSITIVE CONTROL: this really is the window before the account is known.
      await expect(page.locator('.grd-keep')).toHaveCount(0)

      await expect(page.locator('.grd-keep')).toBeVisible({ timeout: 10000 })
      const after = {}
      for (const s of SPOTS) after[s] = await top(s)
      expect(after, 'something above the prompt moved when it mounted').toEqual(before)

      // It sits after the editor as its own strip; the presets are in their dialog, not under it.
      // On a phone the code well is in a sheet, over the page, so "below the code well" only means something
      // at 768 and wider; the picture and colour bar positions above are held at every width.
      if (screen.w >= 768) {
        const keep = await page.locator('.grd-keep').boundingBox()
        const code = await page.locator('.grd-code').boundingBox()
        expect(keep.y, 'below the code well').toBeGreaterThan(code.y + code.height - 1)
      }
      await expect(page.locator('.grd-presets'), 'the presets are not on the page until opened').toHaveCount(0)
      await expect(page.locator('.grd-keep').getByRole('group', { name: 'Gradients from this browser' })).toBeVisible()
    })
  }
})

test.describe('Save waits for the account', () => {
  const tools = [
    { tool: 'gradient', url: HANDOFF, dialog: menuOf },
    { tool: 'palette', url: PALETTE_URL, dialog: paletteMenuOf },
  ]
  for (const t of tools) {
    // MUTATION: SaveShareMenu.jsx remove `disabled={busy}` and the `if (busy) return`
    test(`on the ${t.tool}, Save is disabled and busy until the signed-in account answers, and a press before then does nothing`, async ({ page }) => {
      watch(page, `member pressing Save on the ${t.tool} before the account has answered`)
      await signIn(page, { plan: 'free', authDelay: 2500 })
      await go(page, t.url)
      await saveButton(page).click()
      const menu = t.dialog(page)
      // The panel holds its first-step button until the account answers.
      let save = menu.getByRole('button', { name: 'Checking your account…', exact: true })
      await expect(save).toBeVisible()
      await expect(save, 'still checking the account').toBeDisabled()
      await expect(save).toHaveAttribute('aria-busy', 'true')

      // Enter is the other way to press it; it must not reach the sign-in
      // prompt a signed-in person would never have met.
      await page.keyboard.press('Enter')
      await expect(page.locator('#ui-login-title')).toHaveCount(0)
      expect(await storedProjects(page)).toHaveLength(0)

      // The account answers: saving is live and needs no sign-in.
      await expect(menu.getByRole('button', { name: 'Save to a project' })).toBeEnabled({ timeout: 10000 })
      await (await newProjectField(page)).fill('Too early')
      save = menu.getByRole('button', { name: 'Save', exact: true })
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
    await go(page, HANDOFF)
    await saveButton(page).click()
    const save = rowOf(page, 'Log in to save')
    await expect(save).toBeEnabled()
    await save.click()
    await expect(page.locator('#ui-login-title')).toBeVisible()
  })
})

test.describe('a repeat Save with an empty name', () => {
  // MUTATION: SaveShareMenu.jsx remove the `if (nameError) { inputRef...focus(); setPressed(...) }` block
  //   -> focus stays on the Save button, and the alert node is the same one
  for (const t of [
    { tool: 'gradient', url: HANDOFF, dialog: menuOf },
    { tool: 'palette', url: PALETTE_URL, dialog: paletteMenuOf },
  ]) {
    test(`on the ${t.tool}, pressing Save again returns focus to the field and announces the refusal again`, async ({ page }) => {
      watch(page, `member pressing Save twice with no name on the ${t.tool}`)
      await signIn(page, { plan: 'free' })
      await go(page, t.url)
      await saveButton(page).click()
      const menu = t.dialog(page)
      const field = await newProjectField(page)
      const refused = 'Give the project a name.'
      const save = menu.getByRole('button', { name: 'Save', exact: true })
      await field.fill('')
      await save.click()
      const alert = menu.getByRole('alert')
      await expect(alert).toHaveText(refused)
      await expect(field, 'the first refusal sends focus to the field').toBeFocused()

      // Keep a handle on this very alert: a screen reader reads a NEW one.
      const first = await alert.elementHandle()
      // The person moves on to the button again; the same refusal is already showing.
      await save.click()
      await expect(field, 'the repeat press sends focus back to the field').toBeFocused()
      await expect(alert).toHaveText(refused)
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

test.describe('the save sheet on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })

  test('the bottom sheet dims the page behind it, and a press there closes it', async ({ page }) => {
    watch(page, 'phone designer opening the Save sheet')
    await signIn(page, { plan: 'free' })
    await go(page, HANDOFF)
    await saveButton(page).click()
    await expect(menuOf(page)).toBeVisible()
    const scrim = page.locator('.sav-scrim')
    await expect(scrim).toBeVisible()
    expect(await scrim.evaluate((el) => getComputedStyle(el).backgroundColor)).not.toBe('rgba(0, 0, 0, 0)')
    await scrim.click({ position: { x: 20, y: 20 } })
    await expect(menuOf(page)).toHaveCount(0)
    expect(await storedProjects(page)).toHaveLength(0)
  })
})

test.describe('the sign-up stash', () => {
  const stash = (page) => page.evaluate(() => JSON.parse(sessionStorage.getItem('vs-pending-save') || 'null'))
  for (const t of [
    { tool: 'gradient', url: HANDOFF, dialog: menuOf },
    { tool: 'palette', url: PALETTE_URL, dialog: paletteMenuOf },
  ]) {
    // MUTATION: drop `clearPendingSave()` from the waiting-save effect (or from the cancelled-sign-in line).
    test(`on the ${t.tool}, the waiting save is held while the sign-in is open and gone once it is saved or cancelled`, async ({ page }) => {
      watch(page, `visitor signing in part-way through saving a ${t.tool}`)
      await signIn(page, { plan: 'free', lateSignIn: true, returning: false })
      await go(page, t.url)
      await saveButton(page).click()
      // The panel asks for the account before there is a name field, so it holds no name.
      const ask = t.dialog(page).getByRole('button', { name: 'Log in to save', exact: true })
      await ask.click()
      await expect(page.locator('#ui-login-title')).toBeVisible()
      expect(await stash(page), 'the save is stashed before the account is asked for').toMatchObject({ tool: t.tool, name: '' })

      // Cancelled: nothing may be left to reopen a menu the person walked away from.
      await page.keyboard.press('Escape')
      await expect(page.locator('#ui-login-title')).toHaveCount(0)
      expect(await stash(page), 'a cancelled sign-in drops it').toBeNull()

      // Signed in at the gate: the save runs, and the stash goes with it.
      await ask.click()
      await logInAtTheGate(page)
      await t.dialog(page).getByLabel('New project').fill('Held name')
      await t.dialog(page).getByRole('button', { name: 'Save', exact: true }).click()
      await expect(toastOf(page)).toContainText('Project saved')
      expect(await stash(page), 'a save that ran leaves nothing to reopen').toBeNull()
    })
  }
})

test.describe('the sign-up stash when the save is refused', () => {
  // MUTATION: SaveShare.jsx, drop `clearPendingSave()` from the effect that runs on close.
  test('at the free cap nothing is saved, and closing the panel leaves nothing stashed', async ({ page }) => {
    watch(page, 'visitor at the free cap signing in part-way through saving a gradient')
    await signIn(page, { plan: 'free', projects: 3, lateSignIn: true, returning: false })
    await go(page, HANDOFF)
    await saveButton(page).click()
    await rowOf(page, 'Log in to save').click()
    await logInAtTheGate(page)
    await expect(menuOf(page)).toContainText('Your 3 projects are saved. Choose one to save to.')
    await expect(menuOf(page).getByLabel('New project')).toHaveCount(0)
    expect(await storedProjects(page)).toHaveLength(3)
    // Escape goes back a step, then closes: closing drops the waiting save.
    await page.keyboard.press('Escape')
    await page.keyboard.press('Escape')
    await expect(menuOf(page)).toHaveCount(0)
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
const HANDOFF_RADIAL = `${ROUTE}?gs=1F4B8E-0_3FA9A0-100&gt=radial&ga=90`
const FORM_ROW = SUBMIT_ROW
const NAME_FIELD = 'Gradient name for the community'
const submitDialog = (page) => page.getByRole('dialog', { name: 'Submit gradient to the community' })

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
          await go(page, HANDOFF)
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

  test('a Radial and a Conic gradient are written as what the person made', async ({ page }) => {
    watch(page, 'member submitting a radial then a conic gradient')
    await signIn(page, { plan: 'free' })
    await page.addInitScript(() => localStorage.setItem('vs-community-handle', 'freya_free'))
    const sent = {}
    for (const [type, url] of [['Radial', HANDOFF_RADIAL], ['Conic', HANDOFF_CONIC]]) {
      await go(page, url)
      await saveButton(page).click()
      await menuOf(page).getByRole('button', { name: FORM_ROW }).click()
      const dialog = submitDialog(page)
      await dialog.getByLabel(NAME_FIELD).fill(`${type} sample`)
      await dialog.getByRole('button', { name: 'Submit gradient' }).click()
      await expect(page.getByTestId('community-submit-done')).toBeVisible()
      const docs = await queued(page)
      expect(docs, `one ${type} document`).toHaveLength(1)
      sent[type] = docs[0]
    }
    expect(sent.Radial.payload).toMatchObject({
      type: 'Radial', c1: '#1F4B8E', c2: '#3FA9A0',
      stops: [{ color: '#1F4B8E', position: 0 }, { color: '#3FA9A0', position: 100 }],
    })
    expect(sent.Conic.payload).toMatchObject({
      type: 'Conic', angle: 90, c1: '#1F4B8E', c2: '#3FA9A0',
      stops: [{ color: '#1F4B8E', position: 0 }, { color: '#3FA9A0', position: 100 }],
    })
    expect(await legacyQueue(page)).toBeNull()
  })

  test('a person with no handle picks one first, and it is the author on the record', async ({ page }) => {
    watch(page, 'member submitting a gradient with no handle yet')
    await signIn(page, { plan: 'free' })
    await go(page, HANDOFF)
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
    await go(page, HANDOFF)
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
    await go(page, HANDOFF)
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
      await go(page, HANDOFF)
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
      await expect(successOf(page), 'nor a "submitted" message').toHaveCount(0)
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
      await go(page, HANDOFF)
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
    await go(page, HANDOFF)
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
    await go(page, HANDOFF)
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
        await go(page, HANDOFF)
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
    await go(page, HANDOFF)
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
    await go(page, HANDOFF)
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
    await go(page, HANDOFF)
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
      await go(page, HANDOFF)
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
      await expect(page.locator('.grd-msg')).toContainText('Gradient submitted for review')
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
