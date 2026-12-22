// /create/contrast, the Preview dialog: the button opens it, the five scenes switch, "Show parts" marks the
// parts a pair fails, the legend names the pair, pinning draws rings, Escape gives focus back, and the
// dialog never scrolls as a whole (only the stage may) at five viewports in both themes.
//
//   P1  the Preview button opens the dialog at 1440, 390 and 320
//   P2  the five scenes are tabs and the arrow keys move between them
//   P3  Show parts is off at rest; a failing pair outlines one group per real scene, a passing pair none, and no label text appears
//   P4  the legend's first chip names the pair's ratio
//   P5  pinning a chip draws rings and shows no tag
//   P6  Escape and Close shut it and focus goes back to the Preview button
//   P8  the Alert toast covers no text in the first view
//   P9  the footer button reads Preview at 800 and keeps its full name
//   P7  the dialog body never scrolls, and neither does the page behind it
//
// MUTATIONS, each to be watched going red:
//   P3  make fails() in dialogChecks.js always return false (the group test goes red)
//   P4  start the legend rows with a job instead of the pair in dialogChecks.js
//   P5  render `.ps-rtag` for pinned chips in PreviewStage
//   P7  give `.ctd-card` `overflow:auto` with a taller child
import { test, expect } from './base.js'
import { go } from './helpers.js'

const FAIL = '?fg=777777&bg=FFFFFF' // 4.48:1, fails 4.5:1 body text
const PASS = '?fg=111111&bg=FFFFFF'
const SCENES = ['Sign-up', 'Pricing', 'Alert', 'Text', 'Form']
const REAL_SCENES = SCENES.slice(0, 3)

async function open(browser, { width, height, query = FAIL, theme = 'light' }) {
  const ctx = await browser.newContext({ viewport: { width, height } })
  await ctx.addInitScript((t) => { try { localStorage.setItem('vs-t', t) } catch { /* private mode */ } }, theme)
  const page = await ctx.newPage()
  await go(page, `/create/contrast${query}`)
  await expect(page.locator('.cs').first()).toBeVisible()
  return { ctx, page }
}
const dialog = (page) => page.getByRole('dialog', { name: 'Contrast preview' })
async function openDialog(page) {
  // The narrowest phones keep Preview in the toolbar's More menu.
  const button = page.locator('.cc-preview-btn:visible').first()
  const more = page.locator('.tl-toolbar').getByRole('button', { name: /^More/ })
  await expect(button.or(more).first()).toBeVisible()
  if (await button.count()) await button.click()
  else {
    await more.click()
    await page.getByRole('button', { name: /^Preview/ }).locator('visible=true').first().click()
  }
  await expect(dialog(page)).toBeVisible()
  await expect(dialog(page).locator('.tp-stage').first()).toBeVisible()
}
const showParts = (page) => dialog(page).getByRole('button', { name: 'Show parts' })

for (const [width, height] of [[390, 844], [1440, 900]]) {
  test(`P1 the Preview button opens the dialog at ${width}`, async ({ browser }) => {
    const { ctx, page } = await open(browser, { width, height })
    const btn = page.locator('.cc-preview-btn:visible')
    await expect(btn).toHaveCount(1)
    await expect(btn).toHaveAccessibleName('Preview on real screens')
    const box = await btn.boundingBox()
    expect(box.x >= 0 && box.x + box.width <= width && box.width >= 24 && box.height >= 24, `the button sits on screen at a tappable size at ${width}`).toBe(true)
    await expect(btn).toHaveAttribute('aria-expanded', 'false')
    await openDialog(page)
    await expect(btn).toHaveAttribute('aria-expanded', 'true')
    await ctx.close()
  })
}

