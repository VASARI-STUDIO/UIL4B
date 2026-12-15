// Five small fixes found by a first-time-visitor test, one describe each.
//
//   1. /discover/palettes "Save to project" stays in the gallery: signed out it
//      opens the same sign-in popup Like uses, signed in it saves a project in
//      place and toasts a link to open it.
//   2. The right-click feedback menu is headed in plain words, never a CSS
//      selector, and still yields to a text selection.
//   3. The Community submit dialogs are readable and reachable on a phone:
//      text of 13px or more, a 44px close, and the actions in view in landscape.
//   4. The page does not move behind a dialog, however the move is made.
//   5. An icon search that finds nothing offers a corrected spelling as a button.
//
// Phone tests use touch metrics (isMobile + hasTouch) and viewport screenshots
// only, saved to .claude/scratch/toddler2/.
//
// MUTATIONS (each should fail the named test):
//   * restore `navigate('/login')` in PaletteGalleryGrid saveToProject
//       -> "signed out, Save to project opens the sign-in popup and stays put"
//   * put `{at.signature}` back in the FeedbackContextMenu head
//       -> "the menu head is plain words, not a selector"
//   * delete the `.ui-modal--form .ui-modal-x` rule in tool-shell.css
//       -> "the close control is a 44px target"
//   * pass `lockScroll()` without `{ hold: true }` in useModalDialog
//       -> "the page does not move behind the sign-in popup"
//   * make correctQuery in src/utils/iconSearch.js return null
//       -> "an empty search offers its synonym as a button"
import fs from 'node:fs'
import path from 'node:path'
import { test, expect } from './base.js'
import { go, signIn, watch } from './helpers.js'
import { ICONIFY_HOSTS } from './iconify-stub.js'

const IOS_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1'
const SHOTS = path.join(process.cwd(), '.claude', 'scratch', 'toddler2')

const loginDialog = (page) => page.getByRole('dialog').filter({ has: page.locator('#ui-login-title') })

async function shot(page, name) {
  fs.mkdirSync(SHOTS, { recursive: true })
  await page.screenshot({ path: path.join(SHOTS, `${name}.png`) })
}

async function phone(browser, { width, height }) {
  const ctx = await browser.newContext({
    viewport: { width, height }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, userAgent: IOS_UA,
  })
  const page = await ctx.newPage()
  return { ctx, page }
}

const frames = (page, n = 3) => page.evaluate(
  (count) => new Promise((resolve) => {
    let left = count
    const tick = () => { left -= 1; if (left <= 0) resolve(); else requestAnimationFrame(tick) }
    requestAnimationFrame(tick)
  }),
  n,
)

// ── 1. Save to project stays in the gallery ──────────────────────────────────

