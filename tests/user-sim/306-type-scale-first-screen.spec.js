// Type Scale: the scale owns the first screen (card 28ac352e47).
//
// The first screen is the work: the scale, with no notice card above it and the
// settings out of the way, and the foot of the screen kept small:
//
//   - on a phone the shell dock holds the scale trigger, Save (an icon) and Copy
//     CSS; from 768 the page's own docked bar holds Code and Save to a project,
//     Copy CSS sits on the toolbar, and Code opens a drawer over the foot of the page;
//   - the toolbar stays one row at 320, 390 and 768;
//   - on a phone (767 and under) the width and the page preview sit above the dock with
//     no page-level tabs; the ladder is in the settings sheet, where every step can be
//     scrolled into view;
//   - the settings sheet has Settings, Fonts and Code tabs, with Base, Ratio and Specimen
//     ground in Settings;
//   - from 768 the view switch and the width menu are one bar;
//   - weights are one menu per family, not rows of pills;
//   - at 1440 the Code drawer is full width, 384px tall, and sits on the docked bar;
//   - the catalogue notice sits inside the Fonts section, not above the work.
//
// Each check names the change that turns it red under MUTATION. The spec was seen
// to fail against a main-like build (before this change); the run is in the card
// notes. Numbers here are the design spec's (memory/designs/design-2026-11-06-
// type-scale-28ac352e47.md, section 9), written out by hand, not read from the app.
import { test, expect } from './base.js'
import { go, signIn, watch } from './helpers.js'
import { openTypeScalePreview, settleTypeScaleView, showTypeScaleCode, showTypeScaleLadder } from './type-scale-view.js'

const ROUTE = '/create/type-scale'
const TOUCH = { hasTouch: true, isMobile: true }

/** The 44px floor for a touch target, with half a pixel for sub-pixel layout. */
const TOUCH_MIN = 43.5

const box = (locator) => locator.boundingBox()

/** The offline notice: the page's own way to show the catalogue notice on demand. */
// The catalogue falls back to the bundled list when both of its sources fail (as
// spec 192 does it). Going offline also raises the app's own offline banner over
// every page, which is not this page's notice, so the first-screen check uses this.
async function failCatalogue(page) {
  await page.route('**/data/font-catalogue.json', (route) => route.abort())
  await page.route('**/api/fonts', (route) => route.abort())
}

async function showCatalogueNotice(page) {
  await page.context().setOffline(true)
  await page.evaluate(() => window.dispatchEvent(new Event('offline')))
  await expect(page.locator('.typ-notice').first()).toBeAttached()
}

async function toolbarRow(page) {
  return page.locator('[data-tool-toolbar]').evaluate((bar) => {
    const kids = [...bar.children].filter((el) => {
      const r = el.getBoundingClientRect()
      return r.width > 0 && r.height > 0 && getComputedStyle(el).position !== 'absolute'
    })
    const centres = kids.map((el) => { const r = el.getBoundingClientRect(); return Math.round(r.top + r.height / 2) })
    return {
      children: kids.length,
      spread: Math.max(...centres) - Math.min(...centres),
      right: Math.round(Math.max(...kids.map((el) => el.getBoundingClientRect().right))),
      vw: window.innerWidth,
      height: Math.round(bar.getBoundingClientRect().height),
    }
  })
}

const horizontalOverflow = (page) => page.evaluate(() => ({
  scroll: document.documentElement.scrollWidth,
  client: document.documentElement.clientWidth,
  wide: [...document.querySelectorAll('body *')]
    .filter((el) => {
      const r = el.getBoundingClientRect()
      return r.width > 0 && r.right > document.documentElement.clientWidth + 1 && !el.closest('pre, .sr-only, [aria-hidden="true"]')
    })
    .slice(0, 5)
    .map((el) => `${el.tagName.toLowerCase()}.${String(el.className).split(' ')[0]}`),
}))

