// The Type Scale ladder, panel, phone sheet and default preview width
// (fonts build spec, criteria 10 to 13), the docked bar at
// 390, 768 and 1024+, and source order matching screen order below 1024.
//
// Test seam: the /create/type-scale page itself. Every check reads computed
// styles and geometry in a real browser.
import { test, expect } from './base.js'
import { go, signIn, watch } from './helpers.js'
import { closeTypeScalePreview, openTypeScalePreview, settleTypeScaleView, showTypeScaleCode, showTypeScaleLadder } from './type-scale-view.js'

const SIZES = [[1440, 900], [1024, 800], [768, 1024], [390, 844]]

test.describe('Type Scale · ladder, panel, sheet and default width', () => {
  // The ladder draws each step at the width the preview is set to, and prints
  // that size. Written out by hand for the defaults (desktop base 15 and golden
  // ratio 1.618, mobile base 15 and ratio 1.2, joined between 375 and 1440, four
  // steps up and one down): the top step is 102.8 on Desktop, 31.1 on Mobile, and
  // 31.1 + (102.8 - 31.1) x (768 - 375) / (1440 - 375) = 57.56 on Tablet. A
  // window opens on its own device's width. The ladder draws no step above 96px,
  // so the 102.8 step is printed at 102.8 and drawn at 96 with a note saying so.
  const PREVIEW_CAP = 96
  const LARGEST = { 1440: 102.8, 1024: 102.8, 768: 57.56, 390: 31.1 }
  for (const [w, h] of SIZES) {
    test(`10. every step is drawn at the size it prints, for the width the window opens on, unscaled, at ${w}`, async ({ page }) => {
      watch(page, 'designer reading the ladder')
      await page.setViewportSize({ width: w, height: h })
      await go(page, '/create/type-scale')
      // The ladder is the page itself (desktop) or the settings sheet (phone).
      await showTypeScaleLadder(page)
      // The heading rows read "Loading <family>" at 15px until the face is in.
      await expect(page.locator('.tsc-row-text.is-loading')).toHaveCount(0)
      // One ladder, on the page, at every width: a phone's sheet no longer holds a second copy.
      const ladderHost = page.locator('.tsc-output')
      await expect(page.locator('#tsc-sheet .tsc-row'), 'the sheet has no copy of the ladder').toHaveCount(0)
      const rows = await ladderHost.locator('.tsc-row').evaluateAll(els => els.map(el => {
        const text = el.querySelector('.tsc-row-text')
        const transforms = []
        // From the sample itself up: a scale on the sample is the one that matters.
        for (let n = text; n; n = n.parentElement) {
          const cs = getComputedStyle(n)
          if (cs.transform !== 'none' || (cs.zoom && cs.zoom !== '1')) transforms.push(n.className)
        }
        return { px: parseFloat(el.dataset.px), fs: parseFloat(getComputedStyle(text).fontSize), label: el.querySelector('.tsc-row-num').textContent, transforms }
      }))
      expect(rows, 'four steps up, the base and one down').toHaveLength(6)
      if (w < 1024) {
        // A phone or a tablet prints the scale's own size, the one the code keeps ("102.8px"
        // down to "9.27px"), whatever width the preview is drawn at. The rows are
        // drawn at the Mobile width it opens on (top step 31.1), never above their
        // printed size, and nothing is fitted yet, so there is no note.
        expect(rows.map(r => r.label), `${w}px: rows print the scale's own px`).toEqual(['102.8px', '63.54px', '39.27px', '24.27px', '15px', '9.27px'])
        for (const r of rows) {
          expect(r.label, `${w}px: the label is the step's own size`).toBe(`${r.px}px`)
          expect(r.fs, `${w}px: no step is larger on a phone than on desktop`).toBeLessThanOrEqual(r.px)
          expect(r.transforms, 'nothing is scaled with transform or zoom').toEqual([])
        }
        expect(Math.round(rows[0].fs * 10) / 10, `${w}px: the top step is drawn at the width the window opens on`).toBe(Math.round(LARGEST[w < 768 ? 390 : 768] * 10) / 10)
        await expect(page.locator('.tsc-fit-note')).toHaveCount(0)
        // Desktop width puts the 102.8 step past the cap: drawn at 96, still printed 102.8px.
        // The width pills are on the page: one tap switches the previewed width.
        await page.locator('#tsc-width').getByRole('button', { name: /Desktop/ }).click()
        await expect(page.locator('.tsc-fit-note')).toHaveText('Preview sizes are fitted between 8px and 96px to keep the preview readable. The code keeps the true values.')
        const top = page.locator('.tsc-row').first()
        await expect(top.locator('.tsc-row-num')).toHaveText('102.8px')
        expect(parseFloat(await top.locator('.tsc-row-text').evaluate(el => getComputedStyle(el).fontSize)), 'a step past the cap is drawn at the cap').toBe(PREVIEW_CAP)
        return
      }
      const printed = rows.map(r => parseFloat(r.label))
      expect(printed[0], `${w}px: the top step prints the size for the previewed width`).toBeCloseTo(LARGEST[w], 2)
      for (const [i, r] of rows.entries()) {
        const drawn = Math.round(r.fs * 100) / 100
        if (printed[i] <= PREVIEW_CAP) {
          expect(r.label, `${w}px: the printed size is the drawn size`).toMatch(new RegExp(`^${drawn} /`))
        } else {
          expect(drawn, `${w}px: a step past the cap is drawn at the cap`).toBe(PREVIEW_CAP)
        }
        expect(r.fs, `${w}px: no step is larger than its desktop size`).toBeLessThanOrEqual(r.px)
        expect(r.transforms, 'nothing is scaled with transform or zoom').toEqual([])
      }
      expect(rows[0].px, 'the top step is 102.8px on desktop').toBe(102.8)
      // The note shows exactly when a step is past the cap.
      const capped = printed.some(n => n > PREVIEW_CAP)
      await expect(page.locator('.tsc-fit-note'), `${w}px: the cap note shows only when a step is capped`).toHaveCount(capped ? 1 : 0)
      if (capped) await expect(page.locator('.tsc-fit-note')).toContainText('Previews fit 8 to 96px')
    })
  }

  // The spec's rule is that nothing on a step is cut. The token is the one thing
  // on a row that is set to truncate, so check it reads whole at every width
  // (`--text-base` is the longest).
  for (const [w, h] of SIZES) {
    test(`every token reads whole, never cut with an ellipsis, at ${w}`, async ({ page }) => {
      watch(page, 'designer reading the token names')
      await page.setViewportSize({ width: w, height: h })
      await go(page, '/create/type-scale')
      const cut = await page.locator('.tsc-row-name').evaluateAll(els => els
        .map(el => ({ text: el.textContent, over: el.scrollWidth - el.clientWidth }))
        .filter(t => t.over > 0))
      expect(cut, `${w}px: tokens cut short`).toEqual([])
    })
  }

  test('11. the preview opens on the visitor\'s own device size', async ({ page }) => {
    watch(page, 'visitor on a phone, a tablet and a desktop')
    // The dialog opens on Phone below 1024 (a tablet window is still a phone-width stage) and on Desktop from 1024.
    for (const [w, h, want, label, device] of [[390, 844, 'mobile', 'Mobile', 'Phone'], [768, 1024, 'tablet', 'Tablet', 'Phone'], [1440, 900, 'full', 'Desktop', 'Desktop']]) {
      await page.setViewportSize({ width: w, height: h })
      await go(page, '/create/type-scale')
      await expect(page.locator('#tsc-view-panel')).toHaveAttribute('data-width', want)
      await expect(page.locator('#tsc-width button[aria-pressed="true"]')).toContainText(label)
      // The page preview is the dialog now: it opens on the device that matches the window.
      const dialog = await openTypeScalePreview(page)
      if (w < 768) {
        await expect(dialog, 'a phone gets the full-screen strip layout').toHaveAttribute('data-layout', 'strip')
      } else {
        await expect(dialog.getByRole('group', { name: 'Device' }).locator('button[aria-pressed="true"]'), `${w}px opens on ${device}`).toHaveText(device)
      }
      await closeTypeScalePreview(page)
    }
  })

  for (const [w, h] of SIZES) {
    test(`12. Base and Ratio read in full ink; Base is a native range with a value at ${w}`, async ({ page }) => {
      watch(page, 'designer reading the panel')
      await page.setViewportSize({ width: w, height: h })
      await go(page, '/create/type-scale')
      const ink = await page.evaluate(() => getComputedStyle(document.querySelector('.tsc-page')).getPropertyValue('--tl-ink').trim())
      const probe = await page.evaluate(() => {
        // The tool frame's full ink, read inside the page so it resolves as the panel does.
        const t0 = document.createElement('span')
        t0.style.color = 'var(--tl-ink)'
        document.querySelector('.tsc-page').appendChild(t0)
        const full = getComputedStyle(t0).color
        t0.remove()
        const colour = el => getComputedStyle(el).color
        return {
          full,
          base: colour(document.querySelector('#tsc-base + .snapv-value')),
          ratio: colour(document.querySelector('#tsc-ratio')),
          type: document.querySelector('#tsc-base').type,
        }
      })
      expect(ink).not.toBe('')
      expect(probe.type).toBe('range')
      expect(probe.base).toBe(probe.full)
      expect(probe.ratio).toBe(probe.full)
      await expect(page.locator('#tsc-base + .snapv-value')).toHaveText('15 px')
    })
  }

  test('13. the 390 settings sheet is at most 56% of the screen (480px) and the last step can still scroll above it', async ({ page }) => {
    watch(page, 'designer changing a family on a phone')
    await page.setViewportSize({ width: 390, height: 844 })
    await go(page, '/create/type-scale')
    // Exact: the sheet's own name ("Families, preview text and fine tuning")
    // also contains these words, so the loose label matches two elements.
    const sample = page.getByLabel('Preview text', { exact: true })
    await sample.waitFor({ state: 'hidden' })
    await page.getByRole('button', { name: /Scale, families and fine tuning/ }).click()
    const sheet = page.locator('#tsc-sheet')
    await expect(sheet).toBeVisible()
    await page.getByRole('button', { name: 'Fine tuning', exact: true }).click()
    const sheetBox = () => page.evaluate(() => {
      const box = document.querySelector('#tsc-sheet').getBoundingClientRect()
      return { top: box.top, height: box.height }
    })
    const { top: sheetTop, height: sheetH } = await sheetBox()
    // The sheet is min(56dvh, 480px) tall: 472.64px on an 844px screen.
    expect(sheetH, 'the sheet is capped at 56% of the viewport and 480px').toBeLessThanOrEqual(Math.min(844 * 0.56, 480) + 1)
    expect(sheetTop, 'the sheet leaves the top of the screen showing').toBeGreaterThan(200)
    // The ladder lives in the sheet now, which scrolls inside itself: the last step
    // scrolls into view and ends inside the sheet, above the screen's foot.
    await page.locator('.tsc-row').last().scrollIntoViewIfNeeded()
    const last = await page.locator('.tsc-row').last().evaluate(el => el.getBoundingClientRect().bottom)
    expect(last, 'the last step ends inside the sheet').toBeLessThanOrEqual(sheetTop + sheetH + 1)
    expect(last, 'the last step is on the screen').toBeLessThanOrEqual(844)
    await page.getByRole('button', { name: 'Done' }).click()
    await expect(sheet).toBeHidden()
  })

  // While the brand kit walkthrough is on, its bar takes the foot of a phone, the
  // tab bar goes, and the docked bar lifts onto the walkthrough's bar. The
  // sheet has to lift with it, or its last controls sit under the docked bar.
  // The tool's own dock keeps the screen's bottom edge and the walkthrough bar
  // sits on it; the sheet ends above both.
  test('13b. with the brand kit bar showing, the 390 sheet ends where the walkthrough bar begins', async ({ page }) => {
    watch(page, 'designer changing a family on a phone, mid walkthrough')
    await page.addInitScript(() => {
      try {
        if (sessionStorage.getItem('__fs_seeded') === '1') return
        sessionStorage.setItem('__fs_seeded', '1')
        localStorage.setItem('vs-uikit-guide', '1')
        localStorage.setItem('vs-uikit-guide-seen', '1')
      } catch { /* private mode */ }
    })
    await page.setViewportSize({ width: 390, height: 844 })
    await go(page, '/create/type-scale')
    await expect(page.getByRole('region', { name: 'Brand kit walkthrough' })).toBeVisible()
    await page.getByRole('button', { name: /Scale, families and fine tuning/ }).click()
    const sheet = page.locator('#tsc-sheet')
    await expect(sheet).toBeVisible()
    const m = await page.evaluate(() => ({
      sheetBottom: document.querySelector('#tsc-sheet').getBoundingClientRect().bottom,
      railTop: document.querySelector('[aria-label="Brand kit walkthrough"]').getBoundingClientRect().top,
      railBottom: document.querySelector('[aria-label="Brand kit walkthrough"]').getBoundingClientRect().bottom,
      vh: window.innerHeight,
    }))
    expect(Math.round(m.sheetBottom), 'the sheet stops at the walkthrough bar, not under it').toBeLessThanOrEqual(Math.round(m.railTop) + 1)
  })

  test('K17 and K19: letter spacing survives Reset, and no step is larger on a phone', async ({ page }) => {
    watch(page, 'designer resetting the scale')
    await go(page, '/create/type-scale')
    await showTypeScaleLadder(page)
    const tracking =() => page.locator('.tsc-row-text--heading').first().evaluate(el => getComputedStyle(el).letterSpacing)
    const first = await tracking()
    await page.getByRole('button', { name: 'Reset scale' }).click()
    expect(await tracking(), 'same letter spacing on first load and after Reset').toBe(first)
    await showTypeScaleCode(page)
    const code = await page.locator('#tsc-export').textContent()
    expect(code, 'no "+ -" in a clamp').not.toContain('+ -')
    for (const m of code.matchAll(/\/\* ([\d.]+)px → ([\d.]+)px \*\//g)) {
      expect(Number(m[1]), 'a step is never larger on a phone than on desktop').toBeLessThanOrEqual(Number(m[2]))
    }
  })
})

// ── Where Save to a project lives ─────────────────────────────────────────────
// From 768 it is the right-hand button of the docked bar at the foot of the
// screen, with Code and the status line on the left; the toolbar has no Save.
// The dock is sticky, so it is on screen however far the page has scrolled, and
// the Save menu opens upward from the button. A phone has its own dock (spec 306).
// The viewport is short on purpose, so the page is taller than the screen and a
// dock that is meant to stick has to.
//
// MUTATION: move Save back into the toolbar and the dock check goes red; drop the
// dock's sticky position and the "stays on screen" check goes red.
const DOCK_SIZES = [[1024, 700], [1200, 700], [1440, 900]]

test.describe('Type Scale · where Save to a project lives', () => {

  for (const [w, h] of DOCK_SIZES) {
    test(`${w}: Save to a project is the docked bar's right-hand button, stays on screen at the end of the page, and the toolbar has none`, async ({ page }) => {
      watch(page, 'designer keeping a scale')
      await page.setViewportSize({ width: w, height: h })
      await go(page, '/create/type-scale')
      const dock = page.locator('.tsc-dock')
      const save = dock.getByRole('button', { name: 'Save to a project' })
      await expect(save).toBeVisible()
      await expect(page.locator('[data-tool-toolbar]').getByRole('button', { name: 'Save to a project' })).toHaveCount(0)

      const boxes = await page.evaluate(() => {
        const rect = (el) => { const r = el.getBoundingClientRect(); return { left: r.left, right: r.right, top: r.top, bottom: r.bottom, height: r.height } }
        return {
          dock: rect(document.querySelector('.tsc-dock')),
          code: rect(document.querySelector('.tsc-dock .tsc-code-btn')),
          save: rect(document.querySelector('.tsc-dock .tsc-save')),
          vw: document.documentElement.clientWidth,
          vh: window.innerHeight,
        }
      })
      expect(boxes.code.right, `${w}px: Code is left of Save`).toBeLessThanOrEqual(boxes.save.left)
      expect(Math.abs(boxes.save.top - boxes.code.top), `${w}px: Code and Save are on one row`).toBeLessThanOrEqual(2)
      expect(boxes.save.right, `${w}px: Save is at the right of the dock`).toBeGreaterThan(boxes.vw - 40)
      expect(boxes.save.right).toBeLessThanOrEqual(boxes.vw)
      expect(Math.round(boxes.dock.bottom), `${w}px: the dock is the foot of the screen`).toBe(boxes.vh)
      expect(boxes.dock.height, `${w}px: the dock is 64px tall`).toBe(64)

      expect(await settleTypeScaleView(page), `${w}px shows the ladder`).toBe('ladder')

      // The dock is still in view after the page scrolls to the end (the page may not scroll at all).
      await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
      await expect(save, `${w}px: Save stays in the viewport at the end of the page`).toBeInViewport()
    })
  }

  for (const [w, h] of [[1024, 700], [1200, 700]]) {
    test(`Save opens its menu upward from the docked button, whole on the screen, at ${w}`, async ({ page }) => {
      watch(page, 'signed in designer keeping a scale')
      await signIn(page, { plan: 'free', projects: 1 })
      await page.setViewportSize({ width: w, height: h })
      await go(page, '/create/type-scale')
      const trigger = page.locator('.tsc-dock .tsc-save')
      await expect(trigger).toHaveAttribute('aria-expanded', 'false')
      await trigger.click()
      await expect(trigger).toHaveAttribute('aria-expanded', 'true')
      const menu = page.locator('.svt-menu')
      await expect(menu).toBeVisible()
      const m = await page.evaluate(() => {
        const r = document.querySelector('.svt-menu').getBoundingClientRect()
        const t = document.querySelector('.tsc-dock .tsc-save').getBoundingClientRect()
        return { top: r.top, bottom: r.bottom, left: r.left, right: r.right, triggerTop: t.top, triggerRight: t.right, vw: document.documentElement.clientWidth }
      })
      expect(m.bottom, 'the menu opens above the button').toBeLessThanOrEqual(m.triggerTop)
      expect(m.top, 'the menu is not cut off at the top of the screen').toBeGreaterThanOrEqual(0)
      expect(m.left).toBeGreaterThanOrEqual(0)
      expect(m.right, 'the menu is not cut off at the right').toBeLessThanOrEqual(m.vw)
      expect(Math.abs(m.right - m.triggerRight), 'the menu hangs from the right, under which Save sits').toBeLessThanOrEqual(24)
      await page.keyboard.press('Escape')
      await expect(menu).toBeHidden()
    })
  }
})

// ── Source order is screen order ──────────────────────────────────────────────
// Below 1024 the panel (Base, Ratio, families) is above the ladder on screen.
// It is also first in the source, with no CSS `order`, so a screen reader reads
// it first and Tab reaches it first. From 1024 it sits in the right-hand
// column; its place in the source stays first, as on Font Pair.
//
// MUTATION: move <ToolPanel> back after <ToolMain> in TypeScale.jsx and give
// `.tsc-config` / `.tsc-sec-scale` an `order`, and the source and Tab checks
// go red at 768 and 1023 while the screen check stays green.
test.describe('Type Scale · source order, Tab order and screen order agree below 1024', () => {
  // 768 to 1023 is the phone pattern: the page is the width bar and the Preview button alone, and the scale (Base, Ratio, families)
  // is in the settings sheet the toolbar's ratio trigger opens. The panel is not on the page.
  for (const [w, h] of [[768, 1024], [1023, 800]]) {
    test(`at ${w} the Preview button is on the page, the scale is in the sheet from the toolbar's ratio trigger, and the closed sheet is out of reach`, async ({ page }) => {
      watch(page, 'keyboard designer on a tablet')
      await page.setViewportSize({ width: w, height: h })
      await go(page, '/create/type-scale')
      expect(await settleTypeScaleView(page)).toBe('stack')
      await expect(page.locator('.tsc-config:visible'), 'the inline panel is not on a tablet page').toHaveCount(0)
      await expect(page.locator('.tsc-view-switch'), 'no Scale / Page switch').toHaveCount(0)
      const trigger = page.locator('[data-tool-toolbar] .tsc-dock-ratio:visible').first()
      await expect(trigger, 'the ratio trigger is on the toolbar').toBeVisible()
      const sheet = page.locator('#tsc-sheet')
      await expect(sheet, 'the closed sheet is out of reach').toBeHidden()
      // Reached by keyboard, the trigger opens the sheet, and Base and Ratio are in it.
      await trigger.focus()
      await page.keyboard.press('Enter')
      await expect(sheet).toBeVisible()
      await expect(sheet.locator('.tsc-sec-scale')).toBeVisible()
      await page.keyboard.press('Escape')
      await expect(sheet).toBeHidden()
      await expect(trigger, 'focus returns to the trigger').toBeFocused()
    })
  }

  // From 1024 the panel is on the page, first in the source with no CSS `order`.
  test('at 1024 the panel comes before the work in the source, and nothing is reordered with CSS', async ({ page }) => {
    watch(page, 'keyboard designer on a laptop')
    await page.setViewportSize({ width: 1024, height: 768 })
    await go(page, '/create/type-scale')
    await settleTypeScaleView(page)
    const source = await page.evaluate(() => {
      const follows = (a, b) => !!(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING)
      const cfg = document.querySelector('.tsc-config')
      const out = document.querySelector('.tsc-output')
      return {
        panelThenWork: follows(cfg, out),
        orders: [...document.querySelectorAll('.tsc-config, .tsc-config *, .tsc-output')].filter(el => getComputedStyle(el).order !== '0').map(el => el.className),
      }
    })
    expect(source.panelThenWork, 'the panel comes before the work in the source').toBe(true)
    expect(source.orders.filter(c => !/snapv-value/.test(c)), 'nothing is reordered with CSS').toEqual([])
  })

  // A phone shows the width segment, then the page preview, then the dock. The ladder,
  // Base, Ratio and the families are in the settings sheet the dock opens, which stays
  // out of the way (and out of the Tab order) until it is opened.
  test('at 390 the Preview button, the width and the dock run in that order, the ladder is on the page once, and the closed sheet is out of reach', async ({ page }) => {
    watch(page, 'keyboard designer on a phone')
    await page.setViewportSize({ width: 390, height: 844 })
    await go(page, '/create/type-scale')
    await settleTypeScaleView(page)

    const source = await page.evaluate(() => {
      const follows = (a, b) => !!(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING)
      const width = document.querySelector('.tsc-width-bar')
      const screen = document.querySelector('.tsc-preview-btn, .tsc-preview-tb')
      const dock = document.querySelector('[data-tl-dock]')
      return {
        screenThenWidth: follows(screen, width),
        widthThenDock: !!dock && follows(width, dock),
        ladderInSheet: !!document.querySelector('#tsc-sheet .tsc-ladder'),
        ladders: document.querySelectorAll('.tsc-ladder').length,
        tabs: document.querySelectorAll('.tsc-view-switch, [role="tablist"][aria-label="Output view"]').length,
        orders: [...document.querySelectorAll('.tsc-config, .tsc-config *, .tsc-output, .tsc-output *')].filter(el => getComputedStyle(el).order !== '0').map(el => el.className),
      }
    })
    expect(source.screenThenWidth, 'the Preview button comes before Preview width').toBe(true)
    expect(source.widthThenDock, 'the dock is last, as it is on screen').toBe(true)
    expect(source.ladderInSheet, 'the sheet holds no second ladder').toBe(false)
    expect(source.ladders, 'the ladder renders once').toBe(1)
    expect(source.tabs, 'a phone has no Scale / Page switch').toBe(0)
    expect(source.orders.filter(c => !/snapv-value/.test(c)), 'nothing is reordered with CSS').toEqual([])

    const tops = await page.evaluate(() => {
      const top = sel => document.querySelector(sel).getBoundingClientRect().top + window.scrollY
      return { width: top('#tsc-width'), screen: top('.tsc-preview-btn, .tsc-preview-tb') }
    })
    expect(tops.screen, 'the Preview button is above Preview width').toBeLessThan(tops.width)

    await expect(page.locator('#tsc-sheet')).toBeHidden()
    await page.locator('[data-tool-toolbar] button:visible').last().focus()
    const stops = []
    for (let i = 0; i < 20; i += 1) {
      await page.keyboard.press('Tab')
      const stop = await page.evaluate(() => {
        const el = document.activeElement
        const zone = el.closest('.tsc-row') ? 'row' : el.closest('.tsc-sheet') ? 'sheet' : el.closest('.tsc-width-bar') ? 'width' : el.closest('.tsc-preview-btn, .tsc-preview-tb') ? 'preview' : 'other'
        return { zone, name: (el.getAttribute('aria-label') || el.textContent || el.id).trim().slice(0, 40) }
      })
      stops.push(stop)
    }
    const zones = stops.map(s => s.zone).filter(z => z !== 'other').filter((z, i, all) => z !== all[i - 1])
    const walked = `Tab walked ${stops.map(s => `${s.zone}:${s.name}`).join(' > ')}`
    expect(zones, walked).not.toContain('sheet')
    // The ladder is on the page now, so its rows' Copy buttons are tab stops, after the width and before the dock.
    // The Preview item is a toolbar item on a phone, so the walk (which starts from the toolbar's last button) meets the width, then the rows.
    await expect(page.locator('[data-tool-toolbar] .tsc-preview-tb')).toHaveCount(1)
    expect(zones.slice(0, 2), walked).toEqual(['width', 'row'])
    expect(stops.filter(s => s.zone === 'row'), walked).toHaveLength(6)
  })

  for (const [w, h] of [[1024, 800], [1200, 900], [1440, 900]]) {
    test(`from 1024 the panel stays in the right-hand column, as before, at ${w}`, async ({ page }) => {
      watch(page, 'designer on a laptop')
      await page.setViewportSize({ width: w, height: h })
      await go(page, '/create/type-scale')
      await showTypeScaleLadder(page)
      const g =await page.evaluate(() => {
        const out = document.querySelector('.tsc-output').getBoundingClientRect()
        const cfg = document.querySelector('.tsc-config').getBoundingClientRect()
        return { outLeft: out.left, outRight: out.right, outTop: out.top, cfgLeft: cfg.left, cfgTop: cfg.top, cfgWidth: cfg.width }
      })
      expect(g.outLeft, 'the ladder is the left column').toBeLessThan(g.cfgLeft)
      expect(g.outRight).toBeLessThanOrEqual(g.cfgLeft)
      expect(Math.abs(g.outTop - g.cfgTop), 'both columns start on the same line').toBeLessThanOrEqual(1)
      expect(Math.round(g.cfgWidth), 'the panel is 336px').toBe(336)
    })
  }
})

// ── The ladder and its Preview button ───────────────────────────────────────────
// The Scale ladder is the only main view from 1024: there is no Scale / Page switch and no inline
// page. The Preview button opens the dialog (spec 6xx covers the dialog itself). Code is a drawer
// opened from the docked bar at every width from 768.
//
// MUTATION: put the Scale / Page switch (or the inline frame) back on the page and the "no switch"
// checks go red at 1440 and 1024 alike.
//
test.describe('Type Scale · the ladder and its Preview button', () => {
  test('at 1440 the ladder is the one view, with a Preview button and no Scale / Page switch', async ({ page }) => {
    watch(page, 'designer on a wide screen')
    await page.setViewportSize({ width: 1440, height: 900 })
    await go(page, '/create/type-scale')
    expect(await settleTypeScaleView(page)).toBe('ladder')

    await expect(page.getByRole('tablist', { name: 'Output view' })).toHaveCount(0)
    await expect(page.locator('#tsc-view-panel')).not.toHaveAttribute('role', 'tabpanel')
    await expect(page.locator('#tsc-view-panel')).toHaveAttribute('data-view', 'scale')
    await expect(page.locator('.tpv-host')).toHaveCount(0)
    await expect(page.locator('.tsc-row')).toHaveCount(6)
    await expect(page.locator('.tsc-preview-btn, .tsc-preview-tb')).toBeVisible()
  })

  test('at 1440 the page opens on Desktop width', async ({ page }) => {
    watch(page, 'designer judging a desktop page')
    await page.setViewportSize({ width: 1440, height: 900 })
    await go(page, '/create/type-scale')
    expect(await settleTypeScaleView(page)).toBe('ladder')

    // Visible with no tab to press, and already on the visitor's own size.
    await expect(page.locator('#tsc-view-panel')).toHaveAttribute('data-width', 'full')
    await expect(page.locator('#tsc-width')).toBeVisible()
    await expect(page.locator('#tsc-width button[aria-pressed="true"]')).toContainText('Desktop')
  })

  test('at 1024 the Preview button is there and Code is a drawer from the docked bar', async ({ page }) => {
    watch(page, 'designer on a laptop')
    await page.setViewportSize({ width: 1024, height: 800 })
    await go(page, '/create/type-scale')
    expect(await settleTypeScaleView(page)).toBe('ladder')

    await expect(page.getByRole('tablist', { name: 'Output view' })).toHaveCount(0)
    await expect(page.locator('.tsc-preview-btn, .tsc-preview-tb')).toBeVisible()
    await expect(page.locator('#tsc-view-panel')).toHaveAttribute('data-view', 'scale')
    // Code is a drawer, closed until the dock's Code is pressed.
    await expect(page.locator('.tsc-dock .tsc-code-btn')).toHaveAttribute('aria-expanded', 'false')
    await expect(page.locator('#tsc-code-drawer')).toBeHidden()
    await expect(page.locator('.tsc-dock').getByRole('button', { name: 'Save to a project' })).toBeVisible()

    await showTypeScaleCode(page)
    await expect(page.locator('#tsc-view-panel')).toHaveAttribute('data-view', 'scale')
    await expect(page.locator('#tsc-export')).toContainText('--text-base')
  })
})
