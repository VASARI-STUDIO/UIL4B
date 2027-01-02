// EVERY PHONE AND TABLET TOOL SHEET IS A PROPER MODAL.
//
// A tool sheet that slides up over the page must behave like a dialog for a
// keyboard or screen reader user. While it is open, at 390x844 (isMobile, hasTouch):
//   1. it has role="dialog", aria-modal="true" and a non-empty accessible name;
//   2. focus moves inside it on open;
//   3. Tab (about 25 presses) and Shift+Tab (about 25) never leave it. One sheet names one
//      control outside it that stays live (`alsoLive`): Tab may reach that and nothing else,
//      and the sheet then leaves aria-modal off, because it would hide a live control;
//   4. the page behind is inert (the site header's logo link is inside an
//      [inert] ancestor, or cannot take focus);
//   5. Escape closes it and focus returns to the trigger that opened it.
//
// Sheets covered: Type Scale settings (dock ratio trigger), the shared preview
// frame's scene picker and Colours/Steps legend sheets (on /create/type-scale,
// /create/font-pair and the palette preview dialog), Color Studio Roles,
// Contrast details, Tint controls, and the Font Pair family sheets. A sheet that is
// not on the build under test skips itself.
//
// Also: Type Scale's sheet at 768x1024 (tablets use the phone pattern), a 1440x900
// check that nothing is inert and no aria-modal dialog is open by default, and a
// layering guard (Escape in the palette preview's Colours sheet closes only the sheet).
//
// MUTATION: drop aria-modal from a sheet and its semantics test fails; drop the
// focus trap and the Tab test fails; drop `inert` on the page behind and the
// inert test fails.
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'
import { openTypeScalePreview } from './type-scale-view.js'

const PHONE = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }
const TABLET = { viewport: { width: 768, height: 1024 }, hasTouch: true }
const PRESSES = 25

// Palette: the preview dialog is under the toolbar's More tools on a phone.
async function openPalettePreview(page) {
  await go(page, '/create/palette')
  const row = page.getByRole('button', { name: 'Preview', exact: true })
  if (!(await row.first().isVisible().catch(() => false))) {
    await page.getByRole('button', { name: 'More tools', exact: true }).click()
    await page.getByRole('menu', { name: 'More tools' }).getByRole('menuitem', { name: 'Preview', exact: true }).click()
  } else {
    await row.first().click()
  }
  await expect(page.getByRole('dialog', { name: 'Palette preview' })).toBeVisible()
}

// Each entry: where to go, how to reach the trigger, and the open sheet.
// `prepare` runs after go(); `trigger(page)` and `sheet(page)` return locators.
const SHEETS = [
  {
    name: 'Type Scale settings sheet',
    route: '/create/type-scale',
    trigger: (p) => p.locator('.tsc-dock-ratio'),
    sheet: (p) => p.locator('#tsc-sheet'),
    // Copy CSS stays live beside the sheet, in the bottom bar or the toolbar, and Tab reaches that one control too.
    alsoLive: '.tsc-copy-primary',
  },
  ...[
    ['/create/type-scale', 'Type Scale preview'],
    ['/create/font-pair', 'Font Pair preview'],
    ['palette', 'Palette preview dialog'],
  ].flatMap(([route, host]) => [
    {
      name: `${host}: scene picker sheet`,
      viaDialog: host === 'Type Scale preview',
      route,
      trigger: (p) => p.locator('.ps-pick').first(),
      sheet: (p) => p.locator('.ps-sheet'),
    },
    {
      name: `${host}: Colours / Steps legend sheet`,
      viaDialog: host === 'Type Scale preview',
      route,
      trigger: (p) => p.locator('.ps-quiet[aria-expanded]').first(),
      sheet: (p) => p.locator('.ps-sheet'),
    },
  ]),
  {
    name: 'Color Studio Roles sheet',
    optional: true,
    route: '/create/semantic-color',
    trigger: (p) => p.getByRole('button', { name: /\broles\b/i }).first(),
    sheet: (p) => p.getByRole('dialog', { name: /\broles\b/i }),
  },
  {
    name: 'Tint controls sheet',
    optional: true,
    route: '/create/tint',
    trigger: (p) => p.locator('.tt-sheet-pill'),
    sheet: (p) => p.getByRole('dialog', { name: 'Tint controls' }),
  },
  // The toolbar's More sheet. MUTATION: let usePopover close a modal panel on
  // pointerdown again; the scrim goes mid-tap, the click lands on the page below
  // and focus falls to <main>, so the tap-behind test goes red.
  ...['/create/type-scale', '/create/font-pair'].map((route) => ({
    name: `More sheet on ${route}`,
    route,
    trigger: (p) => p.locator('.tl-more-btn').first(),
    sheet: (p) => p.getByRole('dialog', { name: 'More' }),
  })),
  ...['Heading', 'Body'].map((side, i) => ({
    name: `Font Pair ${side.toLowerCase()} family sheet`,
    route: '/create/font-pair',
    trigger: (p) => p.locator('.fpr-pill').nth(i),
    sheet: (p) => p.locator('.fpr-sheet'),
  })),
]