// Below 360 the toolbar has no room for Preview, so it is the first item in More (before Send feedback).
test('P1 at 320 Preview is the first More item, opens the dialog with focus inside, and focus returns to More on close', async ({ browser }) => {
  const { ctx, page } = await open(browser, { width: 320, height: 640 })
  await expect(page.locator('[data-tool-toolbar] .cc-preview-btn')).toHaveCount(0)
  const more = page.locator('[data-tool-toolbar]').getByRole('button', { name: 'More', exact: true })
  await more.click()
  const menu = page.getByRole('dialog', { name: 'More' })
  await expect(menu).toBeVisible()
  const ids = await menu.locator('[data-tl-menu-item]').evaluateAll((els) => els.map((el) => el.dataset.tlMenuItem))
  expect(ids, 'Preview comes first, then Send feedback').toEqual(['preview', 'feedback'])
  await menu.locator('[data-tl-menu-item="preview"]').click()
  await expect(dialog(page)).toBeVisible()
  await expect(dialog(page).locator('.tp-stage').first()).toBeVisible()
  expect(await page.evaluate(() => !!document.activeElement?.closest('[role="dialog"][aria-label="Contrast preview"], [role="dialog"][aria-modal="true"]')), 'focus is inside the dialog').toBe(true)
  await page.keyboard.press('Escape')
  await expect(dialog(page)).toBeHidden()
  await expect(more, 'focus goes back to More').toBeFocused()
  await ctx.close()
})

// With Preview out of the toolbar, a long name keeps both its lines at 320 and the bar does not grow.
test('P1 at 320 touch a long name takes two lines with nothing cut, and the bar is as tall as with a short name', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 320, height: 568 }, isMobile: true, hasTouch: true })
  const page = await ctx.newPage()
  await go(page, '/create/contrast')
  await expect(page.locator('.cs').first()).toBeVisible()
  const measure = () => page.evaluate(() => {
    const t = document.querySelector('.tl-title:not(.sr-only)')
    const bar = document.querySelector('[data-tool-toolbar]')
    return { lines: Math.round(t.getBoundingClientRect().height / parseFloat(getComputedStyle(t).lineHeight)), clipY: t.scrollHeight - t.clientHeight, bar: Math.round(bar.getBoundingClientRect().height) }
  })
  const one = await measure()
  expect(one.lines, 'the real name is one line').toBe(1)
  await page.evaluate(() => { document.querySelector('.tl-title:not(.sr-only)').textContent = 'Contrast Checker and Accessibility Pairing' })
  const two = await measure()
  expect(two.lines, 'the long name takes two lines').toBe(2)
  expect(two.clipY, 'two lines lose nothing').toBeLessThanOrEqual(0)
  expect(two.bar, 'the bar is as tall as with the short name').toBe(one.bar)
  await ctx.close()
})

// 360 to 429 the toolbar's Preview is the icon alone, 44px square, still named in full; from 430 it shows its word.
for (const [width, iconOnly] of [[360, true], [390, true], [400, true], [429, true], [430, false]]) {
  test(`P1 at ${width} the toolbar Preview is ${iconOnly ? 'icon-only at 44px' : 'labelled'} and named Preview on real screens`, async ({ browser }) => {
    const { ctx, page } = await open(browser, { width, height: 844 })
    const btn = page.locator('[data-tool-toolbar] .cc-preview-btn:visible')
    await expect(btn).toHaveCount(1)
    await expect(btn).toHaveAccessibleName('Preview on real screens')
    const box = await btn.boundingBox()
    if (iconOnly) {
      expect(box.width, 'the icon button is 44 wide').toBeGreaterThanOrEqual(44)
      expect(box.height, 'the icon button is 44 tall').toBeGreaterThanOrEqual(44)
      await expect(btn.locator('.cc-preview-txt')).toBeHidden()
    } else {
      await expect(btn.locator('.cc-preview-txt')).toBeVisible()
      expect((await btn.innerText()).trim()).toBe('Preview')
    }
    await ctx.close()
  })
}

for (const width of [360, 390, 400, 429]) {
  test(`P1 at ${width} Preview is still in the toolbar and More holds only Send feedback`, async ({ browser }) => {
    const { ctx, page } = await open(browser, { width, height: 844 })
    await expect(page.locator('[data-tool-toolbar] .cc-preview-btn:visible')).toHaveCount(1)
    await page.locator('[data-tool-toolbar]').getByRole('button', { name: 'More', exact: true }).click()
    const ids = await page.getByRole('dialog', { name: 'More' }).locator('[data-tl-menu-item]').evaluateAll((els) => els.map((el) => el.dataset.tlMenuItem))
    expect(ids).toEqual(['feedback'])
    await ctx.close()
  })
}