// ── The foot of the screen ────────────────────────────────────────────────────
test.describe('Type Scale · the foot of the screen', () => {
  test.describe('390 touch', () => {
    test.use({ viewport: { width: 390, height: 844 }, ...TOUCH })

    // MUTATION: render a `.tsc-dock` back in TypeScale.jsx, drop the ratio trigger
    // or Save from the phone `primary`, or pass `toolbarPrimary` on a phone, and
    // this goes red.
    test('there is no page dock, and the shell dock holds the scale trigger, Save and Copy CSS', async ({ page }) => {
      watch(page, 'someone copying a scale on a phone')
      await go(page, ROUTE)
      await expect(page.locator('.tsc-preview-btn, .tsc-preview-tb')).toBeVisible()

      await expect(page.locator('.tsc-dock'), 'the page’s own dock is gone').toHaveCount(0)
      const dock = page.locator('.tl-dock')
      await expect(dock, 'the shell dock is the phone’s foot bar').toBeVisible()
      await expect(dock.getByRole('button'), 'three actions in the dock').toHaveCount(3)
      // In the order the thumb meets them: the scale trigger, Save, then Copy CSS.
      await expect(dock.getByRole('button').nth(0), 'the scale trigger opens the settings sheet').toHaveAccessibleName(/^Mobile: Minor third 1\.2\. Scale, families and fine tuning/)
      await expect(dock.getByRole('button').nth(1), 'Save keeps its name when drawn as an icon').toHaveAccessibleName('Save to a project')
      await expect(dock.getByRole('button').nth(2)).toHaveAccessibleName('Copy CSS')
      await expect(dock.locator('a, input, select, [role="button"]'), 'nothing else is in the dock').toHaveCount(0)
    })
  })

  for (const [width, height] of [[1024, 768], [1440, 900]]) {
    test(`at ${width} there is no shell dock, and the page's docked bar holds Code and Save with Copy CSS on the toolbar`, async ({ page }) => {
      watch(page, `someone on a ${width}px screen`)
      await page.setViewportSize({ width, height })
      await go(page, ROUTE)
      await expect(page.locator('.tsc-preview-btn, .tsc-preview-tb')).toBeVisible()
      await expect(page.locator('[data-tl-dock]'), 'the phone shell dock is not drawn').toHaveCount(0)
      const dock = page.locator('.tsc-dock')
      await expect(dock).toHaveCount(1)
      await expect(dock.getByRole('button').filter({ hasText: /\S/ }), 'Code and Save, nothing else').toHaveText(['Code', 'Save to a project'])
      await expect(page.locator('[data-tool-toolbar]').getByRole('button', { name: 'Copy CSS', exact: true }), 'Copy CSS is on the toolbar from 768').toBeVisible()
    })
  }
})

// ── Save ──────────────────────────────────────────────────────────────────────
test.describe('Type Scale · Save is an icon in the phone dock', () => {
  test.use({ viewport: { width: 390, height: 844 }, ...TOUCH })

  // MUTATION: drop Save from the phone `primary`, give the dock's save button a
  // 36px box, or put Save back on the toolbar row.
  test('it is an icon button with a 44px hit area inside the dock, and not on the toolbar row', async ({ page }) => {
    watch(page, 'someone saving a scale from a phone')
    await go(page, ROUTE)
    const bar = page.locator('[data-tool-toolbar]')
    const dock = page.locator('.tl-dock')
    const save = dock.getByRole('button', { name: 'Save to a project' })
    await expect(save, 'Save is in the dock').toBeVisible()
    await expect(bar.getByRole('button', { name: 'Save to a project' }), 'Save is not on the toolbar row').toHaveCount(0)

    const b = await box(save)
    const t = await box(dock)
    expect(b.width, 'a 44px target wide').toBeGreaterThanOrEqual(TOUCH_MIN)
    expect(b.height, 'a 44px target tall').toBeGreaterThanOrEqual(TOUCH_MIN)
    expect(b.x, 'inside the dock, left').toBeGreaterThanOrEqual(t.x)
    expect(b.x + b.width, 'inside the dock, right').toBeLessThanOrEqual(t.x + t.width)
    expect(b.y, 'inside the dock, top').toBeGreaterThanOrEqual(t.y - 0.5)
    expect(b.y + b.height, 'inside the dock, bottom').toBeLessThanOrEqual(t.y + t.height + 0.5)

    // An icon: the words are the name, not on the face of the button. The label
    // stays in the DOM as a 1px clipped box, which draws nothing.
    const face = await save.evaluate((el) => [...el.querySelectorAll('*')]
      .filter((n) => n.children.length === 0 && n.textContent.trim() && n.getBoundingClientRect().width > 2 && getComputedStyle(n).clipPath === 'none' && getComputedStyle(n).visibility !== 'hidden')
      .map((n) => n.textContent.trim()))
    expect(face, 'no visible words on the icon button').toEqual([])
    // The centre of the target is the button, not something drawn over it.
    expect(await save.evaluate((el) => {
      const r = el.getBoundingClientRect()
      return el.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2))
    }), 'a tap on the centre lands on Save').toBe(true)
  })

  // MUTATION: mount SaveTypeSystemPanel inside the toolbar on a phone (its
  // backdrop-filter pins a fixed child to the toolbar), or drop the ≤560 rule on
  // `.svt-menu`.
  test('its menu opens as a sheet over the page, not a popover under the toolbar', async ({ page }) => {
    watch(page, 'signed in designer saving a scale from a phone')
    await signIn(page, { plan: 'free', projects: 1 })
    await go(page, ROUTE)
    const save = page.locator('.tl-dock').getByRole('button', { name: 'Save to a project' })
    await save.tap()
    await expect(save).toHaveAttribute('aria-expanded', 'true')

    const menu = page.locator('.svt-menu')
    await expect(menu).toBeVisible()
    await expect(page.locator('[data-tool-toolbar] .svt-menu'), 'the menu is not inside the toolbar').toHaveCount(0)
    expect(await menu.evaluate((el) => getComputedStyle(el).position), 'a sheet is fixed to the screen').toBe('fixed')
    // It settles (the sheet rises), then it is whole on the screen and sits at the foot.
    await expect.poll(async () => Math.round((await box(menu)).y + (await box(menu)).height), { message: 'the sheet never came to rest' }).toBeLessThanOrEqual(844)
    const m = await box(menu)
    expect(m.x, 'whole on the screen, left').toBeGreaterThanOrEqual(0)
    expect(m.x + m.width, 'whole on the screen, right').toBeLessThanOrEqual(390)
    expect(m.y, 'whole on the screen, top').toBeGreaterThanOrEqual(0)
    const toolbarBottom = (await box(page.locator('[data-tool-toolbar]'))).y + (await box(page.locator('[data-tool-toolbar]'))).height
    expect(m.y, 'the sheet is a bottom sheet, not hanging from the toolbar').toBeGreaterThan(toolbarBottom + 40)
  })
})