test.describe('palette gallery: Save to project', () => {
  // V3 (#1043): the gallery browses in vertical panel tiles, and the actions the
  // legacy card kept on hover live in the tile's preview dialog.
  async function saveButton(page) {
    const open = page.locator('.vpt .vpt-open').first()
    await expect(open).toBeVisible({ timeout: 20000 })
    await open.focus()
    await page.keyboard.press('Enter')
    const save = page.locator('.gpd-action').filter({ hasText: 'Save to project' })
    await expect(save).toBeVisible()
    await save.focus()
    await frames(page)
    return save
  }

  test('signed out, Save to project opens the sign-in popup and stays put', async ({ page }) => {
    watch(page, 'a visitor saving a palette without an account')
    await go(page, '/discover/palettes')
    await saveButton(page)
    const before = await page.evaluate(() => window.scrollY)

    await page.keyboard.press('Enter')
    await expect(loginDialog(page), 'the sign-in popup Like uses').toBeVisible()
    expect(new URL(page.url()).pathname, 'the gallery was left').toBe('/discover/palettes')
    await expect(page.locator('.toast.show')).toHaveCount(0)
    expect(await page.evaluate(() => window.scrollY), 'the gallery lost its scroll').toBe(before)

    await page.keyboard.press('Escape')
    await expect(loginDialog(page)).toBeHidden()
    expect(new URL(page.url()).pathname).toBe('/discover/palettes')
  })

  test('signed in, it saves a project in place and the toast opens it', async ({ page }) => {
    watch(page, 'a member saving a palette')
    await signIn(page, { plan: 'free' })
    await go(page, '/discover/palettes')
    const name = (await page.locator('.vpt .vpt-name').first().textContent()).trim()
    await saveButton(page)
    const before = await page.evaluate(() => window.scrollY)

    await page.keyboard.press('Enter')
    const toast = page.locator('.toast.show')
    await expect(toast).toContainText(`Saved ${name} to a new project`)
    expect(new URL(page.url()).pathname, 'a signed-in save must not leave the gallery').toBe('/discover/palettes')
    expect(await page.evaluate(() => window.scrollY), 'the gallery lost its scroll').toBe(before)

    const kept = await page.evaluate((wanted) => {
      for (let i = 0; i < localStorage.length; i += 1) {
        const raw = localStorage.getItem(localStorage.key(i)) || ''
        if (!raw.includes(wanted)) continue
        try {
          const found = Object.values(JSON.parse(raw)).flat().find((p) => p?.name === wanted)
          if (found) return found.design?.palette?.colors ?? []
        } catch { /* not a projects store */ }
      }
      return []
    }, name)
    expect(kept.length, 'the saved project carries the palette').toBeGreaterThan(1)

    await toast.getByRole('button', { name: 'Open' }).click()
    await expect(page).toHaveURL(/\/projects\/[^/]+$/)
  })
})

// ── 2. The right-click menu names things in plain words ──────────────────────