test('P2 the five scenes are tabs and the arrow keys move between them', async ({ browser }) => {
  const { ctx, page } = await open(browser, { width: 1440, height: 900 })
  await openDialog(page)
  const tabs = dialog(page).getByRole('tab')
  await expect(tabs).toHaveCount(5)
  for (let i = 0; i < 5; i++) await expect(tabs.nth(i)).toContainText(SCENES[i])
  await expect(tabs.nth(0), 'the Sign-up form is the scene at rest').toHaveAttribute('aria-selected', 'true')
  await tabs.nth(0).focus()
  for (let i = 1; i < 5; i++) {
    await page.keyboard.press('ArrowDown')
    await expect(tabs.nth(i), `ArrowDown reaches ${SCENES[i]}`).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(tabs.nth(i)).toHaveAttribute('aria-selected', 'true')
    await expect(dialog(page).getByRole('tabpanel', { name: SCENES[i] })).toBeVisible()
  }
  for (let i = 0; i < 5; i++) {
    await tabs.nth(i).click()
    await expect(dialog(page).getByRole('tabpanel', { name: SCENES[i] })).toBeVisible()
  }
  await ctx.close()
})

test('P2 on a phone a scene is picked from the Previews sheet', async ({ browser }) => {
  const { ctx, page } = await open(browser, { width: 390, height: 844 })
  await openDialog(page)
  await dialog(page).locator('.ps-pick').click()
  const sheet = page.getByRole('dialog', { name: 'Previews' })
  await expect(sheet.getByRole('tab')).toHaveCount(5)
  await sheet.getByRole('tab', { name: /^Pricing/ }).click()
  await expect(dialog(page).getByRole('tabpanel', { name: 'Pricing' })).toBeVisible()
  await ctx.close()
})

const pickScene = (page, scene) => dialog(page).getByRole('tab', { name: new RegExp(`^${scene}`) }).click()
const groups = (page) => dialog(page).locator('[data-gfail="on"]')
// What a person can read on the stage: the scenes' text, whatever the toggle says.
const stageText = (page) => dialog(page).locator('.tp-stage').first().innerText()

test('P3 Show parts is off at rest and a failing pair outlines one group at a time in each real scene', async ({ browser }) => {
  const { ctx, page } = await open(browser, { width: 1440, height: 900, query: FAIL })
  await openDialog(page)
  await expect(showParts(page)).toHaveAttribute('aria-pressed', 'false')
  for (const scene of REAL_SCENES) {
    await pickScene(page, scene)
    await expect(dialog(page).getByRole('tabpanel', { name: scene })).toBeVisible()
    await expect(groups(page), `${scene}: nothing is outlined with Show parts off`).toHaveCount(0)
  }
  await showParts(page).click()
  await expect(showParts(page)).toHaveAttribute('aria-pressed', 'true')
  for (const scene of REAL_SCENES) {
    await pickScene(page, scene)
    await expect(dialog(page).getByRole('tabpanel', { name: scene })).toBeVisible()
    await expect(groups(page).first(), `${scene}: a failing group is outlined`).toBeAttached()
    const n = await groups(page).count()
    const nested = await dialog(page).locator('[data-gfail="on"] [data-gfail="on"]').count()
    expect(n, `${scene}: ${n} groups outlined`).toBeGreaterThan(0)
    expect(nested, `${scene}: groups never nest`).toBe(0)
  }
  await showParts(page).click()
  for (const scene of REAL_SCENES) {
    await pickScene(page, scene)
    await expect(dialog(page).getByRole('tabpanel', { name: scene })).toBeVisible()
    await expect(groups(page), `${scene}: switching Show parts off clears every outline`).toHaveCount(0)
  }
  await ctx.close()
})