// ── The toolbar ───────────────────────────────────────────────────────────────
test.describe('Type Scale · the toolbar is one row', () => {
  for (const [width, height, touch] of [[320, 700, true], [390, 844, true], [768, 1024, false]]) {
    test.describe(`${width}`, () => {
      test.use({ viewport: { width, height }, ...(touch ? TOUCH : {}) })

      // MUTATION: put `Copy font import` back at a priority that keeps it on the
      // phone row, or let `.tsc-primary-group` wrap; the row gets a second line.
      test(`${width}px: every part of the toolbar sits on one line and none runs off the screen`, async ({ page }) => {
        watch(page, `someone using Type Scale at ${width}px`)
        await go(page, ROUTE)
        await expect(page.getByRole('heading', { level: 1, name: 'Type Scale', exact: true })).toBeAttached()
        await expect(page.locator('[data-tool-toolbar]')).not.toHaveClass(/is-measuring/)

        const row = await toolbarRow(page)
        // At 390 and 320 the families item folds into More (the kit face's name is wider than the old pair's), leaving the switcher link and More.
        expect(row.children, 'the toolbar drew its parts').toBeGreaterThanOrEqual(width <= 390 ? 2 : 3)
        expect(row.spread, `${width}px: parts sit on different lines (${row.spread}px apart)`).toBeLessThanOrEqual(2)
        expect(row.right, `${width}px: the toolbar runs ${row.right - row.vw}px past the screen`).toBeLessThanOrEqual(row.vw)
        expect(row.height, `${width}px: the toolbar is ${row.height}px tall, which is two rows`).toBeLessThan(72)
      })
    })
  }
})

// ── The first screen ──────────────────────────────────────────────────────────
test.describe('Type Scale · the ladder starts on the first screen of a phone', () => {
  for (const [width, height] of [[390, 844], [320, 700]]) {
    test.describe(`${width}`, () => {
      test.use({ viewport: { width, height }, ...TOUCH })

      // A phone shows the Preview button and the width segment; the ladder is in the settings
      // sheet. What matters is that no step is stuck under the dock or the sheet's edge: the
      // last one scrolls into the sheet and a tap on the first lands on it.
      // MUTATION: put the catalogue notice back above the work so it covers the page, take the
      // ladder out of the sheet, bring the view tabs back, or let the sheet clip its last step.
      test(`${width}px: the Preview button leads, the ladder is on the page and every step is reachable, with the catalogue loaded and with it degraded`, async ({ page }) => {
        watch(page, `someone opening Type Scale on a ${width}px phone`)
        const reachable = async (when) => {
          await expect(page.locator('.tsc-preview-btn, .tsc-preview-tb'), `${when}: the Preview button is on screen`).toBeVisible()
          await expect(page.locator('.tsc-view-switch'), `${when}: a phone has no Scale / Page switch`).toHaveCount(0)
          await expect(page.locator('.tpv-host'), `${when}: no inline page frame`).toHaveCount(0)
          const seg = await box(page.locator('#tsc-width'))
          const btn = await box(page.locator('.tsc-preview-btn, .tsc-preview-tb'))
          expect(btn.y + btn.height, `${when}: the Preview button leads the width segment`).toBeLessThanOrEqual(seg.y + 1)
          await expect(page.locator('#tsc-sheet'), `${when}: the settings sheet is shut until the dock opens it`).toBeHidden()

          // The ladder is on the page (the sheet holds settings only): the last step scrolls
          // clear of the dock and a tap on the first lands on it.
          await showTypeScaleLadder(page)
          await expect(page.locator('#tsc-sheet .tsc-row'), `${when}: the sheet holds no second ladder`).toHaveCount(0)
          const rows = page.locator('.tsc-output .tsc-row')
          await expect(rows, `${when}: five steps`).toHaveCount(5)
          const first = rows.first()
          const lastRow = rows.last()
          await lastRow.scrollIntoViewIfNeeded()
          await page.evaluate(() => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' }))
          const dock = await box(page.locator('.tl-dock'))
          const last = await box(lastRow)
          expect(last.y + last.height, `${when}: the last step ends above the dock`).toBeLessThanOrEqual(dock.y + 0.5)
          expect(last.y + last.height, `${when}: the last step is on the screen`).toBeLessThanOrEqual(height)

          // A tap on the middle of the first step lands on the step, not on a bar or the dock.
          await first.scrollIntoViewIfNeeded()
          expect(await first.evaluate((el) => {
            const r = el.getBoundingClientRect()
            return el.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2))
          }), `${when}: a tap on the first step lands on it`).toBe(true)
          await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }))
        }
        await go(page, ROUTE)
        await reachable('catalogue loaded')

        await failCatalogue(page)
        await go(page, ROUTE)
        await expect(page.locator('.typ-notice').first(), 'the catalogue did not fall back').toBeAttached()
        await reachable('catalogue degraded')
      })
    })
  }
})

