// /create/contrast, the Preview dialog: the button opens it, the five scenes switch, "Show parts" marks the
// parts a pair fails, the legend names the pair, pinning draws rings, Escape gives focus back, and the
// dialog never scrolls as a whole (only the stage may) at five viewports in both themes.
//
//   P1  Preview opens the dialog: from the toolbar from 390 wide, from More below that
//   P2  the five scenes are tabs and the arrow keys move between them
//   P3  Show parts is off at rest; a failing pair outlines one group per real scene, a passing pair none, and no label text appears
//   P4  the legend's first chip names the pair's ratio
//   P5  pinning a chip draws rings and shows no tag
//   P6  Escape and Close shut it and focus goes back to what opened it (Preview, or More on a narrow phone)
//   P8  the Alert toast covers no text in the first view
//   P9  the toolbar button reads Preview at 800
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
  await expect(page.locator('.cc-stage')).toBeVisible()
  return { ctx, page }
}
const dialog = (page) => page.getByRole('dialog', { name: 'Contrast preview' })
const previewButton = (page) => page.getByRole('group', { name: 'Contrast Checker actions' }).getByRole('button', { name: 'Preview', exact: true })
const moreButton = (page) => page.getByRole('group', { name: 'Contrast Checker actions' }).getByRole('button', { name: 'More', exact: true })
const previewItem = (page) => page.getByRole('menuitem', { name: 'Preview', exact: true })
// Under 390 wide Preview is in the More menu; from 390 it is on the toolbar.
const inMore = (page) => page.viewportSize().width < 390
async function openDialog(page) {
  if (inMore(page)) {
    await moreButton(page).click()
    await previewItem(page).click()
  } else await previewButton(page).click()
  await expect(dialog(page)).toBeVisible()
  await expect(dialog(page).locator('.tp-stage').first()).toBeVisible()
}
const showParts = (page) => dialog(page).getByRole('button', { name: 'Show parts' })

for (const [width, height] of [[390, 844], [430, 746], [768, 1024], [1440, 900]]) {
  test(`P1 the Preview button opens the dialog at ${width}`, async ({ browser }) => {
    const { ctx, page } = await open(browser, { width, height })
    const btn = previewButton(page)
    const box = await btn.boundingBox()
    expect(box.x >= 0 && box.x + box.width <= width && box.width >= 24 && box.height >= 24, `the button sits on screen at a tappable size at ${width}`).toBe(true)
    await expect(btn).toHaveAttribute('aria-expanded', 'false')
    if (width < 768) {
      // On the toolbar, so not repeated in More.
      await moreButton(page).click()
      await expect(page.getByRole('menuitem').first()).toBeVisible()
      await expect(previewItem(page)).toHaveCount(0)
      await page.keyboard.press('Escape')
    }
    await openDialog(page)
    await expect(page.locator('.cc .tf-bar button[aria-haspopup="dialog"]', { hasText: 'Preview' })).toHaveAttribute('aria-expanded', 'true')
    await ctx.close()
  })
}

