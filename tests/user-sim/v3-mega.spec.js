// V3 mega menus (Create, Discover, Learn): the "Index and stage" menu. Written as people use
// them: hover, click, pick, back out, keyboard, phone sheet. Test seam: the open panel
// (#pnav-mega, .mx-panel) under the header triggers (.pnav-dest-arrow) at /create/palette, with its
// rows (.mx-row), stage (.mx-stage) and foot (.mx-foot); on the phone the sheet
// (.pnav-sheet.mx-sheet) opened from the tab bar (.pnav-tab), with its rows (.mx-sh-row).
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
//   - Give `.mx-sh-row` a min-height under 52px (menu-stage.css): "targets and touch" fails.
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
// The phone opener: the header's menu button, or the Menu tab on a build with the bottom bar.
const menuBtn = (page) => page.locator('.pnav-mobile:visible, .pnav-tab--menu:visible').first()
const panel = (page) => page.locator('#pnav-mega')
const rows = (page) => page.locator('#pnav-mega .mx-row')
const stage = (page) => page.locator('#pnav-mega .mx-stage')
const box = (loc) => loc.evaluate((el) => { const r = el.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height, right: r.right, bottom: r.bottom } })

test.describe('desktop menus at 1440', () => {
  test('Create by click: its families, the stage follows a row, a pick routes, reopen, close', async ({ browser }) => {
    const { ctx, page } = await open(browser, WIDE)
    await trig(page, 'Create').click()
    await expect(panel(page)).toBeVisible()
    for (const family of ['Colour', 'Type', 'Icons', 'Media']) await expect(panel(page).locator('.mx-fam h3', { hasText: family })).toBeVisible()
    await expect(panel(page).locator('.mx-foot')).toContainText('Build a brand kit, step by step')
    // Pointing at a tool puts it on the stage, with a way into it.
    await rows(page).filter({ hasText: 'Font Pair' }).hover()
    await expect(stage(page).locator('.mx-st-name')).toHaveText('Font Pair')
    await expect(stage(page).getByRole('link', { name: 'Open Font Pair' })).toBeVisible()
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

  test('Discover and Learn by click: their stage and foot strings, picks', async ({ browser }) => {
    const { ctx, page } = await open(browser, WIDE)
    await trig(page, 'Discover').click()
    await expect(panel(page)).toContainText('Palette Library')
    await expect(stage(page).getByRole('link', { name: 'Open Discover' })).toBeVisible()
    await stage(page).getByRole('link', { name: 'Open Discover' }).click()
    await expect(page).toHaveURL(/\/discover$/)
    await trig(page, 'Learn').click()
    await expect(panel(page)).toContainText('Understand the why')
    await expect(panel(page).locator('.mx-foot')).toContainText('See all guides')
    await panel(page).locator('.mx-foot').getByRole('link', { name: 'See all guides' }).click()
    await expect(page).toHaveURL(/\/learn$/)
    await ctx.close()
  })

  test('foot strings: the counts come from the data, the wording from the design', async ({ browser }) => {
    const { ctx, page } = await open(browser, WIDE)
    await trig(page, 'Create').click()
    // Signed in, Create's foot says what a star does here, and links to every tool.
    await expect(panel(page).locator('.mx-foot')).toContainText('Star a tool here and it joins your dashboard pins.')
    await expect(panel(page).locator('.mx-foot')).toContainText('View all tools')
    await page.keyboard.press('Escape')
    await trig(page, 'Discover').click()
    await expect(panel(page).locator('.mx-foot')).toContainText(/libraries, free to browse\./)
    await page.keyboard.press('Escape')
    await trig(page, 'Learn').click()
    await expect(panel(page).locator('.mx-foot')).toContainText(/published guides, more on the way\./)
    await ctx.close()
  })

  test('foot strings signed out: Create says how a star reaches the dashboard after signing in', async ({ browser }) => {
    const { ctx, page } = await open(browser, WIDE, { who: null })
    await trig(page, 'Create').click()
    await expect(panel(page).locator('.mx-foot')).toContainText('Sign in, and the tools you star here join your dashboard.')
    // With no pins to show, the resting stage offers three tools to try first.
    await expect(stage(page)).toContainText('Three to try first')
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
      expect(p.y, `${name} top clears the bar`).toBeGreaterThanOrEqual(64)
      expect(p.y, `${name} top clears its trigger`).toBeGreaterThanOrEqual(t.bottom)
      await page.keyboard.press('Escape')
    }
    await ctx.close()
  })

  test('all three menus are one size on desktop, so switching menus never jumps', async ({ browser }) => {
    for (const w of [1440, 1280, 1024]) {
      const { ctx, page } = await open(browser, { width: w, height: 900 })
      const sizes = {}
      // Under 1100 Learn folds into More, so it has no arrow of its own there.
      const names = w >= 1100 ? ['Create', 'Discover', 'Learn'] : ['Create', 'Discover']
      for (const name of names) {
        await trig(page, name).click()
        await expect(panel(page)).toBeVisible()
        await page.waitForTimeout(300)
        const p = await box(panel(page))
        sizes[name] = { w: Math.round(p.w), h: Math.round(p.h) }
        await page.keyboard.press('Escape')
      }
      for (const name of names.slice(1)) {
        expect(Math.abs(sizes[name].w - sizes.Create.w), `${name} width matches Create at ${w}`).toBeLessThanOrEqual(1)
        expect(Math.abs(sizes[name].h - sizes.Create.h), `${name} height matches Create at ${w}`).toBeLessThanOrEqual(1)
      }
      // The panel is min(1040px, viewport - 32px) wide.
      expect(sizes.Create.w, `menu width at ${w}`).toBe(Math.min(1040, w - 32))
      await ctx.close()
    }
  })

  test('pointing at different Create rows never changes the panel height', async ({ browser }) => {
    const { ctx, page } = await open(browser, WIDE)
    await trig(page, 'Create').click()
    await expect(panel(page)).toBeVisible()
    await page.waitForTimeout(300)
    const before = (await box(panel(page))).h
    for (const name of ['Palette', 'Contrast Checker', 'Font Pair', 'Type Scale', 'File Converter']) {
      await rows(page).filter({ hasText: name }).first().hover()
      await expect(stage(page).locator('.mx-st-name')).toHaveText(name)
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

  test('keyboard Create: arrows walk the rows with a visible ring, Home and End jump, wrap', async ({ browser }) => {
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
    const ring = await page.evaluate(() => { const cs = getComputedStyle(document.activeElement); return cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) >= 2 })
    expect(ring, 'the focused row has a 2px+ ring').toBe(true)
    // A focused row fills the stage at once, with no pointer delay.
    await expect(stage(page).locator('.mx-st-name')).toHaveText('Palette')
    // BREAK: delete the `End` branch in onMenuKeyDown (PillNav.jsx): End stays on the first row and this fails.
    await page.keyboard.press('End')
    await expect.poll(focused).not.toBe(first)
    const last = await focused()
    expect(last, 'End lands on the last control, the foot link').toContain('Build a brand kit, step by step')
    await page.keyboard.press('Home')
    await expect.poll(focused).toBe(first)
    // Wrapping: ArrowUp from the first row lands on the last, ArrowDown from the last on the first.
    await page.keyboard.press('ArrowUp')
    await expect.poll(focused).toBe(last)
    await page.keyboard.press('ArrowDown')
    await expect.poll(focused).toBe(first)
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
    test(`the row for this page is marked in ${theme}: one aria-current, a 2px underline, nothing else drawn as selected`, async ({ browser }) => {
      const { ctx, page } = await open(browser, WIDE, { theme })
      await trig(page, 'Create').click()
      await expect(panel(page)).toBeVisible()
      await page.waitForTimeout(300)
      const cur = panel(page).locator('.mx-row[aria-current="page"]')
      await expect(cur).toHaveCount(1)
      await expect(cur).toContainText('Palette')
      // The row is marked by a 2px underline under its name, never an edge bar or a tinted fill.
      const mark = await cur.evaluate((el) => {
        const cs = getComputedStyle(el); const name = getComputedStyle(el.querySelector('.mx-nm'))
        return { bg: cs.backgroundColor, shadow: cs.boxShadow, borderLeft: parseFloat(cs.borderLeftWidth), line: name.textDecorationLine, thickness: parseFloat(name.textDecorationThickness) }
      })
      expect(mark.line).toContain('underline')
      expect(mark.thickness).toBe(2)
      expect(mark.borderLeft).toBe(0)
      expect(mark.shadow).toBe('none')
      expect(mark.bg).toBe('rgba(0, 0, 0, 0)')
      // Nothing else is drawn as selected.
      const others = await panel(page).locator('.mx-row:not([aria-current="page"])').evaluateAll((els) => els.filter((e) => getComputedStyle(e.querySelector('.mx-nm')).textDecorationLine.includes('underline')).length)
      expect(others).toBe(0)
      await ctx.close()
    })
  }

  test('Learn never recommends the guide you are on', async ({ browser }) => {
    // Palette was used last, and its guide is brand-colour: the one being read. The next tool (Tint) names colour-spaces.
    const { ctx, page } = await open(browser, WIDE, { url: '/learn/brand-colour', recent: ['palette', 'tint'] })
    await trig(page, 'Learn').click()
    await expect(panel(page)).toBeVisible()
    await expect(stage(page).locator('.pnav-reco[data-guide]'), 'the lazy suggestion has loaded').toHaveCount(1)
    const guides = await stage(page).locator('.pnav-reco').evaluateAll((els) => els.map((e) => e.getAttribute('data-guide')))
    expect(guides, 'the suggestion skips the guide being read and falls to the next tool').toEqual(['colour-spaces'])
    await ctx.close()
  })

  test('pointing at a guide shows its read time on the stage; focusing one does too', async ({ browser }) => {
    const { ctx, page } = await open(browser, WIDE)
    await trig(page, 'Learn').click()
    await expect(panel(page)).toBeVisible()
    const guides = page.locator('#pnav-mega .mx-row[data-row-id^="learn-"]')
    expect(await guides.count(), 'eight guides are listed').toBe(8)
    for (let i = 0; i < 8; i++) {
      const row = guides.nth(i)
      const label = (await row.textContent()).trim()
      await row.hover()
      await expect(stage(page).locator('.mx-st-name'), `the stage follows ${label}`).toHaveText(label)
      await expect(stage(page).locator('.mx-st-mins'), `${label} shows its read time`).toHaveText(/^\d+ min read$/)
    }
    // Keyboard focus does the same, without a pointer.
    const focusedGuide = guides.nth(2)
    const label = (await focusedGuide.textContent()).trim()
    await focusedGuide.focus()
    await expect(stage(page).locator('.mx-st-name')).toHaveText(label)
    await expect(stage(page).locator('.mx-st-mins')).toHaveText(/^\d+ min read$/)
    await ctx.close()
  })

  test('a tool row has no read time: its stage shows what it makes instead', async ({ browser }) => {
    const { ctx, page } = await open(browser, WIDE)
    await trig(page, 'Create').click()
    await rows(page).filter({ hasText: 'Palette' }).first().hover()
    await expect(stage(page).locator('.mx-st-name')).toHaveText('Palette')
    await expect(stage(page).locator('.mx-st-mins')).toHaveCount(0)
    await expect(stage(page).locator('.mx-st-out')).toHaveCount(1)
    await ctx.close()
  })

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
      await expect(stage(page).locator('.mx-st-name')).toHaveText((await row.textContent()).trim())
      await page.waitForTimeout(300)
      expect(await box(row)).toEqual(before)
      await page.keyboard.press('Escape')
    }
    await ctx.close()
  })
})

test.describe('phone sheet at 390 (touch)', () => {
  const sheetOf = (page) => page.locator('.pnav-sheet')
  const seg = (page, name) => sheetOf(page).locator('.pnav-acc-trigger', { hasText: name })

  test('tap: the sections, a pick, and reopening from the header and the tab bar', async ({ browser }) => {
    const { ctx, page } = await open(browser, PHONE, { touch: true, url: '/projects' })
    await menuBtn(page).tap()
    const sheet = sheetOf(page)
    await expect(sheet).toBeVisible()
    await expect(seg(page, 'Tools'), 'the sheet opens on the section the tab names').toHaveAttribute('aria-pressed', 'true')
    for (const name of ['Discover', 'Learn', 'Tools']) {
      await seg(page, name).tap()
      await expect(sheet.locator('.pnav-acc-trigger[aria-pressed="true"]')).toHaveText(name)
      await expect(sheet.locator('.mx-sh-row').first()).toBeVisible()
    }
    await sheet.locator('.mx-sh-row[href="/create/palette"]').tap()
    await expect(page).toHaveURL(/\/create\/palette/)
    await expect(sheet).toBeHidden()
    await page.locator('.pnav-mobile').tap()
    await expect(sheet).toBeVisible()
    await ctx.close()
  })

  test('the sheet is a dialog: focus starts on the open segment and wraps in it, Escape closes and returns focus to the opener', async ({ browser }) => {
    const { ctx, page } = await open(browser, PHONE, { touch: true })
    const opener = menuBtn(page)
    await opener.tap()
    const sheet = sheetOf(page)
    await expect(sheet).toBeVisible()
    await expect(sheet).toHaveAttribute('aria-modal', 'true')
    await expect(seg(page, 'Tools'), 'focus starts on the open segment').toBeFocused()
    // Shift+Tab from the first control wraps to the last one, inside the sheet.
    await page.keyboard.press('Shift+Tab')
    const inside = await page.evaluate(() => !!document.activeElement?.closest('.pnav-sheet'))
    expect(inside, 'Shift+Tab stays in the sheet').toBe(true)
    await seg(page, 'Tools').focus()
    await page.keyboard.press('Escape')
    await expect(sheet).toBeHidden()
    await expect(opener, 'focus returns to the control that opened the sheet').toBeFocused()
    await ctx.close()
  })

  test('back out: Close menu, the browser Back button, and the Dashboard tab', async ({ browser }) => {
    const { ctx, page } = await open(browser, PHONE, { touch: true, url: '/create/palette' })
    const sheet = sheetOf(page)
    await menuBtn(page).tap()
    await expect(sheet).toBeVisible()
    await sheet.getByRole('button', { name: 'Close menu' }).tap()
    await expect(sheet).toBeHidden()
    // Back closes the sheet without leaving the page (the sheet pushes one history entry).
    await menuBtn(page).tap()
    await expect(sheet).toBeVisible()
    await page.goBack()
    await expect(sheet).toBeHidden()
    await expect(page).toHaveURL(/\/create\/palette/)
    // The sheet is full screen under 600px (SPEC.md:93), so it covers the tab bar: the old "tap the
    // Dashboard tab with the sheet open" is not possible by design. With the sheet closed the tab still routes.
    // The phone bottom bar (on a build that has one) carries the Dashboard tab.
    const dashTab = page.locator('.pnav-tab', { hasText: 'Dashboard' })
    if (await dashTab.count()) {
      await dashTab.tap()
      await expect(page).toHaveURL(/\/projects/)
      await expect(sheet).toBeHidden()
    }
    await ctx.close()
  })

  test('targets and touch: every row is 52px, every control 44px or more, no sideways scroll, no hover motion', async ({ browser }) => {
    const { ctx, page } = await open(browser, PHONE, { touch: true, url: '/create/palette' })
    await menuBtn(page).tap()
    const sheet = sheetOf(page)
    await expect(sheet).toBeVisible()
    await expect(sheet.locator('.mx-sh-row').first()).toBeVisible()
    await page.waitForTimeout(300)
    const hs = await sheet.locator('.mx-sh-row').evaluateAll((els) => els.map((e) => e.getBoundingClientRect().height))
    expect(hs.length).toBeGreaterThan(10)
    for (const h of hs) expect(h).toBeGreaterThanOrEqual(51.5)
    const controls = await sheet.locator('.pnav-acc-trigger, .mx-close, .mx-sh-foot a, .mx-sh-foot button, .mx-sh-pins a').evaluateAll((els) => els.map((e) => ({ name: (e.getAttribute('aria-label') || e.textContent || '').trim(), h: e.getBoundingClientRect().height })))
    expect(controls.length, 'segments, close, pins and foot links are all counted').toBeGreaterThan(6)
    for (const c of controls) expect(c.h, `${c.name} is ${c.h}px tall`).toBeGreaterThanOrEqual(43.5)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
    const moving = await sheet.locator('.mx-sh-row').first().evaluate((el) => getComputedStyle(el).transform)
    expect(moving === 'none' || moving === 'matrix(1, 0, 0, 1, 0, 0)').toBe(true)
    await ctx.close()
  })

  // The old sheet's "Learn on the guide you are on never recommends it" test is deleted: the new sheet has no
  // recommendation by design (SPEC.md:94 lists what the sheet holds: head, segments, pins, families, foot).
  // The desktop version above stays, because the Learn stage still renders LearnRecommended.

  test('each section ends in its own foot link, a 44px target inside the screen', async ({ browser }) => {
    const { ctx, page } = await open(browser, PHONE, { touch: true, url: '/projects' })
    await menuBtn(page).tap()
    const sheet = sheetOf(page)
    await expect(sheet).toBeVisible()
    const expected = { Tools: ['All tools', 'Build a brand kit'], Discover: ['All discover tools'], Learn: ['All guides'] }
    for (const [name, links] of Object.entries(expected)) {
      await seg(page, name).tap()
      await expect(sheet.locator('.pnav-acc-trigger[aria-pressed="true"]')).toHaveText(name)
      await expect(sheet.locator('.mx-sh-foot a, .mx-sh-foot button')).toHaveText(links)
      // BREAK: delete `.mx-sh-foot a{min-height:44px}` from menu-stage.css.
      for (const link of await sheet.locator('.mx-sh-foot a, .mx-sh-foot button').all()) {
        const b = await box(link)
        expect(b.h, `${name} foot link is ${b.h}px tall`).toBeGreaterThanOrEqual(43.5)
        expect(b.right, `${name} foot link runs off the right edge`).toBeLessThanOrEqual(390)
      }
    }
    await ctx.close()
  })

  for (const theme of ['light', 'dark']) {
    test(`at 320 in ${theme}: three sections fit with no sideways scroll, the segments on one line`, async ({ browser }) => {
      const { ctx, page } = await open(browser, { width: 320, height: 640 }, { touch: true, theme })
      await menuBtn(page).tap()
      for (const name of ['Tools', 'Discover', 'Learn']) {
        await seg(page, name).tap()
        await expect(sheetOf(page).locator('.pnav-acc-trigger[aria-pressed="true"]')).toHaveText(name)
        await page.waitForTimeout(200)
        expect(await page.evaluate(() => document.documentElement.scrollWidth), `${name} ${theme}`).toBeLessThanOrEqual(320)
        const over = await sheetOf(page).locator('.mx-sh-row, .mx-sh-foot a, .mx-sh-foot button').evaluateAll((els) => els.filter((e) => e.getBoundingClientRect().right > 320.5).length)
        expect(over, `${name} rows and foot links past the edge`).toBe(0)
        const tops = await sheetOf(page).locator('.pnav-acc-trigger').evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().top)))
        expect(new Set(tops).size, 'the three segments share one line').toBe(1)
      }
      await ctx.close()
    })
  }
})