// ── The view bar ──────────────────────────────────────────────────────────────
test.describe('Type Scale · the Preview button and the width menu are one bar from 768', () => {
  for (const [width, height, touch] of [[1024, 768, false]]) {
    test.describe(`${width}`, () => {
      test.use({ viewport: { width, height }, ...(touch ? TOUCH : {}) })

      // MUTATION: put Preview width back inside `.tsc-view-bar`, drop it to a menu, or
      // move it above the Preview button.
      test(`${width}px: Preview width is a three-way segment on the Preview button's row`, async ({ page }) => {
        watch(page, `someone choosing a view at ${width}px`)
        await go(page, ROUTE)
        expect(await settleTypeScaleView(page)).toBe('ladder')
        const tabs = page.locator('.tsc-view-bar .tsc-preview-btn')
        const seg = page.locator('#tsc-width')
        await expect(tabs).toBeVisible()
        await expect(seg).toBeVisible()
        await expect(seg.getByRole('button'), 'Mobile, Tablet, Desktop').toHaveText([/^Mobile\s*375$/, /^Tablet\s*768$/, /^Desktop\s*1440$/])
        await expect(seg.locator('button[aria-pressed="true"]'), 'one width is pressed').toHaveCount(1)
        const t = await box(tabs)
        const s = await box(seg)
        // The Preview button leads and the width segment shares its row, to its right (one bar, as a 768-tall window draws it).
        expect(s.x, `${width}px: the segment sits to the right of the Preview button`).toBeGreaterThanOrEqual(t.x + t.width - 1)
        expect(Math.abs((s.y + s.height / 2) - (t.y + t.height / 2)), `${width}px: the two share one row`).toBeLessThanOrEqual(8)
        await expect(page.locator('.tsc-view-bar .tsc-width-seg'), 'the segment is not in the view bar').toHaveCount(0)
      })
    })
  }
})