test.describe('right-click feedback menu', () => {
  test('the menu head is plain words, not a selector', async ({ page }) => {
    watch(page, 'a visitor right-clicking a colour swatch')
    await page.setViewportSize({ width: 1440, height: 900 })
    await go(page, '/discover/palettes')
    // V3 (#1043): the tile's one button ("Preview {name}") is what a right-click lands on.
    const stripe = page.locator('.vpt .vpt-open').first()
    await expect(stripe).toBeVisible({ timeout: 20000 })
    const head = page.locator('.fbx-menu .v3m-t')
    // The menu closes on any scroll, and the gallery can still settle after
    // load, so open it again until one read lands while it is up.
    let read
    await expect(async () => {
      if (!(await head.isVisible())) await stripe.click({ button: 'right' })
      read = await head.evaluate((el) => ({ text: el.textContent.trim(), font: getComputedStyle(el).fontFamily }), null, { timeout: 2000 })
    }).toPass({ timeout: 15000 })
    const { text, font } = read
    expect(text, 'the head names the tile by its accessible name').toMatch(/^Button: Preview \S.*$/i)
    expect(text, 'a CSS selector reached the visitor').not.toMatch(/vpt-open|^button\.|^\.|\[data-/)
    expect(font.toLowerCase(), 'the head is a label, not mono').not.toMatch(/mono|consolas|courier/)
  })

  test('a text selection keeps the browser menu', async ({ page }) => {
    watch(page, 'a visitor copying a heading')
    await page.setViewportSize({ width: 1440, height: 900 })
    await go(page, '/discover/palettes')
    const heading = page.locator('h1').first()
    await expect(heading).toBeVisible()
    // V3: the heading is a block much wider than its words, so the middle of its box is empty page and a
    // double-click there selects nothing. Aim at the first word itself, as a person copying a heading would.
    const word = await heading.evaluate((h) => {
      const range = document.createRange()
      range.selectNodeContents(h)
      const r = range.getClientRects()[0]
      return { x: r.left + Math.min(12, r.width / 2), y: r.top + r.height / 2 }
    })
    await page.mouse.dblclick(word.x, word.y)
    expect(await page.evaluate(() => String(getSelection()).trim()), 'the double-click selected a word').not.toBe('')
    await page.mouse.click(word.x, word.y, { button: 'right' })
    await expect(page.locator('.fbx-menu')).toHaveCount(0)
  })
})

// ── 3. Community submit dialogs on a phone ───────────────────────────────────

test.describe('community submit dialogs on a phone', () => {
  // V3: /community has no Submit buttons of its own. "Share your work" asks what is being shared; "A link" then
  // Next opens the Send a design for review form and "An icon" then Next opens the Send an icon for review form.
  const DIALOGS = [
    { pick: /A link/, name: /Send a design for review/i, action: 'Send for review', what: 'Design' },
    { pick: /An icon/, name: /Send an icon for review/i, action: 'Send for review', what: 'Icon' },
  ]

  async function openDialog(page, d) {
    await go(page, '/community')
    await page.locator('.cm-head').getByRole('button', { name: 'Share your work' }).tap()
    const pick = page.getByRole('dialog', { name: 'Share your work' })
    // Tap the visible card, as a person does: the radio inside is hidden, and a forced click at its point lands on
    // the sticky action footer in landscape. Without force, the hit-target check scrolls the card clear first.
    const radio = pick.getByRole('radio', { name: d.pick })
    await pick.locator('label.cm-pick').filter({ hasText: d.pick }).tap()
    await expect(radio).toBeChecked()
    await pick.getByRole('button', { name: 'Next' }).tap()
    const dialog = page.getByRole('dialog', { name: d.name })
    await expect(dialog).toBeVisible()
    return dialog
  }

  for (const d of DIALOGS) {
    test(`${d.what}: text is 13px or more and the close control is a 44px target at 390`, async ({ browser }) => {
      const { ctx, page } = await phone(browser, { width: 390, height: 844 })
      watch(page, 'a member on a phone opening a community form')
      await signIn(page, { plan: 'free' })
      const dialog = await openDialog(page, d)

      const sizes = await dialog.evaluate((root) => {
        const px = (el) => parseFloat(getComputedStyle(el).fontSize)
        const pick = (sel) => [...root.querySelectorAll(sel)].map(px)
        return {
          labels: pick('.cm-label'),
          note: pick('.cm-note'),
          buttons: pick('.cm-dfoot .cm-btn'),
        }
      })
      for (const [what, list] of Object.entries(sizes)) {
        expect(list.length, `${what} should exist in the dialog`).toBeGreaterThan(0)
        for (const size of list) expect(size, `${what} is ${size}px`).toBeGreaterThanOrEqual(13)
      }

      // Layout size, not the painted box: the dialog scales in as it opens.
      const box = await dialog.getByRole('button', { name: 'Close' }).evaluate((el) => ({ width: el.offsetWidth, height: el.offsetHeight }))
      expect(box.width, 'the close control is a 44px target').toBeGreaterThanOrEqual(44)
      expect(box.height).toBeGreaterThanOrEqual(44)
      await shot(page, `${d.what.toLowerCase()}-390`)
      await ctx.close()
    })

    test(`${d.what}: the actions stay in view in landscape (844x390)`, async ({ browser }) => {
      const { ctx, page } = await phone(browser, { width: 844, height: 390 })
      watch(page, 'a member on a landscape phone opening a community form')
      await signIn(page, { plan: 'free' })
      const dialog = await openDialog(page, d)

      const submit = dialog.getByRole('button', { name: d.action, exact: true })
      // V3: the form's footer pairs Submit with Back (to the picker), not Cancel; the close disc is the way out.
      const cancel = dialog.getByRole('button', { name: 'Back', exact: true })
      for (const control of [submit, cancel]) {
        const box = await control.boundingBox()
        expect(box.y, 'the action starts above the top edge').toBeGreaterThanOrEqual(0)
        expect(box.y + box.height, 'the action sits below the fold').toBeLessThanOrEqual(390)
      }
      await shot(page, `${d.what.toLowerCase()}-844x390`)
      await ctx.close()
    })
  }
})

// ── 4. The page does not move behind a dialog ────────────────────────────────

test.describe('sign-in popup and page scroll', () => {
  test('the page does not move behind the sign-in popup, including repeated taps', async ({ browser }) => {
    const { ctx, page } = await phone(browser, { width: 390, height: 844 })
    watch(page, 'a visitor tapping a heart three times')
    await go(page, '/community')

    // V3: under 768px the heart is hidden and the "..." menu is the phone's only Save, so a signed-out
    // visitor reaches the sign-in popup through that menu's Save item.
    const heart = page.locator('.cm-more').first()
    await heart.scrollIntoViewIfNeeded()
    await frames(page)
    const rest = await page.evaluate(() => window.scrollY)

    await heart.tap()
    await page.getByRole('menuitem', { name: 'Save', exact: true }).tap()
    await expect(loginDialog(page)).toBeVisible()
    await frames(page)
    expect(await page.evaluate(() => window.scrollY), 'opening the popup moved the page').toBe(rest)
    await shot(page, 'signin-popup-390')

    // The move a driver or a focus() makes: script, not the user. With only the
    // overflow lock this succeeds; the hold puts it back before the next paint.
    await page.evaluate((y) => window.scrollTo({ top: y + 499, behavior: 'instant' }), rest)
    await frames(page)
    expect(await page.evaluate(() => window.scrollY), 'script scrolled the page behind the popup').toBe(rest)

    // Repeated taps on the trigger land on the popup's scrim, as a finger's would.
    for (let i = 0; i < 3; i += 1) {
      await heart.tap({ force: true })
      await frames(page)
    }
    expect(await page.evaluate(() => window.scrollY), 'repeated taps moved the page').toBe(rest)
    await ctx.close()
  })
})

// ── 5. Icon search: a synonym hint ───────────────────────────────────────────

test.describe('icon search spelling hint', () => {
  test('an empty search offers its corrected spelling as a button, and pressing it searches', async ({ page }) => {
    watch(page, 'a designer searching for a padlock icon')
    // "calender" matches nothing and no synonym covers it, so the catalogue offers
    // the spelling "calendar" on the empty state; every query is left to the fixture.
    const calendarSearches = []
    page.on('request', (r) => {
      const u = new URL(r.url())
      if (ICONIFY_HOSTS.includes(u.hostname) && u.pathname === '/search' && u.searchParams.get('query') === 'calendar') calendarSearches.push(r.url())
    })
    await go(page, '/create/icons')
    await expect.poll(() => page.locator('.ic').count(), { timeout: 20000 }).toBeGreaterThan(20)

    const input = page.locator('.lbry-search input').first()
    await input.fill('calender')
    const empty = page.getByRole('status').filter({ hasText: /No icons match/ })
    await expect(empty).toBeVisible({ timeout: 20000 })
    await expect(empty).toContainText('No icons match “calender”. Try “calendar”.')

    await empty.getByRole('button', { name: 'Search “calendar” instead' }).click()
    await expect(input).toHaveValue('calendar')
    await expect.poll(() => calendarSearches.length, { timeout: 10000 }).toBeGreaterThan(0)
    await expect(empty.getByRole('button', { name: /instead/ })).toHaveCount(0)
  })

  test('a word with no synonym keeps the generic line and offers no button', async ({ page }) => {
    watch(page, 'a designer searching for a word the catalogue does not carry')
    await go(page, '/create/icons')
    await expect.poll(() => page.locator('.ic').count(), { timeout: 20000 }).toBeGreaterThan(20)
    await page.locator('.lbry-search input').first().fill('zzzqqqxyz')
    const empty = page.getByRole('status').filter({ hasText: /No icons match/ })
    await expect(empty).toContainText('Try another word, or clear the search to browse everything.')
    // No spelling correction: no "Try “word”." line and no "Search … instead" button. The only buttons are the
    // "Searches to try" chips, which are popular concepts offered whatever was typed, never a guess at this word.
    await expect(empty).not.toContainText(/Try “/)
    await expect(empty.getByRole('button', { name: /instead/ })).toHaveCount(0)
    const chips = empty.getByRole('group', { name: 'Searches to try' }).getByRole('button')
    expect(await chips.count(), 'the empty state suggests searches to try').toBeGreaterThan(0)
    await expect(empty.getByRole('button')).toHaveCount(await chips.count())
    await expect(empty.getByRole('button', { name: 'zzzqqqxyz' })).toHaveCount(0)
  })
})
