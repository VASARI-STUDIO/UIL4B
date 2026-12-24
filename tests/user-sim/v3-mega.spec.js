// V3 mega menus (Create, Discover, Learn): the "Index and stage" menu. Written as people use
// them: hover, click, pick, back out, keyboard, phone sheet. Test seam: the open panel
// (#pnav-mega, .mx-panel) under the header triggers (.pnav-dest-arrow) at /create/palette, with its
// pictures (.mx-tool) or rows (.mx-row) and foot (.mx-side); on the phone the sheet
// (.pnav-sheet.mx-sheet) opened by the You tab (.pnav-tab), as the account sheet.
//
// Run: LANE=shell PLAYWRIGHT_PORT=4310 npx playwright test -c pw-lane.config.js tests/user-sim/v3-mega.spec.js
//
// MUTATIONS (each should fail the named test, then be put back):
//   - In PillNav.jsx make a click on a hover-opened trigger close it (toggle ignores `openedBy`):
//     "hover then click pins the menu" fails.
//   - In menu-stage.css give one menu its own width, or change the `.mx-panel-in` body row
//     `minmax(536px,auto)` for one section: "all three menus are one size" fails.
//   - Remove `aria-current` from the row for the page (MegaMenu in nav/MenuIndex.jsx), or drop the
//     `.mx-row[aria-current=page] .mx-nm` underline: "the row for this page is marked" fails.
//   - Delete the `row.mins ? ... :` branch in nav/MenuStage.jsx: "pointing at a guide shows its read time" fails.
//   - Stop LearnRecommended skipping the current guide (learnRecommendation.js): "Learn never recommends
//     the guide you are on" fails.
//   - Make Escape a no-op in the menu keydown handler: "keyboard: Escape closes and returns to the trigger" fails.
//   - Change a foot string in menuModel.js: "foot strings" fails.
import { test, expect } from './base.js'
import { go, signIn, watch } from './helpers.js'

const FREE = { plan: 'free', projects: 1 }
const WIDE = { width: 1440, height: 900 }
const PHONE = { width: 390, height: 844 }

// A server-rendered control does nothing until React has attached to it, and on a slow machine a click
// that lands first is lost. A React-bound prop on the element is the signal that it is live.
const hydrated = (page, selector) => page.waitForFunction((sel) => {
  const el = document.querySelector(sel)
  return !!el && Object.keys(el).some((key) => key.startsWith('__reactProps$'))
}, selector)

// `recent` seeds the recently used tools, which the Learn stage's suggestion follows.
async function open(browser, size, { theme = 'dark', url = '/create/palette', touch = false, who = FREE, recent = null } = {}) {
  const ctx = await browser.newContext({ viewport: size, hasTouch: touch, isMobile: touch })
  const page = await ctx.newPage()
  watch(page, `mega ${size.width} ${theme}`)
  await page.addInitScript(([t, list]) => {
    try {
      localStorage.setItem('vs-t', t)
      if (list) localStorage.setItem('vs-recent-tools', JSON.stringify(list))
    } catch { /* blocked */ }
  }, [theme, recent])
  if (who) await signIn(page, who)
  await go(page, url)
  await expect(page.locator('html')).toHaveAttribute('data-theme', theme)
  await hydrated(page, touch ? '.pnav-mobile' : '.pnav-dest-arrow')
  return { ctx, page }
}
// Each destination is a link plus its own arrow button; the arrow ("<Label> menu") opens the menu.
// The first destination is shown as "Tools" (it was "Create"); tests keep saying Create for the menu.
const trig = (page, name) => page.locator(`.pnav-dest-arrow[aria-label="${name === 'Create' ? 'Tools' : name} menu"]`)
const panel = (page) => page.locator('#pnav-mega')
const rows = (page) => page.locator('#pnav-mega .mx-row, #pnav-mega .mx-tool')
const box = (loc) => loc.evaluate((el) => { const r = el.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height, right: r.right, bottom: r.bottom } })