// ── The phone's one scroll ────────────────────────────────────────────────────
test.describe('Type Scale · a phone is one scroll, with Code in the sheet', () => {
  test.use({ viewport: { width: 390, height: 844 }, ...TOUCH })

  // MUTATION: bring the Scale / Page / Code tablist back on a phone, put Preview
  // width above the Preview button, or take the Preview button off the page.
  test('the Preview button, then Preview width, with the ladder once on the page and no page-level tabs', async ({ page }) => {
    watch(page, 'someone reading Type Scale on a phone')
    await go(page, ROUTE)
    expect(await settleTypeScaleView(page)).toBe('stack')
    await expect(page.locator('.tsc-view-switch'), 'no page-level tabs').toHaveCount(0)
    const seg = page.locator('#tsc-width')
    await expect(seg.getByRole('button'), 'Mobile, Tablet, Desktop').toHaveText([/^Mobile\s*375$/, /^Tablet\s*768$/, /^Desktop\s*1440$/])
    await expect(seg.locator('button[aria-pressed="true"]'), 'it opens on the phone width').toContainText('Mobile')
    await expect(page.locator('.tsc-preview-btn, .tsc-preview-tb'), 'the Preview button is on the page').toBeVisible()
    await expect(page.locator('.tpv-host'), 'there is no inline page frame').toHaveCount(0)
    const s = await box(seg)
    const k = await box(page.locator('.tsc-preview-btn, .tsc-preview-tb'))
    expect(k.y + k.height, 'the Preview button is above the width segment').toBeLessThanOrEqual(s.y + 1)
    await showTypeScaleLadder(page)
    await expect(page.locator('.tsc-output .tsc-row'), 'the ladder is on the page, once').toHaveCount(5)
    await expect(page.locator('#tsc-sheet .tsc-row'), 'the sheet holds no second copy of the ladder').toHaveCount(0)
  })

  // MUTATION: put the page-level Base and Ratio strip back above the work on a
  // phone, show the ratio's name in long form, or move Specimen ground out of the sheet.
  test('Base, Ratio and Specimen ground are in the sheet, and the ratio trigger reads "Minor third 1.2", the ratio of the phone width shown', async ({ page }) => {
    watch(page, 'someone tuning a scale on a phone')
    await go(page, ROUTE)
    await expect(page.locator('.tsc-row').first()).toBeAttached()
    const sheet = page.locator('#tsc-sheet')
    await expect(sheet, 'the sheet is shut until the dock opens it').toBeHidden()
    await expect(page.locator('#tsc-base'), 'Base is not on the page').toBeHidden()

    await page.locator('.tl-dock .tsc-dock-ratio').tap()
    await expect(sheet).toBeVisible()
    await expect(sheet.getByRole('button', { name: 'Settings', exact: true })).toHaveAttribute('aria-pressed', 'true')
    await expect(sheet.getByRole('button', { name: 'Code', exact: true })).toHaveAttribute('aria-pressed', 'false')
    await expect(sheet.locator('#tsc-base'), 'Base is in Settings').toBeAttached()
    await expect(sheet.locator('#tsc-base + .snapv-value')).toHaveText('15 px')
    const ratio = sheet.locator('#tsc-ratio')
    await expect(ratio, 'the ratio trigger names the ratio short, then its value').toHaveText(/^Minor third\s*1\.2$/)
    await sheet.getByRole('button', { name: 'Fonts', exact: true }).tap()
    await expect(sheet.getByRole('group', { name: 'Heading family' }), 'the families are in Fonts').toBeVisible()
    // The ground moved out of Settings into the preview dialog's Light / Dark switch. On a phone it
    // sits in the dialog's head, so close the Settings sheet and open the dialog from the Preview button.
    await expect(sheet.getByText('Specimen ground'), 'the old Settings ground row is back').toHaveCount(0)
    await page.keyboard.press('Escape')
    await expect(sheet).toBeHidden()
    await page.locator('.tsc-preview-btn, .tsc-preview-tb').tap()
    const preview = page.getByRole('dialog', { name: 'Type scale preview' })
    await expect(preview).toBeVisible()
    await expect(preview.getByRole('group', { name: 'Preview theme' }), 'the dialog carries the ground switch').toBeVisible()
  })

  // MUTATION: make the Code tab a page-level view again, unmount Settings behind
  // it (the open fine-tuning group is lost), or drop the export from the sheet.
  test('the sheet has a Code tab, and Settings keeps its state when it comes back', async ({ page }) => {
    watch(page, 'developer copying a scale on a phone')
    await go(page, ROUTE)
    await page.locator('.tl-dock .tsc-dock-ratio').tap()
    const sheet = page.locator('#tsc-sheet')
    await expect(sheet).toBeVisible()
    await sheet.getByRole('button', { name: 'Fine tuning', exact: true }).tap()
    await expect(sheet.locator('#tsc-up')).toBeVisible()

    await sheet.getByRole('button', { name: 'Code', exact: true }).tap()
    await expect(sheet.getByRole('button', { name: 'Code', exact: true })).toHaveAttribute('aria-pressed', 'true')
    await expect(page.locator('#tsc-export')).toContainText('--text-base')
    await expect(sheet.locator('.tsc-fmt').getByRole('button')).toHaveText(['CSS variables', 'Tailwind v4', 'Tailwind v3', 'SCSS'])
    await expect(sheet.locator('#tsc-base + .snapv-value'), 'Settings is out of sight on the Code tab').toBeHidden()

    await sheet.getByRole('button', { name: 'Settings', exact: true }).tap()
    await expect(sheet.locator('#tsc-base + .snapv-value')).toBeVisible()
    await expect(sheet.locator('#tsc-up'), 'the fine-tuning group is still open').toBeVisible()
    await expect(page.locator('#tsc-export')).toHaveCount(0)
  })

  // MUTATION: take lockScroll({ hold: true }) out of the phone settings sheet. The page then
  // scrolls under the open sheet and the wheel moves it.
  // MUTATION: set the viewport below to 390x760, or give the dialog's stage a min-height taller than the screen:
  // the stage then falls under 410px or the dialog's card scrolls.
  test('at 390x844 the dialog stage is at least 410px tall and the dialog card does not scroll', async ({ page }) => {
    watch(page, 'someone opening the Type Scale preview on a standard phone')
    await page.setViewportSize({ width: 390, height: 844 })
    await go(page, ROUTE)
    expect(await settleTypeScaleView(page)).toBe('stack')
    const dialog = await openTypeScalePreview(page)
    const stage = dialog.locator('.ps-pane-stage')
    await expect(stage).toBeVisible()
    const h = (await stage.boundingBox()).height
    expect(h, `the stage is ${h}px tall`).toBeGreaterThanOrEqual(410)
    const over = await dialog.locator('.tsd-card').evaluate(el => el.scrollHeight - el.clientHeight)
    expect(over, 'the dialog card scrolls').toBeLessThanOrEqual(0)
  })

  test('with the settings sheet open nothing scrolls under it', async ({ page }) => {
    watch(page, 'someone adjusting the scale on a short phone')
    await page.setViewportSize({ width: 390, height: 560 }) // short enough that the ladder has to scroll
    await go(page, ROUTE)
    expect(await settleTypeScaleView(page)).toBe('stack')
    const ladder = page.locator('.tsc-view')
    const top = () => page.evaluate(() => (document.scrollingElement || document.documentElement).scrollTop)
    const ladderTop = () => ladder.evaluate((el) => el.scrollTop)

    // The page itself never scrolls; the ladder card scrolls inside it.
    const room = await page.evaluate(() => ({ page: document.documentElement.scrollHeight - innerHeight, ladder: document.querySelector('.tsc-view').scrollHeight - document.querySelector('.tsc-view').clientHeight }))
    expect(room.page, 'the page has nothing to scroll').toBeLessThanOrEqual(0)

    // `overflow: hidden` only stops the user; script (focus, scrollIntoView, a driver) still moves
    // a scroller, which is what `hold` pins. So the check scrolls by script, then lets two frames pass.
    const nudge = () => page.evaluate(async () => {
      window.scrollBy({ top: 300, behavior: 'instant' })
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
    })

    // Control: the ladder does scroll with the sheet shut, so "stays at 0" below means something.
    expect(room.ladder, 'the ladder has more rows than the short screen shows').toBeGreaterThan(150)
    await nudge()
    await ladder.evaluate((el) => el.scrollBy({ top: 150, behavior: 'instant' }))
    expect(await ladderTop(), 'the ladder scrolls when the sheet is closed').toBeGreaterThan(0)
    await ladder.evaluate((el) => el.scrollTo({ top: 0, behavior: 'instant' }))
    await expect.poll(ladderTop).toBe(0)

    await page.locator('.tl-dock .tsc-dock-ratio').click()
    await expect(page.locator('#tsc-sheet')).toBeVisible()
    await nudge()
    expect(await top(), 'the page moved under the open sheet').toBe(0)
    // A person's wheel over the sheet must not carry through to the ladder card behind it.
    await page.mouse.move(195, 80)
    await page.mouse.wheel(0, 600)
    await nudge()
    expect(await top(), 'the wheel moved the page under the open sheet').toBe(0)
    expect(await ladderTop(), 'the wheel moved the ladder under the open sheet').toBe(0)
  })

  // MUTATION: drop the words from the flag and leave the warning colour and icon: the failing step is then
  // told by colour alone.
  test('the dialog says which step fails in words with a warning icon, and the Sizes sheet lists every step', async ({ page }) => {
    watch(page, 'someone checking the type steps on a phone')
    await go(page, ROUTE)
    expect(await settleTypeScaleView(page)).toBe('stack')
    // The opening sizes all pass, so add a smaller step for the flag to report.
    await page.locator('.tsc-dock-ratio').tap()
    await page.locator('#tsc-down').evaluate((el) => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, '1')
      el.dispatchEvent(new Event('input', { bubbles: true }))
    })
    await page.keyboard.press('Escape')
    await expect(page.locator('.tsc-output .tsc-row')).toHaveCount(6)
    const dialog = await openTypeScalePreview(page)
    // The failing step is told by the dialog's flag, not by a chip's colour: words plus a warning icon.
    const flag = dialog.locator('.ps-flag')
    await expect(flag, 'exactly one flag').toHaveCount(1)
    await expect(flag).toContainText('sm is 9.27 px, under 12 px')
    await expect(flag.locator('svg'), 'the words come with a warning icon').toBeVisible()
    await dialog.getByRole('button', { name: 'Sizes', exact: true }).tap()
    const entries = page.getByRole('dialog', { name: 'Steps in this scene' }).locator('.ps-lg')
    await expect(entries, 'one entry per step').toHaveCount(6)
    await expect(entries.first(), 'a step has its name and size').toContainText('3xl 32.11')
    await expect(entries.last()).toContainText('sm 9.27')
  })

  // MUTATION: leave the desktop wording on the phone, or print the desktop size whatever width is chosen.
  test('past the cap the fit note speaks plainly, and the rows print the chosen width\'s px', async ({ page }) => {
    watch(page, 'someone previewing the desktop sizes on a phone')
    await go(page, ROUTE)
    await expect(page.locator('.tsc-fit-note'), 'nothing is fitted at the phone width').toHaveCount(0)
    await page.locator('#tsc-width').getByRole('button', { name: /Desktop/ }).tap()
    await expect(page.locator('.tsc-fit-note')).toHaveText('Preview sizes are fitted between 8px and 96px to keep the preview readable. The code keeps the true values.')
    await expect(page.locator('.tsc-row .tsc-row-num')).toHaveText(['102.8px', '63.54px', '39.27px', '24.27px', '15px'])
  })
})