test('P3 with a passing pair Show parts outlines the parts and marks none as failing', async ({ browser }) => {
  const { ctx, page } = await open(browser, { width: 1440, height: 900, query: PASS })
  await openDialog(page)
  await showParts(page).click()
  await expect(showParts(page)).toHaveAttribute('aria-pressed', 'true')
  for (const scene of SCENES) {
    await pickScene(page, scene)
    await expect(dialog(page).getByRole('tabpanel', { name: scene })).toBeVisible()
    await expect(dialog(page).locator('[data-role]').first(), `${scene} has parts that could be marked`).toBeAttached()
    await expect(groups(page), `${scene}: nothing is marked as failing`).toHaveCount(0)
    const outlined = () => dialog(page).locator('[data-group]:visible').evaluateAll((els) => els.filter((el) => getComputedStyle(el).outlineStyle === 'solid').length)
    expect(await outlined(), `${scene}: the switch still shows where the parts are`).toBeGreaterThan(0)
    await expect(dialog(page).locator('[data-fail="on"]'), `${scene}: no part is marked`).toHaveCount(0)
  }
  await ctx.close()
})

test('P3 Text and Form outline their failing groups, once each, and a passing pair none', async ({ browser }) => {
  const bad = await open(browser, { width: 1440, height: 900, query: FAIL })
  await openDialog(bad.page)
  await showParts(bad.page).click()
  for (const scene of ['Text', 'Form']) {
    await pickScene(bad.page, scene)
    await expect(dialog(bad.page).getByRole('tabpanel', { name: scene })).toBeVisible()
    await expect(groups(bad.page).first(), `${scene}: a failing group is outlined`).toBeAttached()
    expect(await dialog(bad.page).locator('[data-gfail="on"] [data-gfail="on"]').count(), `${scene}: groups never nest`).toBe(0)
    expect(await dialog(bad.page).locator('[data-group] [data-group]').count(), `${scene}: groups are never inside groups`).toBe(0)
  }
  await bad.ctx.close()
  const good = await open(browser, { width: 1440, height: 900, query: PASS })
  await openDialog(good.page)
  await showParts(good.page).click()
  for (const scene of ['Text', 'Form']) {
    await pickScene(good.page, scene)
    await expect(dialog(good.page).getByRole('tabpanel', { name: scene })).toBeVisible()
    await expect(dialog(good.page).locator('[data-group]').first(), `${scene} has groups to outline`).toBeAttached()
    await expect(groups(good.page), `${scene}: a passing pair is not outlined`).toHaveCount(0)
  }
  await good.ctx.close()
})

// The Alert toast sits in a sticky lane at the foot of the visible stage; in the first view it must not
// lie over any text of the page.
for (const [width, height] of [[1440, 900], [390, 844]]) {
  test(`P8 the Alert toast covers no text in the first view at ${width}`, async ({ browser }) => {
    const { ctx, page } = await open(browser, { width, height, query: FAIL })
    await openDialog(page)
    if (width < 768) {
      await dialog(page).locator('.ps-pick').click()
      await page.getByRole('dialog', { name: 'Previews' }).getByRole('tab', { name: /^Alert/ }).click()
    } else {
      await pickScene(page, 'Alert')
    }
    await expect(dialog(page).getByRole('tabpanel', { name: 'Alert' })).toBeVisible()
    await expect(dialog(page).locator('.al-toast')).toBeVisible()
    const r = await page.evaluate(() => {
      const stage = document.querySelector('.ctd .tp-stage').getBoundingClientRect()
      const toast = document.querySelector('.ctd .al-toast').getBoundingClientRect()
      const hit = []
      let seen = 0
      for (const el of document.querySelectorAll('.ctd-pg--alert *')) {
        if (el.closest('.al-toast') || el.closest('svg') || el.closest('.al-lane')) continue
        const own = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())
        if (!own) continue
        const b = el.getBoundingClientRect()
        if (!b.width || !b.height || b.bottom <= stage.top || b.top >= stage.bottom) continue // not in the first view
        seen++
        const x = Math.min(b.right, toast.right) - Math.max(b.left, toast.left)
        const y = Math.min(b.bottom, toast.bottom) - Math.max(b.top, toast.top)
        if (x > 1 && y > 1) hit.push(`${el.tagName.toLowerCase()} "${el.textContent.trim().slice(0, 30)}"`)
      }
      return { hit, seen, toastInView: toast.top >= stage.top && toast.bottom <= stage.bottom + 1 }
    })
    expect(r.seen, 'the first view holds text to be covered').toBeGreaterThan(3)
    expect(r.toastInView, 'the toast is held inside the visible stage').toBe(true)
    expect(r.hit, 'text under the toast').toEqual([])
    await ctx.close()
  })
}