test.describe('desktop menus at 1440', () => {
  test('Create by click: its families, the stage follows a row, a pick routes, reopen, close', async ({ browser }) => {
    const { ctx, page } = await open(browser, WIDE)
    await trig(page, 'Create').click()
    await expect(panel(page)).toBeVisible()
    for (const family of ['Colour', 'Typography', 'Icons', 'Media']) await expect(panel(page).locator('.mx-fam h3', { hasText: family })).toBeVisible()
    await expect(panel(page).locator('.mx-promo-cta')).toHaveText('Build a brand kit')
    await expect(panel(page).locator('.mx-side')).toContainText('All tools')
    await rows(page).filter({ hasText: 'Font Pair' }).click()
    await expect(page).toHaveURL(/\/create\/font-pair/)
    // The router commits the new location after the URL changes; a menu opened before
    // that is closed by the commit, so wait for the new page to be drawn.
    await expect(page.locator('h1').first()).toHaveText('Font Pair')
    await expect(panel(page)).toBeHidden()
    await trig(page, 'Create').click()
    await expect(panel(page)).toBeVisible()
    await trig(page, 'Create').click()
    await expect(panel(page)).toBeHidden()
    await ctx.close()
  })

  test('Discover and Learn by click: one link at the foot of each, and it goes to the whole list', async ({ browser }) => {
    const { ctx, page } = await open(browser, WIDE)
    for (const [name, label, url] of [['Discover', 'All libraries', /\/discover$/], ['Learn', 'All guides', /\/learn$/]]) {
      await trig(page, name).click()
      // One way there, not two: no second link in the panel opens the same page.
      await expect(panel(page).locator(`a[href="${name === 'Discover' ? '/discover' : '/learn'}"]`)).toHaveCount(1)
      await panel(page).getByRole('link', { name: label }).click()
      await expect(page).toHaveURL(url)
    }
    await ctx.close()
  })

  test('no panel carries a sales card, a count or a filler line', async ({ browser }) => {
    const { ctx, page } = await open(browser, WIDE)
    for (const [name, foot] of [['Create', ['Build a brand kit', 'All tools']], ['Discover', ['All libraries']], ['Learn', ['All guides']]]) {
      await trig(page, name).click()
      await expect(panel(page).locator('.mx-side [data-pnav-menuitem]')).toHaveText(foot)
      await expect(panel(page).locator('p, aside')).toHaveCount(0)
      await page.keyboard.press('Escape')
    }
    await ctx.close()
  })

  test('the panel sits below the bar and stays inside the viewport', async ({ browser }) => {
    const { ctx, page } = await open(browser, WIDE)
    for (const name of ['Create', 'Discover', 'Learn']) {
      await trig(page, name).click()
      await expect(panel(page)).toBeVisible()
      await page.waitForTimeout(300)
      const p = await box(panel(page))
      const t = await box(trig(page, name))
      expect(p.x, `${name} left edge`).toBeGreaterThanOrEqual(15.5)
      expect(p.right, `${name} right edge`).toBeLessThanOrEqual(1440 - 15.5)
      expect(p.y, `${name} top clears the bar`).toBeGreaterThanOrEqual(56)
      expect(p.y, `${name} top clears its trigger`).toBeGreaterThanOrEqual(t.bottom)
      await page.keyboard.press('Escape')
    }
    await ctx.close()
  })

  test('all three menus share one frame width on desktop', async ({ browser }) => {
    for (const w of [1440, 1280, 1024]) {
      const { ctx, page } = await open(browser, { width: w, height: 900 })
      const sizes = {}
      const names = ['Create', 'Discover', 'Learn']
      for (const name of names) {
        await trig(page, name).click()
        await expect(panel(page)).toBeVisible()
        await page.waitForTimeout(300)
        const p = await box(panel(page))
        sizes[name] = { w: Math.round(p.w), h: Math.round(p.h) }
        await page.keyboard.press('Escape')
      }
      expect(sizes.Discover.w, `Discover width matches Tools at ${w}`).toBe(sizes.Create.w)
      expect(sizes.Learn.w, `Learn width matches Tools at ${w}`).toBe(sizes.Create.w)
      // Tools is min(1680px, viewport - 64px) wide from 1100 up (48px below).
      expect(sizes.Create.w, `menu width at ${w}`).toBe(Math.min(1680, w - (w >= 1100 ? 64 : 48)))
      await ctx.close()
    }
  })

  test('pointing at different Create rows never changes the panel height', async ({ browser }) => {
    const { ctx, page } = await open(browser, WIDE)
    await trig(page, 'Create').click()
    await expect(panel(page)).toBeVisible()
    await page.waitForTimeout(300)
    const before = (await box(panel(page))).h
    for (const name of ['Palette', 'Contrast', 'Font Pair', 'Type Scale', 'Converter']) {
      await rows(page).filter({ hasText: name }).first().hover()
      expect(Math.abs((await box(panel(page))).h - before), `panel height after pointing at ${name}`).toBeLessThanOrEqual(1)
    }
    await ctx.close()
  })

  test('hover from closed opens a menu, and hovering a neighbour swaps it', async ({ browser }) => {
    const { ctx, page } = await open(browser, WIDE)
    await trig(page, 'Create').hover()
    await expect(trig(page, 'Create')).toHaveAttribute('aria-expanded', 'true')
    await trig(page, 'Discover').hover()
    await expect(trig(page, 'Discover')).toHaveAttribute('aria-expanded', 'true')
    await expect(trig(page, 'Create')).toHaveAttribute('aria-expanded', 'false')
    await ctx.close()
  })

  test('hover then click pins the menu: it stays open after the pointer leaves', async ({ browser }) => {
    const { ctx, page } = await open(browser, WIDE)
    await trig(page, 'Create').hover()
    await expect(panel(page)).toBeVisible()
    await expect(trig(page, 'Create')).not.toHaveAttribute('data-pinned', /.*/)
    await trig(page, 'Create').click()
    await expect(trig(page, 'Create'), 'a click marks the trigger as pinned').toHaveAttribute('data-pinned', /.*/)
    await page.mouse.move(700, 800)
    await page.waitForTimeout(500)
    await expect(panel(page)).toBeVisible()
    await ctx.close()
  })

  test('a menu opened by click survives the pointer leaving, and the next click on its trigger closes it', async ({ browser }) => {
    const { ctx, page } = await open(browser, WIDE)
    await trig(page, 'Create').click()
    await expect(panel(page)).toBeVisible()
    // BREAK: in `hoverLeave` (PillNav.jsx) drop the `openedBy.current !== 'click'` guard, so the 160ms close timer runs.
    // Leave the bar, and the panel, entirely; wait out the 160ms hover-leave close timer twice over.
    await page.mouse.move(700, 800)
    await page.waitForTimeout(400)
    await expect(panel(page), 'a click-opened panel stays open after the pointer leaves').toBeVisible()
    await expect(trig(page, 'Create')).toHaveAttribute('aria-expanded', 'true')

    // Coming back over the trigger leaves it click-opened: one click closes it, and it stays closed.
    await trig(page, 'Create').hover()
    await page.waitForTimeout(300)
    await expect(panel(page)).toBeVisible()
    await trig(page, 'Create').click()
    await expect(panel(page), 'one click on the trigger closes a click-opened panel').toBeHidden()
    await page.mouse.move(700, 800)
    await page.waitForTimeout(400)
    await expect(panel(page)).toBeHidden()
    await ctx.close()
  })

  test('a menu opened by hover still closes when the pointer leaves', async ({ browser }) => {
    const { ctx, page } = await open(browser, WIDE)
    await trig(page, 'Create').hover()
    await expect(panel(page)).toBeVisible()
    await page.mouse.move(700, 800)
    await expect(panel(page), 'a hover-opened panel closes on leave').toBeHidden()
    await ctx.close()
  })

  test('Back closes a click-opened menu, and so does Forward', async ({ browser }) => {
    const { ctx, page } = await open(browser, WIDE)
    // One in-app navigation, so there is a page to go back to.
    await trig(page, 'Create').click()
    await rows(page).filter({ hasText: 'Font Pair' }).click()
    await expect(page).toHaveURL(/\/create\/font-pair/)
    await expect(page.locator('h1').first()).toHaveText('Font Pair')
    await expect(panel(page)).toBeHidden()

    await trig(page, 'Discover').click()
    await expect(panel(page)).toBeVisible()
    // BREAK: remove the `panelKey` reset block that calls setOpen(null) on a new location.key (PillNav.jsx).
    await page.goBack()
    await expect(page).toHaveURL(/\/create\/palette/)
    await expect(panel(page), 'Back closes the open panel').toBeHidden()
    await expect(trig(page, 'Discover')).toHaveAttribute('aria-expanded', 'false')

    await trig(page, 'Learn').click()
    await expect(panel(page)).toBeVisible()
    await page.goForward()
    await expect(page).toHaveURL(/\/create\/font-pair/)
    await expect(panel(page), 'Forward closes the open panel').toBeHidden()
    await ctx.close()
  })

  test('keyboard Create: arrows step the shelf with a visible ring, Home and End jump, wrap', async ({ browser }) => {
    const { ctx, page } = await open(browser, WIDE)
    await trig(page, 'Create').focus()
    await page.keyboard.press('Enter')
    await expect(panel(page)).toBeVisible()
    // The first ArrowDown from the trigger moves focus into the panel two animation
    // frames later (the panel has to be laid out first), so wait for focus to land
    // in a row instead of reading it straight after the key.
    const focused = () => page.evaluate(() => {
      const el = document.activeElement
      return el?.closest('#pnav-mega') ? (el.textContent || '').trim() : null
    })
    await page.keyboard.press('ArrowDown')
    await expect.poll(focused, { message: 'ArrowDown from the trigger focuses the first row' }).not.toBeNull()
    const first = await focused()
    expect(first).toContain('Palette')
    const ring = await page.evaluate(() => { const cs = getComputedStyle(document.activeElement.querySelector('.mx-pic')); return cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) >= 2 })
    expect(ring, 'the focused row has a 2px+ ring').toBe(true)
    // BREAK: delete the `End` branch in onMenuKeyDown (PillNav.jsx): End stays on the first row and this fails.
    await page.keyboard.press('End')
    await expect.poll(focused).not.toBe(first)
    const last = await focused()
    expect(last, 'End lands on the last control, the view-all link').toContain('All tools')
    await page.keyboard.press('Home')
    await expect.poll(focused).toBe(first)
    // Wrapping: ArrowLeft from the first tool lands on the last control, ArrowRight from the last on the first.
    await page.keyboard.press('ArrowLeft')
    await expect.poll(focused).toBe(last)
    await page.keyboard.press('ArrowRight')
    await expect.poll(focused).toBe(first)
    // Up from the first row returns to the Tools button.
    await page.keyboard.press('ArrowUp')
    await expect(trig(page, 'Create')).toBeFocused()
    await ctx.close()
  })

  test('keyboard: Escape closes and returns to the trigger; Left and Right move between menus', async ({ browser }) => {
    const { ctx, page } = await open(browser, WIDE)
    await trig(page, 'Create').focus()
    await page.keyboard.press('Space')
    await expect(panel(page)).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(panel(page)).toBeHidden()
    await expect(trig(page, 'Create')).toBeFocused()
    await page.keyboard.press('ArrowRight')
    await expect(trig(page, 'Discover')).toBeFocused()
    await page.keyboard.press('ArrowRight')
    await expect(trig(page, 'Learn')).toBeFocused()
    await page.keyboard.press('ArrowLeft')
    await expect(trig(page, 'Discover')).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(panel(page)).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(panel(page)).toBeHidden()
    await expect(trig(page, 'Discover')).toBeFocused()
    await ctx.close()
  })

  test('back out: Escape, an outside click and the trigger close it and leave the page as it was', async ({ browser }) => {
    const { ctx, page } = await open(browser, WIDE)
    const url = page.url()
    for (const how of ['escape', 'outside', 'trigger']) {
      await trig(page, 'Create').click()
      await expect(panel(page)).toBeVisible()
      if (how === 'escape') await page.keyboard.press('Escape')
      else if (how === 'outside') await page.mouse.click(80, 800)
      else await trig(page, 'Create').click()
      await expect(panel(page)).toBeHidden()
    }
    expect(page.url()).toBe(url)
    await ctx.close()
  })

  for (const theme of ['light', 'dark']) {
    test(`the row for this page is marked in ${theme}: one aria-current, a heavier name and deeper tile, nothing else drawn as selected`, async ({ browser }) => {
      const { ctx, page } = await open(browser, WIDE, { theme })
      await trig(page, 'Create').click()
      await expect(panel(page)).toBeVisible()
      await page.waitForTimeout(300)
      const cur = panel(page).locator('.mx-tool[aria-current="page"]')
      await expect(cur).toHaveCount(1)
      await expect(cur).toContainText('Palette')
      // Marked by a heavier name on a deeper tile. The ring belongs to the pointer, never to the page you are on.
      await page.mouse.move(5, 890)
      const tile = (el) => getComputedStyle(el.querySelector('.mx-pic')).backgroundColor
      const mark = await cur.evaluate((el) => {
        const cs = getComputedStyle(el); const name = getComputedStyle(el.querySelector('.mx-nm'))
        return { bg: cs.backgroundColor, shadow: cs.boxShadow, borderLeft: parseFloat(cs.borderLeftWidth), line: name.textDecorationLine, weight: name.fontWeight, ring: Number(getComputedStyle(el.querySelector('.mx-pic'), '::before').opacity) }
      })
      expect(mark.weight).toBe('600')
      expect(mark.ring).toBeLessThan(0.1)
      expect(await cur.evaluate(tile)).not.toBe(await panel(page).locator('.mx-tool:not([aria-current])').first().evaluate(tile))
      expect(mark.line).toBe('none')
      expect(mark.borderLeft).toBe(0)
      expect(mark.shadow).toBe('none')
      expect(mark.bg).toBe('rgba(0, 0, 0, 0)')
      // Nothing else is drawn as selected.
      const others = await panel(page).locator('.mx-tool:not([aria-current="page"])').evaluateAll((els) => ({ count: els.length, marked: els.filter((e) => getComputedStyle(e.querySelector('.mx-nm')).fontWeight === '600' || Number(getComputedStyle(e.querySelector('.mx-pic'), '::before').opacity) > 0.5).length }))
      expect(others.count).toBeGreaterThan(8)
      expect(others.marked).toBe(0)
      await ctx.close()
    })
  }

  test('width 1100: all three panels fit', async ({ browser }) => {
    const { ctx, page } = await open(browser, { width: 1100, height: 900 })
    for (const name of ['Create', 'Discover', 'Learn']) {
      await trig(page, name).click()
      await expect(panel(page)).toBeVisible()
      await page.waitForTimeout(250)
      const p = await box(panel(page))
      expect(p.x).toBeGreaterThanOrEqual(15.5)
      expect(p.right).toBeLessThanOrEqual(1100 - 15.5)
      await page.keyboard.press('Escape')
    }
    await ctx.close()
  })

  test('reduced motion: the panel fades and does not scale or slide', async ({ browser }) => {
    const ctx = await browser.newContext({ viewport: WIDE, reducedMotion: 'reduce' })
    const page = await ctx.newPage()
    await signIn(page, FREE)
    await go(page, '/create/palette')
    await hydrated(page, '.pnav-dest-arrow')
    await trig(page, 'Create').click()
    await expect(panel(page)).toBeVisible()
    const name = await panel(page).evaluate((el) => getComputedStyle(el).animationName)
    expect(name).toBe('mx-stage-in')
    // That animation is opacity alone: nothing in it moves or scales the panel.
    const moves = await page.evaluate((keyframes) => {
      for (const sheet of document.styleSheets) {
        let list
        try { list = sheet.cssRules } catch { continue }
        for (const rule of list) if (rule.type === CSSRule.KEYFRAMES_RULE && rule.name === keyframes) return /translate|transform|scale/.test(rule.cssText)
      }
      return null
    }, name)
    expect(moves, 'the reduced-motion keyframes were found, and have no movement in them').toBe(false)
    await ctx.close()
  })

  test('Discover and Learn rows do not move on hover', async ({ browser }) => {
    const { ctx, page } = await open(browser, WIDE)
    for (const name of ['Discover', 'Learn']) {
      await trig(page, name).click()
      await expect(panel(page)).toBeVisible()
      await page.waitForTimeout(300)
      const row = rows(page).first()
      const before = await box(row)
      await row.hover()
      await page.waitForTimeout(300)
      expect(await box(row)).toEqual(before)
      await page.keyboard.press('Escape')
    }
    await ctx.close()
  })
})
// The phone segment sheet (Tools / Discover / Learn segments) has no opener at any width now: phones use the
// Tools and Discover tabs and the You sheet, and from 768 the bar and More carry the destinations. Its tests
// were removed with it; the You sheet is checked below and in 167-dashboard-brands-and-you-sheet.

test('at 390 the You tab opens the account sheet, with no Tools, Discover or Learn segments', async ({ browser }) => {
  const { ctx, page } = await open(browser, PHONE, { touch: true, url: '/projects' })
  await page.locator('.pnav-tab', { hasText: 'You' }).tap()
  const sheet = page.locator('.pnav-sheet')
  await expect(sheet).toBeVisible()
  await expect(sheet.getByRole('group', { name: 'Learn and help' })).toBeVisible()
  await expect(sheet.locator('.pnav-acc-trigger:visible'), 'the segments belong to the header Menu sheet, not the You sheet').toHaveCount(0)
  await ctx.close()
})