// ── Weight ────────────────────────────────────────────────────────────────────
test.describe('Type Scale · weight is a menu', () => {
  test.use({ viewport: { width: 1024, height: 768 } })

  // MUTATION: turn either family's cells back into a menu, or list a weight the family lacks.
  test('1024px: each family has a row of weight cells, and one press restyles the steps', async ({ page }) => {
    watch(page, 'designer choosing a weight')
    await go(page, ROUTE)
    await showTypeScaleLadder(page) // the screen opens on Page; the ladder rows are the Scale view
    // The kit face the page opens on, Instrument Sans, has four weights (400 to 700)
    for (const [id, family, weights] of [['#tsc-hweight', 'Heading', 4], ['#tsc-bweight', 'Body', 4]]) {
      const cells = page.locator(id)
      await expect(cells, `${family} weight is a group of cells`).toBeVisible()
      await expect(cells).not.toHaveAttribute('aria-haspopup', /.*/)
      await expect(cells.locator('button[aria-pressed="true"]'), `${family}: one weight is pressed`).toHaveCount(1)
      expect(await cells.getByRole('button').count(), `${family}: ${weights} weights`).toBe(weights)
    }
    await page.locator('#tsc-hweight').getByRole('button', { name: '500 Medium' }).click()
    await expect(page.locator('#tsc-hweight button[aria-pressed="true"]')).toHaveText('500')
    await expect.poll(() => page.locator('.tsc-row-text--heading').first().evaluate((el) => getComputedStyle(el).fontWeight)).toBe('500')
  })
})