async function open(page, entry) {
  if (entry.route === 'palette') await openPalettePreview(page)
  else await go(page, entry.route)
  // Type Scale's preview is a dialog the Preview button opens.
  if (entry.viaDialog) await openTypeScalePreview(page)
  const trigger = entry.trigger(page)
  // Sheets that ship on another branch switch on by themselves once their trigger exists.
  if (entry.optional) test.skip((await trigger.count()) === 0, 'this sheet is not on this build')
  await expect(trigger, `${entry.name}: the trigger is on the page`).toBeVisible()
  await trigger.click()
  const sheet = entry.sheet(page)
  await expect(sheet, `${entry.name}: opens`).toBeVisible()
  return { trigger, sheet }
}

const insideSheet = (sheet, also) => sheet.evaluate((el, live) => el.contains(document.activeElement) || (!!live && document.activeElement.matches(live)), also)

function behaviours(entry, config) {
  test.describe(entry.name + config.suffix, () => {
    test.use(config.use)
    let trigger
    let sheet
    test.beforeEach(async ({ page }) => {
      watch(page, `tool sheet: ${entry.name}`)
      if (config.setup) await config.setup(page)
      ;({ trigger, sheet } = await open(page, entry))
    })

    test('is a named, modal dialog', async ({ page }) => {
      await expect(sheet).toHaveAttribute('role', 'dialog')
      const live = entry.alsoLive ? await page.locator(entry.alsoLive).isVisible() : false
      if (live) await expect(sheet).not.toHaveAttribute('aria-modal', 'true')
      else await expect(sheet).toHaveAttribute('aria-modal', 'true')
      const name = await sheet.evaluate((el) => {
        const by = el.getAttribute('aria-labelledby')
        const fromIds = by ? by.split(/\s+/).map((id) => document.getElementById(id)?.textContent || '').join(' ') : ''
        return (el.getAttribute('aria-label') || fromIds).trim()
      })
      expect(name, 'accessible name').not.toBe('')
    })

    test('moves focus inside on open', async () => {
      await expect.poll(() => insideSheet(sheet), { message: 'focus is inside the sheet' }).toBe(true)
    })

    test('traps focus through Tab and Shift+Tab', async ({ page }) => {
      await expect.poll(() => insideSheet(sheet), { message: 'focus starts inside' }).toBe(true)
      const escapes = []
      for (const [key, dir] of [['Tab', 'forward'], ['Shift+Tab', 'back']]) {
        for (let i = 1; i <= PRESSES; i++) {
          await page.keyboard.press(key)
          if (!(await insideSheet(sheet, entry.alsoLive))) {
            escapes.push(`${dir} press ${i}: ${await page.evaluate(() => { const a = document.activeElement; return a ? a.tagName + '.' + (a.className || '') : 'none' })}`)
            break
          }
        }
      }
      expect(escapes, 'focus left the sheet').toEqual([])
    })

    test('makes the page behind inert', async ({ page }) => {
      const result = await page.evaluate(() => {
        const link = document.querySelector('a.pnav-logo')
        if (!link) return { found: false }
        if (link.closest('[inert]')) return { found: true, inert: true }
        const before = document.activeElement
        link.focus()
        const took = document.activeElement === link
        if (before && before !== link) before.focus?.()
        return { found: true, inert: false, took }
      })
      expect(result.found, 'the site header has a link').toBe(true)
      expect(result.inert || result.took === false, 'header link is inert or unfocusable').toBe(true)
      await expect(sheet, 'the sheet itself is not inert').toBeVisible()
      expect(await sheet.evaluate((el) => !!el.closest('[inert]'))).toBe(false)
    })

    // MUTATION: drop the outside-click listener in useToolSheet; the sheet stays open
    // over an inert page that no longer answers a tap.
    test('closes on a tap on the page behind', async ({ page }) => {
      const box = await sheet.boundingBox()
      expect(box.y, 'there is page above the sheet to tap').toBeGreaterThan(16)
      // Type Scale keeps its width pills live above the sheet, so a tap on them is meant to work: aim at plain page instead.
      const y = await page.evaluate((top) => {
        const first = Math.max(8, Math.round(top / 2))
        // Scan the whole stretch above the sheet, top first: the bit just over the sheet can be a live control's strip.
        for (let y = 8; y < top - 4; y += 4) {
          const el = document.elementFromPoint(195, y)
          if (el && !el.closest('button, a, input, select, [role="group"], [role="tab"], [role="radio"]')) return y
        }
        return first
      }, box.y)
      expect(y, 'a plain stretch of page above the sheet to tap').toBeGreaterThan(0)
      await page.evaluate(() => {
        window.__stray = []
        document.addEventListener('click', (e) => { if (!e.defaultPrevented) window.__stray.push(String(e.target.className || e.target.tagName)) }, { once: false })
      })
      await page.touchscreen.tap(195, y)
      await expect(sheet).toBeHidden()
      expect(await page.evaluate(() => window.__stray), 'the tap did not reach the page below').toEqual([])
      await expect(trigger, 'focus is back on the trigger, not on the page it fell to').toBeFocused()
    })

    test('closes on Escape and returns focus to its trigger', async ({ page }) => {
      await page.keyboard.press('Escape')
      await expect(sheet).toBeHidden()
      await expect(trigger).toBeFocused()
    })
  })
}