test('P9 at 800 the footer button reads Preview and is still named Preview on real screens', async ({ browser }) => {
  const { ctx, page } = await open(browser, { width: 800, height: 900 })
  const btn = page.locator('.cc-preview-btn:visible')
  await expect(btn).toHaveCount(1)
  await expect(btn).toHaveAccessibleName('Preview on real screens')
  expect((await btn.innerText()).trim()).toBe('Preview')
  await ctx.close()
})

test('P3 Show parts adds no text to the page', async ({ browser }) => {
  const { ctx, page } = await open(browser, { width: 1440, height: 900, query: FAIL })
  await openDialog(page)
  for (const scene of REAL_SCENES) {
    await pickScene(page, scene)
    await expect(dialog(page).getByRole('tabpanel', { name: scene })).toBeVisible()
    const off = await stageText(page)
    await showParts(page).click()
    await expect(groups(page).first()).toBeAttached()
    expect(await stageText(page), `${scene}: the words on the page with Show parts on`).toBe(off)
    await showParts(page).click()
    await expect(groups(page)).toHaveCount(0)
  }
  await ctx.close()
})

test('P3 on a phone Show parts is in the dialog header More menu and outlines the failing groups', async ({ browser }) => {
  const { ctx, page } = await open(browser, { width: 390, height: 844, query: FAIL })
  await openDialog(page)
  await expect(groups(page)).toHaveCount(0)
  await dialog(page).getByRole('button', { name: 'More', exact: true }).click()
  const more = page.getByRole('dialog', { name: 'More' })
  const toggle = more.getByRole('button', { name: 'Show parts' })
  await expect(toggle).toHaveAttribute('aria-pressed', 'false')
  await toggle.click()
  await expect(more, 'turning Show parts on closes the sheet so the page is in view').toBeHidden()
  await expect(dialog(page), 'the dialog stays open').toBeVisible()
  await expect(groups(page).first()).toBeAttached()
  await ctx.close()
})

test('P4 the legend starts with the pair ratio, then a verdict per job', async ({ browser }) => {
  const { ctx, page } = await open(browser, { width: 1440, height: 900, query: FAIL })
  await openDialog(page)
  const chips = dialog(page).locator('.ps-lg')
  await expect(chips.first()).toHaveText(/^\s*Pair\s+4\.4:1/)
  await expect(chips.filter({ hasText: /Body text.*4\.5:1.*Fails/ })).toHaveCount(1)
  await ctx.close()
  const b = await open(browser, { width: 1440, height: 900, query: PASS })
  await openDialog(b.page)
  await expect(b.page.locator('.ps-lg').filter({ hasText: /Body text.*Passes/ })).toHaveCount(1)
  await b.ctx.close()
})

test('P5 pinning a chip draws rings and no tag', async ({ browser }) => {
  const { ctx, page } = await open(browser, { width: 1440, height: 900, query: FAIL })
  await openDialog(page)
  await expect(dialog(page).locator('.ps-ring')).toHaveCount(0)
  await dialog(page).locator('.ps-lg').filter({ hasText: /Body text/ }).click()
  await expect(dialog(page).locator('.ps-ring').first()).toBeVisible()
  await expect(dialog(page).locator('.ps-rtag:visible')).toHaveCount(0)
  await ctx.close()
})

for (const [width, height, how] of [[1440, 900, 'Escape'], [1440, 900, 'Close'], [390, 844, 'Escape']]) {
  test(`P6 ${how} shuts the dialog at ${width} and focus returns to Preview`, async ({ browser }) => {
    const { ctx, page } = await open(browser, { width, height })
    await openDialog(page)
    if (how === 'Escape') await page.keyboard.press('Escape')
    else await dialog(page).getByRole('button', { name: 'Close' }).first().click()
    await expect(dialog(page)).toBeHidden()
    await expect(page.locator('.cc-preview-btn:visible')).toBeFocused()
    await ctx.close()
  })
}