// ── Code at 1440 ──────────────────────────────────────────────────────────────
test.describe('Type Scale · at 1440 Code is a drawer over the foot of the page', () => {
  test.use({ viewport: { width: 1440, height: 900 } })

  // MUTATION: render the export in the page instead of the drawer, size the drawer
  // other than 384px or let it float off the docked bar, or read `formatPills` /
  // `exportPre` before they are declared (the page throws when Code is pressed:
  // ErrorBoundary).
  test('Code opens a full-width 384px drawer on the docked bar with the export, Copy CSS copies it, and Close code gives focus back', async ({ page }) => {
    watch(page, 'developer taking the scale into code at 1440')
    await page.context().grantPermissions(['clipboard-read', 'clipboard-write'])
    await go(page, ROUTE)
    expect(await settleTypeScaleView(page)).toBe('ladder')

    const codeBtn = page.locator('.tsc-dock .tsc-code-btn')
    await expect(codeBtn).toHaveAttribute('aria-expanded', 'false')
    await expect(page.locator('#tsc-code-drawer'), 'the drawer is shut until Code is pressed').toBeHidden()
    await expect(page.locator('#tsc-export')).toBeHidden()

    await showTypeScaleCode(page)
    await expect(codeBtn).toHaveAttribute('aria-expanded', 'true')
    await expect(page.locator('.tsc-error, [data-error-boundary]'), 'the page did not fall over').toHaveCount(0)
    const exportBox = page.locator('#tsc-export')
    // The defaults hold one base for both ends of the range, so the base step is a
    // fixed rem (15 / 16) and the steps above it are clamps.
    await expect(exportBox).toContainText('--text-3xl: clamp(')
    await expect(exportBox).toContainText('--text-base: 0.9375rem;')
    await expect(exportBox).toContainText('--leading: 1.5;')
    await expect(page.locator('.tsc-fmt'), 'the four formats come with it').toBeVisible()
    await expect(page.locator('.tsc-fmt').getByRole('button')).toHaveText(['CSS variables', 'Tailwind v4', 'Tailwind v3', 'SCSS'])

    // The drawer is the full width, 384px high, standing on the 64px docked bar.
    // The drawer slides in over 200ms, so its place is read once it has settled.
    await expect.poll(async () => {
      const d = await box(page.locator('#tsc-code-drawer'))
      const k = await box(page.locator('.tsc-dock'))
      return Math.abs(d.y + d.height - k.y)
    }, { message: 'the drawer stands on the docked bar' }).toBeLessThanOrEqual(1.5)
    const drawer = await box(page.locator('#tsc-code-drawer'))
    const dock = await box(page.locator('.tsc-dock'))
    expect(drawer.x, 'the drawer starts at the left edge').toBeLessThanOrEqual(0.5)
    expect(drawer.width, 'the drawer spans the screen').toBeGreaterThanOrEqual(1439)
    expect(Math.round(drawer.height), 'the drawer is 384px tall').toBe(384)
    expect(Math.round(dock.height), 'the docked bar is 64px').toBe(64)

    await page.locator('[data-tool-toolbar]').getByRole('button', { name: 'Copy CSS', exact: true }).click()
    await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toContain('--text-3xl: clamp(')
    expect(await page.evaluate(() => navigator.clipboard.readText())).toContain('--leading: 1.5;')

    // Close code: the drawer goes, the page is whole again and focus is back on Code.
    await page.getByRole('button', { name: 'Close code' }).click()
    await expect(page.locator('#tsc-code-drawer')).toBeHidden()
    await expect(codeBtn).toHaveAttribute('aria-expanded', 'false')
    await expect(codeBtn, 'focus did not return to the Code button').toBeFocused()
    await expect(page.locator('.tsc-preview-btn, .tsc-preview-tb')).toBeVisible()
  })
})