for (const entry of SHEETS) behaviours(entry, { suffix: ' at 390', use: PHONE })

// The Type Scale settings sheet covers the lower half of a phone; the preview and
// its width pills stay in view above it, so the pills stay live while the rest of
// the page is inert.
// MUTATION: drop '#tsc-width' from Type Scale's keep list; the pill sits under an
// inert ancestor, the tap lands on the page behind and closes the sheet instead.
test.describe('Type Scale settings sheet at 390: width pills above it', () => {
  test.use(PHONE)
  test('one tap on a width pill switches the preview width and leaves the sheet open', async ({ page }) => {
    watch(page, 'tool sheet: Type Scale width pills')
    await go(page, '/create/type-scale')
    await page.locator('.tsc-dock-ratio').click()
    const sheet = page.locator('#tsc-sheet')
    await expect(sheet).toBeVisible()
    const tablet = page.locator('#tsc-width').getByRole('button', { name: /Tablet/ })
    expect(await tablet.evaluate((el) => !!el.closest('[inert]')), 'the pill is live').toBe(false)
    await tablet.tap()
    await expect(tablet).toHaveAttribute('aria-pressed', 'true')
    await expect(sheet, 'the sheet stays open').toBeVisible()
    expect(await page.evaluate(() => !!document.querySelector('a.pnav-logo')?.closest('[inert]')), 'the rest of the page is still inert').toBe(true)
    // The pill took the tap without taking focus: a tap behind still hands focus back to the trigger.
    expect(await sheet.evaluate((el) => el.contains(document.activeElement)), 'focus stays in the sheet').toBe(true)
    const box = await sheet.boundingBox()
    const pills = await page.locator('#tsc-width').boundingBox()
    await page.touchscreen.tap(195, Math.round((pills.y + pills.height + box.y) / 2))
    await expect(sheet).toBeHidden()
    await expect(page.locator('.tsc-dock-ratio'), 'focus is back on the trigger').toBeFocused()
    await expect(tablet).toHaveAttribute('aria-pressed', 'true')
  })
})

// Tablets use the phone pattern for Type Scale's sheet. On main the dock only
// exists below 768, so the sheet cannot be opened this way there: skipped, with a note.
test.describe('Type Scale settings sheet at 768', () => {
  test.use(TABLET)
  test.beforeEach(async ({ page }) => {
    await go(page, '/create/type-scale')
    const dock = await page.locator('.tsc-dock-ratio').count()
    test.skip(dock === 0, 'NOTE: no phone-pattern ratio trigger (.tsc-dock-ratio) at 768 on main; the tablet case turns on with the fix')
  })
  behaviours(SHEETS[0], { suffix: ' (tablet)', use: TABLET })
})

test.describe('at 1440x900 nothing is inert and no modal is open', () => {
  test.use({ viewport: { width: 1440, height: 900 } })
  for (const route of ['/create/type-scale', '/create/font-pair', '/create/semantic-color', '/create/contrast', '/create/palette']) {
    test(`${route}`, async ({ page }) => {
      watch(page, 'desktop with no sheet open')
      await go(page, route)
      // A toast container is inert by design, so check the page itself: the site
      // header's logo link and the tool's heading must have no inert ancestor.
      const inertAt = await page.evaluate(() => ['a.pnav-logo', 'h1', 'main'].filter((sel) => document.querySelector(sel)?.closest('[inert]')))
      expect(inertAt, 'page parts inside [inert]').toEqual([])
      expect(await page.locator('[aria-modal="true"]:visible').count(), 'visible aria-modal dialogs').toBe(0)
    })
  }
})

test.describe('layering: Escape in the preview dialog\'s Colours sheet closes only the sheet', () => {
  test.use(PHONE)
  test('dialog stays open and focus returns to Colours', async ({ page }) => {
    watch(page, 'palette preview layering')
    await openPalettePreview(page)
    const dialog = page.getByRole('dialog', { name: 'Palette preview' })
    const colours = dialog.getByRole('button', { name: /^(Colours|Steps)$/ })
    await colours.click()
    const sheet = dialog.locator('.ps-sheet')
    await expect(sheet).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(sheet).toHaveCount(0)
    await expect(dialog).toBeVisible()
    await expect(colours).toBeFocused()
  })
})