for (const width of [320, 360, 389]) {
  test(`P1 at ${width} Preview is the first More item, opens the dialog with focus inside, and focus returns to More on close`, async ({ browser }) => {
    const { ctx, page } = await open(browser, { width, height: 640 })
    await expect(previewButton(page)).toHaveCount(0)
    await moreButton(page).click()
    await expect(page.getByRole('menuitem').first()).toHaveAccessibleName('Preview')
    await previewItem(page).click()
    await expect(dialog(page).locator('.tp-stage').first()).toBeVisible()
    await expect.poll(() => dialog(page).evaluate((d) => d.contains(document.activeElement)), 'focus is inside the dialog').toBe(true)
    await page.keyboard.press('Escape')
    await expect(dialog(page)).toHaveCount(0)
    await expect(moreButton(page), 'focus goes back to More').toBeFocused()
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

test('P9 at 800 the toolbar button reads Preview', async ({ browser }) => {
  const { ctx, page } = await open(browser, { width: 800, height: 900 })
  await expect(previewButton(page)).toHaveText('Preview')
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

test('P4 the result and the legend carry the ratio once, then a verdict per job', async ({ browser }) => {
  const at = async (width, query) => {
    const opened = await open(browser, { width, height: 900, query })
    await openDialog(opened.page)
    return { ...opened, chips: dialog(opened.page).locator('.ps-lg'), flag: dialog(opened.page).locator('.ps-flag') }
  }
  // The result carries the ratio, so the legend has no ratio row.
  const wide = await at(1440, FAIL)
  await expect(wide.flag).toHaveText(/fails at [\d.]+:1, needs 4\.5:1|Every part fails at [\d.]+:1/)
  await expect(wide.chips.filter({ hasText: /^\s*Pair/ })).toHaveCount(0)
  await expect(wide.chips.filter({ hasText: /Normal text.*4\.5:1.*Fail$/ })).toHaveCount(1)
  await wide.ctx.close()
  // Below 1280 one button lists the parts.
  const mid = await at(1024, FAIL)
  await expect(mid.flag).toContainText(/at [\d.]+:1/)
  await dialog(mid.page).getByRole('button', { name: /^\d+ parts checked$/ }).click()
  const list = mid.page.getByRole('dialog', { name: 'Parts in this scene' })
  await expect(list).toContainText(/Normal text.*4\.5:1.*Fail/)
  await expect(list).not.toContainText(/\bPair\b/)
  await mid.ctx.close()
  // 2.54:1 misses every limit.
  const none = await at(1440, '?fg=9CA3AF&bg=FFFFFF')
  await expect(none.flag).toHaveText('Every part fails at 2.5:1')
  await none.ctx.close()
  const pass = await at(1440, PASS)
  await expect(pass.chips.filter({ hasText: /Normal text.*Pass$/ })).toHaveCount(1)
  await pass.ctx.close()
})

test('P5 pinning a chip draws rings and no tag', async ({ browser }) => {
  const { ctx, page } = await open(browser, { width: 1440, height: 900, query: FAIL })
  await openDialog(page)
  await expect(dialog(page).locator('.ps-ring')).toHaveCount(0)
  await dialog(page).locator('.ps-lg').filter({ hasText: /Normal text/ }).click()
  await expect(dialog(page).locator('.ps-ring').first()).toBeVisible()
  await expect(dialog(page).locator('.ps-rtag:visible')).toHaveCount(0)
  await ctx.close()
})

for (const [width, height, how] of [[1440, 900, 'Escape'], [1440, 900, 'Close'], [390, 844, 'Escape']]) {
  test(`P6 ${how} shuts the dialog at ${width} and focus returns to what opened it`, async ({ browser }) => {
    const { ctx, page } = await open(browser, { width, height })
    await openDialog(page)
    if (how === 'Escape') await page.keyboard.press('Escape')
    else await dialog(page).getByRole('button', { name: 'Close' }).first().click()
    await expect(dialog(page)).toBeHidden()
    await expect(width < 390 ? moreButton(page) : previewButton(page)).toBeFocused()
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

for (const [width, height] of [[320, 640], [390, 844]]) {
  test(`at ${width}x${height} every Preview scene keeps its header bar and "Scroll the preview down"`, async ({ browser }) => {
    const { ctx, page } = await open(browser, { width, height })
    await openDialog(page)
    await dialog(page).locator('.ps-pick').click()
    const sheet = page.getByRole('dialog', { name: 'Previews' })
    const names = await sheet.getByRole('tab').allTextContents()
    expect(names.length, 'the dialog lists its scenes').toBeGreaterThanOrEqual(5)
    for (let i = 0; i < names.length; i++) {
      if (i > 0) await dialog(page).locator('.ps-pick').click()
      await sheet.getByRole('tab').nth(i).click()
      await expect(sheet).toHaveCount(0)
      await expect(dialog(page).locator('.pg-top'), `${names[i]}: header bar`).toBeVisible()
      await expect(dialog(page).getByRole('button', { name: 'Scroll the preview down' }), `${names[i]}: more below`).toBeVisible()
    }
    await ctx.close()
  })
}

test('at 800 the footer gives the result in words and leaves the size note to screen readers', async ({ browser }) => {
  for (const [query, words] of [[FAIL, /^Normal text fails( \(\d+ more\))?$/], [PASS, /^Every part passes, [\d.]+:1$/]]) {
    const { ctx, page } = await open(browser, { width: 800, height: 900, query })
    await openDialog(page)
    const foot = dialog(page).locator('.ps-foot')
    const shown = query === FAIL ? foot.locator('.ctd-flag-short') : foot.locator('.ps-flag-short')
    await expect(shown).toHaveText(words)
    await expect(shown).toBeVisible()
    expect((await shown.boundingBox()).width, 'the words are on screen').toBeGreaterThan(20)
    await expect(foot).not.toContainText('Pass as text')
    const note = foot.locator('.ps-label')
    await expect(note).toContainText('px wide')
    expect((await note.boundingBox()).width, 'the size note takes no room').toBeLessThanOrEqual(1)
    await ctx.close()
  }
})

test('a page narrower than the stage sits in its middle', async ({ browser }) => {
  const { ctx, page } = await open(browser, { width: 1440, height: 900 })
  await openDialog(page)
  await pickScene(page, 'Form')
  const middle = () => dialog(page).locator('.tp-fitted').first().evaluate((n) => { const r = n.getBoundingClientRect(); return [Math.round(r.width), Math.round(r.left + r.width / 2)] })
  const [wide, centre] = await middle() // Desktop fills the stage.
  for (const device of ['Phone', 'Tablet']) {
    await dialog(page).getByText(device, { exact: true }).first().click()
    await expect.poll(async () => { const [width, at] = await middle(); return width < wide - 100 && Math.abs(at - centre) <= 1 }, `${device} is off centre`).toBe(true)
  }
  await ctx.close()
})

test('the opening view fades under "More below", and both go once the preview is scrolled', async ({ browser }) => {
  const { ctx, page } = await open(browser, { width: 800, height: 700 })
  await openDialog(page)
  const stage = dialog(page).locator('.tp-stage').first()
  const more = dialog(page).getByRole('button', { name: 'Scroll the preview down' })
  const band = dialog(page).locator('.tp-more-band')
  await expect(more).toBeVisible()
  // The fade lies over the foot of the page, so no line is left cut under the button.
  await expect(band).toHaveCSS('position', 'absolute')
  await expect(band).toHaveCSS('background-image', /linear-gradient/)
  const [over, under] = [await band.boundingBox(), await stage.boundingBox()]
  expect(over.y, 'the fade starts inside the page').toBeLessThan(under.y + under.height - 40)
  await more.focus()
  await stage.evaluate((s) => s.scrollTo({ top: 60 }))
  await expect(band).toBeHidden()
  await expect(stage, 'the keyboard keeps its place').toBeFocused()
  await stage.evaluate((s) => s.scrollTo({ top: 0 }))
  await expect(more, 'back at the top').toBeVisible()
  await ctx.close()
})