// ── The catalogue notice ──────────────────────────────────────────────────────
test.describe('Type Scale · the catalogue notice is part of the Fonts section', () => {
  for (const [width, height, touch] of [[1440, 900, false], [390, 844, true]]) {
    test.describe(`${width}`, () => {
      test.use({ viewport: { width, height }, ...(touch ? TOUCH : {}) })

      // MUTATION: render `<FontCatalogNotice>` above `<ToolGrid>` again; the notice
      // is a card over the work and `.typ-notice` has no `.tsc-fonts` parent.
      test(`${width}px: every .typ-notice is inside .tsc-fonts`, async ({ page }) => {
        watch(page, 'someone on Type Scale with the font catalogue down')
        await go(page, ROUTE)
        await expect(page.locator('.tsc-fonts'), 'the Fonts section exists').toHaveCount(1)
        await showCatalogueNotice(page)
        const notices = page.locator('.typ-notice')
        expect(await notices.count(), 'a notice is up').toBeGreaterThan(0)
        const outside = await notices.evaluateAll((els) => els.filter((el) => !el.closest('.tsc-fonts')).map((el) => el.textContent.trim().slice(0, 40)))
        expect(outside, 'notices outside the Fonts section').toEqual([])
        await expect(page.locator('.tsc-fonts .typ-notice')).toContainText('offline')
      })
    })
  }
})

// ── Overflow ──────────────────────────────────────────────────────────────────
test.describe('Type Scale · nothing scrolls sideways on a phone', () => {
  for (const [width, height] of [[320, 700], [390, 844]]) {
    test.describe(`${width}`, () => {
      test.use({ viewport: { width, height }, ...TOUCH })

      // MUTATION: give the ladder row, the toolbar or the code well a fixed width
      // wider than the phone.
      test(`${width}px: the page is no wider than the screen in the one scroll, the width the Desktop preview takes, and the sheet's Settings, Fonts and Code tabs`, async ({ page }) => {
        watch(page, `someone on a ${width}px phone`)
        await go(page, ROUTE)
        await expect(page.locator('.tsc-preview-btn, .tsc-preview-tb')).toBeVisible()

        const seen = []
        const measure = async (what) => {
          const o = await horizontalOverflow(page)
          seen.push({ what, ...o })
        }
        await measure('the page')
        // The Desktop width sets the 102.8px step at the cap, in the longest row (in the sheet).
        await page.locator('#tsc-width').getByRole('button', { name: /Desktop/ }).tap()
        await measure('Desktop width')
        await page.locator('.tl-dock .tsc-dock-ratio').tap()
        const sheet = page.locator('#tsc-sheet')
        await expect(sheet).toBeVisible()
        await expect(page.locator('.tsc-fit-note')).toBeVisible()
        await measure('settings sheet')
        await sheet.getByRole('button', { name: 'Fonts', exact: true }).tap()
        await measure('fonts sheet')
        await sheet.getByRole('button', { name: 'Code', exact: true }).tap()
        await expect(page.locator('#tsc-export')).toBeVisible()
        await measure('code sheet')

        for (const s of seen) {
          expect(s.scroll, `${width}px ${s.what}: the page is ${s.scroll}px wide (${s.wide.join(', ')})`).toBeLessThanOrEqual(s.client)
        }
      })
    })
  }
})

// ── The free-cap wall ─────────────────────────────────────────────────────────
test.describe('Type Scale · the free-cap wall points at the plans', () => {
  for (const [width, height, touch] of [[390, 844, true], [1440, 900, false]]) {
    test.describe(`${width}`, () => {
      test.use({ viewport: { width, height }, ...(touch ? TOUCH : {}) })

      // MUTATION: change the wall button's `to` in SaveTypeSystem.jsx from /plans.
      test(`${width}px: at three saved projects the wall's button goes to /plans`, async ({ page }) => {
        watch(page, 'free designer at the project cap keeping a type scale')
        // The free plan saves up to 3 projects (spec 72 reads the same number from the app).
        await signIn(page, { plan: 'free', projects: 3 })
        await go(page, ROUTE)
        // On a phone Save is in the shell dock; from 768 it is in the page's docked bar.
        const save = page.locator(touch ? '.tl-dock' : '.tsc-dock').getByRole('button', { name: 'Save to a project' })
        if (touch) await save.tap(); else await save.click()
        const wall = page.getByTestId('type-save-wall')
        await expect(wall, 'the cap wall is shown').toBeVisible()
        await expect(wall.locator('.svt-wall-btn')).toHaveAttribute('href', '/plans')
        await expect(page.locator('.svt-save'), 'no way to save past the cap').toHaveCount(0)
      })
    })
  }
})