const SIZES = [[390, 844], [768, 1024], [1024, 768], [1366, 768], [1440, 900]]
for (const theme of ['light', 'dark']) {
  for (const [width, height] of SIZES) {
    test(`P7 ${width}x${height} ${theme}: only the stage scrolls, never the dialog or the page`, async ({ browser }) => {
      const { ctx, page } = await open(browser, { width, height, theme })
      const pageScrolls = () => page.evaluate(() => {
        const d = document.documentElement
        return { doc: d.scrollHeight - innerHeight, body: document.body.scrollHeight - innerHeight, x: d.scrollWidth - innerWidth }
      })
      const before = await pageScrolls()
      expect(before.doc, 'the page scrolls with the dialog shut').toBeLessThanOrEqual(1)
      expect(before.x).toBeLessThanOrEqual(1)
      await openDialog(page)
      for (const scene of SCENES) {
        if (width < 768) {
          await dialog(page).locator('.ps-pick').click()
          await page.getByRole('dialog', { name: 'Previews' }).getByRole('tab', { name: new RegExp(`^${scene}`) }).click()
          await expect(page.getByRole('dialog', { name: 'Previews' })).toBeHidden()
        } else {
          await dialog(page).getByRole('tab', { name: new RegExp(`^${scene}`) }).click()
        }
        await expect(dialog(page).getByRole('tabpanel', { name: scene })).toBeVisible()
        const bad = await page.evaluate(() => {
          const root = document.querySelector('.ctd')
          const out = []
          for (const el of [root, ...root.querySelectorAll('*')]) {
            if (el.closest('.tp-stage')) continue
            const cs = getComputedStyle(el)
            if (/(auto|scroll)/.test(cs.overflowY) && el.scrollHeight > el.clientHeight + 1) out.push(`${el.className} y ${el.scrollHeight}>${el.clientHeight}`)
            if (/(auto|scroll)/.test(cs.overflowX) && el.scrollWidth > el.clientWidth + 1) out.push(`${el.className} x ${el.scrollWidth}>${el.clientWidth}`)
          }
          const r = root.getBoundingClientRect()
          if (r.width > innerWidth + 1 || r.height > innerHeight + 1) out.push('dialog larger than the viewport')
          return out
        })
        expect(bad, `${scene}: parts of the dialog outside the stage scroll`).toEqual([])
      }
      await page.keyboard.press('Escape')
      await expect(dialog(page)).toBeHidden()
      const after = await pageScrolls()
      expect(after.doc, 'the page scrolls once the dialog is shut').toBeLessThanOrEqual(1)
      expect(after.x).toBeLessThanOrEqual(1)
      await ctx.close()
    })
  }
}

// BREAK: give the toast back its 200px width on a phone and it covers the card's button.
for (const [width, height] of [[320, 568], [360, 640], [390, 600], [390, 664]]) {
  test(`at ${width}x${height} the Alert scene's toast leaves the card's button clear`, async ({ browser }) => {
    const { ctx, page } = await open(browser, { width, height, query: PASS })
    await openDialog(page)
    await dialog(page).locator('.ps-dock button').first().click()
    await dialog(page).locator('.ps-sheet button').filter({ hasText: 'Alert' }).first().click()
    await expect(dialog(page).locator('.al-toast')).toBeVisible()
    await page.waitForTimeout(400)
    const toast = await dialog(page).locator('.al-toast').boundingBox()
    const button = await dialog(page).locator('.al-act').boundingBox()
    expect(button.y + button.height).toBeLessThanOrEqual(toast.y)
    // Scrolled to the end, it leaves the total clear too.
    await dialog(page).locator('.tp-stage').first().evaluate((el) => { el.scrollTop = el.scrollHeight })
    await page.waitForTimeout(200)
    const end = await dialog(page).locator('.al-toast').boundingBox()
    const total = await dialog(page).locator('.al-sum .is-tot').boundingBox()
    expect(total.y + total.height).toBeLessThanOrEqual(end.y)
    await ctx.close()
  })
}
