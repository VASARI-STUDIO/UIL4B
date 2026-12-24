// Nav "selected" looks: only the current route looks selected.
//
// What this pins, at 390 (touch), 768 (touch) and 1440 (mouse), in light and dark:
//
//   Desktop Create menu (768 and 1440)
//     · Opening it from a page that is not Palette draws no row as selected:
//       every row has no tile and no bar, none carries aria-current, and focus
//       stays on the trigger. (Cause: a "featured first row" rule lit the first
//       row of every menu; it was neither roving focus nor autofocus.)
//     · On a page that is a menu tool, that tool, and only that tool, has aria-current="page", a heavier name
//       and a steady ring round its picture. Pointing at another tool rings that one and rests the current ring.
//     · Keyboard focus and hover still mark a tool (the controls).
//
//   Phone tab bar and sheet (390). The bar is Tools, Discover, Dashboard and You
//     · With the You sheet open on /projects, You is the only tab that reads as selected and Dashboard
//       gives the selection up; closing the sheet gives Dashboard back. A sheet opened on a tools
//       section (the open-menu event) leaves the route's tab selected and You at rest.
//     · On /create/palette only Tools reads as selected, signed in or out; You rests like the other
//       resting tabs, before and after the sheet opens and closes, with a finger, a mouse and the keyboard
//       (the focus ring is a ring, not a selection).
//     · On /settings no tab reads as selected: Settings owns none.
//     · A hovered tab (mouse at 390) differs from the current tab in weight and bar even where the ink is
//       the same.
//
//   Phone header and tab bar over the sheet (390)
//     · The header hamburger (.pnav-mobile) is hidden; the You tab is a 44px-tall target that takes taps
//       at its edges, with a finger and with a mouse.
//     · A bright block painted under the tab bar does not change a pixel of the bar, and the sheet
//       is a full-screen layer over the bar.
//     · From 768 the phone controls are gone.
//
// "Reads as selected" is weight 560 or more, or the bar on the tab's top edge.
// Colour is left out on purpose: a hover inks a tab to the current colour on a
// mouse, and that is allowed so long as weight and bar stay with the current tab.
//
// MUTATIONS (each should fail the named tests, then be put back):
//   · Restore in global.css:
//       .pnav-grid:not(:hover):not(:focus-within) .pnav-tool[data-feat]{background:rgba(var(--ink-rgb),.07)}
//     and give the first row data-feat in PillNav.jsx: "opening the menu draws no
//     row as selected" fails (Palette has a .07 tile) at 768 and 1440.
//   · Remove aria-current from the mega menu rows (isHere in PillNav.jsx): "the
//     row for this page is the only one marked" fails.
//   · Pass `menuOpen` into the `current` test in Bar() (PhoneTabBar.jsx): "with the
//     sheet open, Dashboard stays the only selected tab" fails.
//   · Add `font-weight:560` to `.pnav-tab[aria-haspopup]` (or give the You button
//     className 'pnav-tab is-current'): the You-tab tests fail.
//   · Show `.pnav-mobile` below 768: "the header hamburger is hidden" fails.
//   · Put the tab bar back to `background:rgba(var(--page-rgb),.94)` (or add a
//     backdrop-filter): "a bright block under the tab bar does not show through"
//     fails in both themes.
import fs from 'node:fs'
import path from 'node:path'
import { test, expect } from './base.js'
import { go, signIn, watch } from './helpers.js'

const SHOTS = path.join(process.cwd(), '.claude', 'scratch', 'navsel1')
fs.mkdirSync(SHOTS, { recursive: true })

const PHONE = { name: '390 touch', tag: '390', width: 390, height: 844, touch: true }
const PHONE_MOUSE = { name: '390 mouse', tag: '390m', width: 390, height: 844, touch: false }
const TABLET = { name: '768 touch', tag: '768', width: 768, height: 1024, touch: true }
// The mega menu opens from 900 wide; below that the Create entry opens the sheet instead.
const WIDE_TOUCH = { name: '900 touch', tag: '900', width: 900, height: 1024, touch: true }
const DESKTOP = { name: '1440 mouse', tag: '1440', width: 1440, height: 900, touch: false }
const THEMES = ['light', 'dark']
const FREE = { plan: 'free', projects: 1 }

async function openPage(browser, size, theme, who, url) {
  const ctx = await browser.newContext({
    viewport: { width: size.width, height: size.height },
    hasTouch: size.touch,
    isMobile: size.touch,
  })
  const page = await ctx.newPage()
  watch(page, `${who ? 'signed in' : 'signed out'} at ${size.name}, ${theme}`)
  await page.addInitScript((t) => { try { localStorage.setItem('vs-t', t) } catch { /* storage blocked */ } }, theme)
  if (who) await signIn(page, who)
  await go(page, url)
  await expect(page.locator('html')).toHaveAttribute('data-theme', theme)
  return { ctx, page }
}

// Viewport only: a full-page capture in a touch context resizes the viewport.
const shot = (page, name) => page.screenshot({ path: path.join(SHOTS, `${name}.png`) })

const alpha = (css) => {
  const m = /\/\s*([\d.]+)\s*\)/.exec(css) || /rgba\([^)]*,\s*([\d.]+)\)/.exec(css)
  return m ? Number(m[1]) : 1
}

// Every phone tab as the eye reads it.
const readTabs = (page) => page.locator('.pnav-tab').evaluateAll((tabs) => tabs.map((el) => {
  const cs = getComputedStyle(el)
  return {
    label: el.textContent.trim(),
    weight: Number(cs.fontWeight),
    colour: cs.color,
    current: el.getAttribute('aria-current'),
    expanded: el.getAttribute('aria-expanded'),
    bar: getComputedStyle(el, '::before').content !== 'none',
  }
}))
const looksSelected = (t) => t.weight >= 560 || t.bar
const selectedLabels = (tabs) => tabs.filter(looksSelected).map((t) => t.label)

// Every tool in the Tools menu as the eye reads it: a picture and a name. No tile, bar or underline: the
// current page is aria-current, a heavier name and a steady ring round its picture; the pointed or focused
// tool has a ring and its picture moves (data-on).
const readRows = (page) => page.locator('#pnav-mega .mx-tool').evaluateAll((rows) => rows.map((el) => {
  const nm = getComputedStyle(el.querySelector('.mx-nm'))
  return {
    id: el.getAttribute('data-row-id'),
    tile: getComputedStyle(el).backgroundColor,
    underline: nm.textDecorationLine.includes('underline') ? nm.textDecorationThickness : 'none',
    weight: nm.fontWeight,
    ring: Number(getComputedStyle(el.querySelector('.mx-pic'), '::before').opacity),
    current: el.getAttribute('aria-current'),
    live: el.querySelector('.tool-art').hasAttribute('data-on'),
    focused: el.matches(':focus'),
  }
}))
const ringed = (rows) => rows.filter((r) => r.ring > 0.5).map((r) => r.id)

async function openCreateMenu(page, size) {
  const trigger = page.locator('.pnav-dest-arrow[aria-label="Tools menu"]')
  if (size.touch) await trigger.tap()
  else await trigger.click()
  await expect(page.locator('#pnav-mega')).toBeVisible()
  await expect(page.locator('#pnav-mega .mx-tool').first()).toBeVisible()
  // Let the panel's own entrance finish before anything is read from it.
  await page.waitForTimeout(450)
  return trigger
}

// ── the desktop Create menu ──────────────────────────────────────────────────
for (const size of [WIDE_TOUCH, DESKTOP]) {
  for (const theme of THEMES) {
    test.describe(`Create menu rows at ${size.name}, ${theme}`, () => {
      test('opening it from a page that is not Palette draws no row as selected', async ({ browser }) => {
        const { ctx, page } = await openPage(browser, size, theme, null, '/discover')
        const trigger = await openCreateMenu(page, size)
        const rows = await readRows(page)
        expect(rows.length, 'the menu lists its rows').toBeGreaterThan(5)
        expect(rows.map((r) => r.id), 'POSITIVE CONTROL: Palette is a row').toContain('palette')
        for (const row of rows) {
          expect(alpha(row.tile), `${row.id} has a tile behind it`).toBe(0)
          expect(row.underline, `${row.id} is underlined as the current page`).toBe('none')
          expect(row.current, `${row.id} is marked as the current page`).toBeNull()
          expect(row.live, `${row.id} is live before anything points at it`).toBe(false)
          expect(row.focused, `${row.id} holds focus`).toBe(false)
          expect(row.weight, `${row.id} is set heavier, as the current page`).toBe('500')
          expect(row.ring, `${row.id} is ringed`).toBe(0)
        }
        // Not roving focus and not autofocus: focus never left the trigger.
        await expect(trigger).toBeFocused()
        await shot(page, `menu-create-open-${size.tag}-${theme}`)
        await ctx.close()
      })

      test('keyboard focus still lights the row it is on (control)', async ({ browser }) => {
        const { ctx, page } = await openPage(browser, size, theme, null, '/discover')
        const trigger = await openCreateMenu(page, size)
        await trigger.focus()
        await page.keyboard.press('ArrowDown')
        await expect.poll(async () => (await readRows(page)).filter((r) => r.focused).map((r) => r.id)).toEqual(['palette'])
        await expect.poll(async () => (await readRows(page)).filter((r) => r.live).map((r) => r.id),
          { message: 'only the picture focus is on moves' }).toEqual(['palette'])
        expect(await page.locator('#pnav-mega .mx-tool[data-row-id="palette"]').evaluate((el) => el.matches(':focus-visible') && getComputedStyle(el.querySelector('.mx-pic')).outlineStyle !== 'none'),
          'the keyboard outline is drawn round the focused picture').toBe(true)
        await shot(page, `menu-create-keyboard-${size.tag}-${theme}`)
        await ctx.close()
      })
    })
  }
}

test.describe('Create menu rows with a pointer, 1440', () => {
  for (const theme of THEMES) {
    test(`hovering a row lights that row alone (control), ${theme}`, async ({ browser }) => {
      const { ctx, page } = await openPage(browser, DESKTOP, theme, null, '/discover')
      await openCreateMenu(page, DESKTOP)
      expect(await page.evaluate(() => matchMedia('(hover: hover)').matches), 'this context can hover').toBe(true)
      const target = page.locator('#pnav-mega .mx-tool[data-row-id="gradient"]')
      await target.hover()
      await expect.poll(async () => (await readRows(page)).filter((r) => r.live).map((r) => r.id)).toEqual(['gradient'])
      await expect.poll(async () => ringed(await readRows(page)), { message: 'only the hovered tool is ringed' }).toEqual(['gradient'])
      await ctx.close()
    })
  }
})

for (const size of [WIDE_TOUCH, DESKTOP]) {
  for (const who of [null, FREE]) {
    test(`the row for this page is the only one marked, ${size.name}, ${who ? 'signed in' : 'signed out'}`, async ({ browser }) => {
      const { ctx, page } = await openPage(browser, size, 'light', who, '/create/palette')
      await openCreateMenu(page, size)
      const rows = await readRows(page)
      expect(rows.filter((r) => r.current === 'page').map((r) => r.id), 'one row is the current page').toEqual(['palette'])
      const here = rows.find((r) => r.id === 'palette')
      // The current tool is told apart by a heavier name on a deeper picture tile, never by a ring or an underline.
      expect(here.weight, 'the current name is weight 600').toBe('600')
      expect(here.underline, 'the current name is underlined').toBe('none')
      await page.mouse.move(1, size.height - 2)
      await expect.poll(async () => ringed(await readRows(page)), { message: 'no tool is ringed until it is pointed at' }).toEqual([])
      const ground = await page.locator('#pnav-mega .mx-tool').evaluateAll((els) => els.map((el) => [el.dataset.rowId, getComputedStyle(el.querySelector('.mx-pic')).backgroundColor]))
      const mine = ground.find(([id]) => id === 'palette')[1]
      expect(ground.filter(([, colour]) => colour === mine).map(([id]) => id), 'only the current tool has the deeper tile').toEqual(['palette'])
      for (const row of rows.filter((r) => r.id !== 'palette')) {
        expect(row.weight, `${row.id} is as heavy as the current name`).toBe('500')
        expect(row.underline, `${row.id} is underlined`).toBe('none')
        expect(alpha(row.tile), `${row.id} has a tile`).toBe(0)
      }
      await shot(page, `menu-create-on-palette-${size.tag}-${who ? 'in' : 'out'}`)
      await ctx.close()
    })
  }
}

// The current tool and a hovered tool look different: the current page keeps its heavier name and deeper
// tile, and only the tool pointed at is ringed.
for (const theme of THEMES) {
  test(`the current row and a hovered row are told apart, 1440, ${theme}`, async ({ browser }) => {
    const { ctx, page } = await openPage(browser, DESKTOP, theme, null, '/create/palette')
    await openCreateMenu(page, DESKTOP)
    await page.locator('#pnav-mega .mx-tool[data-row-id="gradient"]').hover()
    // The picture moves a beat after the pointer arrives (hover intent), not with the CSS :hover.
    await expect.poll(async () => (await readRows(page)).filter((r) => r.live).map((r) => r.id)).toEqual(['gradient'])
    await expect.poll(async () => ringed(await readRows(page))).toEqual(['gradient'])
    const rows = await readRows(page)
    const here = rows.find((r) => r.id === 'palette')
    const hovered = rows.find((r) => r.id === 'gradient')
    expect(here.current, 'the current row keeps aria-current').toBe('page')
    expect(hovered.current, 'the hovered row is not the current page').toBeNull()
    expect(here.weight, 'the current name stays heavier').toBe('600')
    expect(hovered.weight, 'a hovered name does not turn heavy').toBe('500')
    expect(hovered.underline, 'a hovered name is not underlined').toBe('none')
    expect(alpha(here.tile), 'the current row has no tile').toBe(0)
    expect(alpha(hovered.tile), 'the hovered row has no tile').toBe(0)
    await shot(page, `menu-create-current-vs-hover-1440-${theme}`)
    // Pointing away leaves no ring behind.
    await page.mouse.move(1, 899)
    await expect(page.locator('#pnav-mega')).toBeVisible()
    await expect.poll(async () => ringed(await readRows(page))).toEqual([])
    await ctx.close()
  })
}

// ── the phone tab bar with the Menu sheet open ───────────────────────────────
for (const theme of THEMES) {
  for (const who of [null, FREE]) {
    const label = `${theme}, ${who ? 'signed in' : 'signed out'}`
    test.describe(`phone sheet at 390, ${label}`, () => {
      test('with the You sheet open, You is the only tab that reads as selected; closed, the route\'s tab is back', async ({ browser }) => {
        const { ctx, page } = await openPage(browser, PHONE, theme, who, '/projects')
        const before = await readTabs(page)
        expect(selectedLabels(before), 'POSITIVE CONTROL: the bar starts with the route\'s tab drawn').toEqual(['Dashboard'])

        await page.locator('.pnav-tab', { hasText: 'You' }).tap()
        await expect(page.locator('.pnav-sheet')).toBeVisible()
        await page.waitForTimeout(450)
        const tabs = await readTabs(page)
        const you = tabs.find((t) => t.label === 'You')
        expect(you.expanded, 'the You tab is the one that opened the sheet').toBe('true')
        expect(tabs.find((t) => t.label === 'Dashboard').current, 'Dashboard hands the selection to You').toBeNull()
        expect(selectedLabels(tabs), 'only one tab reads as selected, and it is You').toEqual(['You'])
        await shot(page, `sheet-open-from-dashboard-390-${theme}-${who ? 'in' : 'out'}`)

        await page.locator('.mx-close').tap()
        await expect(page.locator('.pnav-sheet')).toBeHidden()
        const after = await readTabs(page)
        expect(after.filter((t) => t.current === 'page').map((t) => t.label), 'the route\'s tab is current again').toEqual(['Dashboard'])
        expect(selectedLabels(after)).toEqual(['Dashboard'])
        await ctx.close()
      })

      test('no sheet row is drawn as selected on a touch screen', async ({ browser }) => {
        const { ctx, page } = await openPage(browser, PHONE, theme, who, '/discover')
        await page.locator('.pnav-tab', { hasText: 'You' }).tap()
        await expect(page.locator('.pnav-sheet')).toBeVisible()
        await page.waitForTimeout(450)
        const rows = await page.locator('.pnav-sheet .pnav-sheet-row').evaluateAll((els) => els.map((el) => ({
          text: el.textContent.trim(),
          tile: getComputedStyle(el).backgroundColor,
          current: el.getAttribute('aria-current'),
        })))
        expect(rows.length, 'POSITIVE CONTROL: Learn, Plans, Help centre and Send feedback are rows').toBeGreaterThanOrEqual(4)
        for (const row of rows) {
          expect(alpha(row.tile), `${row.text} has a tile`).toBe(0)
          expect(row.current, `${row.text} is marked as the current page`).toBeNull()
        }
        await ctx.close()
      })
    })
  }

  test(`from the Tools page the You sheet takes the selection from Tools and gives it back, ${theme}`, async ({ browser }) => {
    const { ctx, page } = await openPage(browser, PHONE, theme, FREE, '/create/palette')
    expect(selectedLabels(await readTabs(page)), 'the page loads with Tools selected').toEqual(['Tools'])
    await page.locator('.pnav-tab', { hasText: 'You' }).tap()
    await expect(page.locator('.pnav-sheet')).toBeVisible()
    await page.waitForTimeout(450)
    const tabs = await readTabs(page)
    expect(tabs.find((t) => t.label === 'You').expanded).toBe('true')
    expect(selectedLabels(tabs), 'You is the one selected tab under the open sheet').toEqual(['You'])
    await shot(page, `sheet-open-on-palette-390-${theme}`)
    await page.locator('.mx-close').tap()
    await expect(page.locator('.pnav-sheet')).toBeHidden()
    expect(selectedLabels(await readTabs(page)), 'closed, Tools is selected again').toEqual(['Tools'])
    await ctx.close()
  })

  // The sheet can still open on a tools section (the `uil4b:open-menu` event); then You is not its tab.
  test(`a sheet opened on a tools section does not light You, ${theme}`, async ({ browser }) => {
    const { ctx, page } = await openPage(browser, PHONE, theme, FREE, '/create/palette')
    await page.evaluate(() => window.dispatchEvent(new CustomEvent('uil4b:open-menu', { detail: { section: 'create' }, cancelable: true })))
    await expect(page.locator('.pnav-sheet')).toBeVisible()
    await page.waitForTimeout(450)
    expect(selectedLabels(await readTabs(page)), 'Tools stays the one selected tab').toEqual(['Tools'])
    await ctx.close()
  })
}

// ── the You tab at rest ─────────────────────────────────────────────────────
for (const theme of THEMES) {
  test.describe(`You tab, signed out on /create/palette at 390, ${theme}`, () => {
    test('only the Tools tab reads as selected', async ({ browser }) => {
      const { ctx, page } = await openPage(browser, PHONE, theme, null, '/create/palette')
      const tabs = await readTabs(page)
      expect(tabs.map((t) => t.label), 'the bar is Tools, Discover, Dashboard, You').toEqual(['Tools', 'Discover', 'Dashboard', 'You'])
      expect(selectedLabels(tabs)).toEqual(['Tools'])
      expect(tabs.filter((t) => t.current === 'page').map((t) => t.label)).toEqual(['Tools'])
      const menu = tabs.find((t) => t.label === 'You')
      const dashboard = tabs.find((t) => t.label === 'Dashboard')
      expect(menu.colour, 'You is inked like the other resting tabs').toBe(dashboard.colour)
      expect(menu.weight).toBe(dashboard.weight)
      await shot(page, `tabs-signed-out-palette-390-${theme}`)
      await ctx.close()
    })

    test('it still rests after the sheet opens and a finger closes it', async ({ browser }) => {
      const { ctx, page } = await openPage(browser, PHONE, theme, null, '/create/palette')
      await page.locator('.pnav-tab', { hasText: 'You' }).tap()
      await expect(page.locator('.pnav-sheet')).toBeVisible()
      await page.locator('.mx-close').tap()
      await expect(page.locator('.pnav-sheet')).toBeHidden()
      await page.waitForTimeout(300)
      const tabs = await readTabs(page)
      expect(selectedLabels(tabs), 'two tabs read as selected after the sheet closed').toEqual(['Tools'])
      const menu = tabs.find((t) => t.label === 'You')
      expect(menu.colour, 'You was left inked').toBe(tabs.find((t) => t.label === 'Dashboard').colour)
      await shot(page, `tabs-signed-out-after-sheet-390-${theme}`)
      await ctx.close()
    })

    test('it shows a focus ring, not a selection, when the keyboard closes the sheet', async ({ browser }) => {
      const { ctx, page } = await openPage(browser, PHONE, theme, null, '/create/palette')
      const menu = page.locator('.pnav-tab', { hasText: 'You' })
      await menu.focus()
      await page.keyboard.press('Enter')
      await expect(page.locator('.pnav-sheet')).toBeVisible()
      await page.keyboard.press('Escape')
      await expect(page.locator('.pnav-sheet')).toBeHidden()
      await expect(menu).toBeFocused()
      expect(await menu.evaluate((el) => el.matches(':focus-visible')), 'POSITIVE CONTROL: this is keyboard focus').toBe(true)
      expect(await menu.evaluate((el) => getComputedStyle(el).outlineStyle), 'the ring is drawn').not.toBe('none')
      const tabs = await readTabs(page)
      expect(selectedLabels(tabs), 'a ring must not also read as the current tab').toEqual(['Tools'])
      await shot(page, `tabs-signed-out-focus-ring-390-${theme}`)
      await ctx.close()
    })

    test('with a mouse, hovering You does not draw it as the current tab', async ({ browser }) => {
      const { ctx, page } = await openPage(browser, PHONE_MOUSE, theme, null, '/create/palette')
      expect(await page.evaluate(() => matchMedia('(hover: hover)').matches), 'this context can hover').toBe(true)
      const menu = page.locator('.pnav-tab', { hasText: 'You' })
      const restColour = (await readTabs(page)).find((t) => t.label === 'You').colour
      await menu.hover()
      await expect.poll(async () => (await readTabs(page)).find((t) => t.label === 'You').colour,
        { message: 'POSITIVE CONTROL: a hover inks the tab' }).not.toBe(restColour)
      const tabs = await readTabs(page)
      expect(selectedLabels(tabs), 'hover must not add a second selected tab').toEqual(['Tools'])
      await shot(page, `tabs-signed-out-hover-390m-${theme}`)
      await ctx.close()
    })
  })

  test(`signed in on /settings, You reads as selected, ${theme}`, async ({ browser }) => {
    const { ctx, page } = await openPage(browser, PHONE, theme, FREE, '/settings')
    const tabs = await readTabs(page)
    expect(tabs.length, 'POSITIVE CONTROL: the bar is drawn').toBe(4)
    expect(selectedLabels(tabs), 'Settings belongs to You').toEqual(['You'])
    expect(tabs.filter((t) => t.current === 'page').map((t) => t.label)).toEqual(['You'])
    await shot(page, `tabs-signed-in-settings-390-${theme}`)
    await ctx.close()
  })
}

// ── the header hamburger is gone; the Menu tab is the one 44px target ────────
for (const size of [PHONE, PHONE_MOUSE]) {
  for (const theme of THEMES) {
    test.describe(`You tab target at ${size.name}, ${theme}`, () => {
      test('the header hamburger is hidden and the You tab is at least 44px tall and answers at every edge', async ({ browser }) => {
        const { ctx, page } = await openPage(browser, size, theme, null, '/create/palette')
        await expect(page.locator('.pnav-mobile')).toBeHidden()
        const button = page.locator('.pnav-tab', { hasText: 'You' })
        await expect(button).toBeVisible()
        const box = await button.boundingBox()
        expect(box.height, 'the You tab is a 44px target').toBeGreaterThanOrEqual(44)
        expect(box.width).toBeGreaterThanOrEqual(44)
        const reaches = await button.evaluate((el) => {
          const r = el.getBoundingClientRect()
          const probes = [[r.x + r.width / 2, r.y + 2], [r.x + r.width / 2, r.bottom - 2], [r.x + 2, r.y + r.height / 2], [r.right - 2, r.y + r.height / 2]]
          return probes.map(([x, y]) => { const got = document.elementFromPoint(x, y); return got === el || el.contains(got) })
        })
        expect(reaches, 'every edge probe lands on the You tab').toEqual([true, true, true, true])
        await shot(page, `menu-tab-${size.tag}-${theme}`)
        await ctx.close()
      })

      test('takes a tap near its lower edge', async ({ browser }) => {
        const { ctx, page } = await openPage(browser, size, theme, null, '/create/palette')
        const box = await page.locator('.pnav-tab', { hasText: 'You' }).boundingBox()
        const x = box.x + box.width / 2
        const y = box.y + box.height - 6
        if (size.touch) await page.touchscreen.tap(x, y)
        else await page.mouse.click(x, y)
        await expect(page.locator('.pnav-sheet')).toBeVisible()
        await expect(page.locator('.pnav-tab', { hasText: 'You' })).toHaveAttribute('aria-expanded', 'true')
        await ctx.close()
      })
    })
  }
}

for (const theme of THEMES) {
  test(`a bright block under the tab bar does not show through, 390, ${theme}`, async ({ browser }) => {
    const { ctx, page } = await openPage(browser, PHONE, theme, null, '/discover')
    const bar = await page.locator('.pnav-tabs').boundingBox()
    const barClip = { x: bar.x, y: bar.y, width: bar.width, height: bar.height }
    const aboveClip = { x: 0, y: bar.y - 80, width: bar.width, height: 60 }
    const clean = {
      bar: await page.screenshot({ clip: barClip }),
      above: await page.screenshot({ clip: aboveClip }),
    }
    // Sit a solid red slab one layer below the bar and over the page. Anything under the bar must not
    // reach its pixels.
    const barZ = Number(await page.locator('.pnav-tabs').evaluate((el) => getComputedStyle(el).zIndex))
    await page.evaluate((z) => {
      const slab = document.createElement('div')
      slab.id = 'under-bar-slab'
      slab.style.cssText = `position:fixed;left:0;right:0;bottom:0;height:160px;z-index:${z};background:#ff0000`
      document.body.appendChild(slab)
    }, barZ - 1)
    await page.waitForTimeout(100)
    const slabbed = {
      bar: await page.screenshot({ clip: barClip }),
      above: await page.screenshot({ clip: aboveClip }),
    }
    expect(slabbed.above.equals(clean.above), 'POSITIVE CONTROL: the slab is painted above the bar').toBe(false)
    expect(slabbed.bar.equals(clean.bar), 'something under the tab bar shows through it').toBe(true)
    const paint = await page.locator('.pnav-tabs').evaluate((el) => {
      const cs = getComputedStyle(el)
      return { background: cs.backgroundColor, filter: cs.backdropFilter || cs.webkitBackdropFilter || 'none' }
    })
    expect(alpha(paint.background), 'the bar\'s fill is solid').toBe(1)
    expect(paint.filter).toBe('none')
    await shot(page, `tabs-over-slab-390-${theme}`)
    await ctx.close()
  })

  test(`the sheet covers the screen and the tab bar sits beneath it, 390, ${theme}`, async ({ browser }) => {
    const { ctx, page } = await openPage(browser, PHONE, theme, null, '/discover')
    await page.locator('.pnav-tab', { hasText: 'You' }).tap()
    await expect(page.locator('.pnav-sheet')).toBeVisible()
    await page.waitForTimeout(450)
    const sheet = await page.locator('.pnav-sheet').boundingBox()
    const bar = await page.locator('.pnav-tabs').boundingBox()
    // The sheet is a full-screen layer above the tab bar, so nothing of the bar competes with the sheet's text.
    expect(sheet.y + sheet.height, 'the sheet reaches the bottom of the screen').toBeGreaterThanOrEqual(PHONE.height - 0.5)
    const hit = await page.evaluate(({ x, y }) => !!document.elementFromPoint(x, y)?.closest('.pnav-sheet'), { x: bar.x + bar.width / 2, y: bar.y + bar.height / 2 })
    expect(hit, 'the sheet, not the tab bar, takes a tap where the bar is').toBe(true)
    await shot(page, `sheet-over-tabs-390-${theme}`)
    await ctx.close()
  })
}

// ── from 768 the phone controls are not there ────────────────────────────────
test('the tab bar is gone at 768 touch, and so is the menu button: all five destinations are in the bar', async ({ browser }) => {
  const { ctx, page } = await openPage(browser, TABLET, 'light', null, '/create/palette')
  await expect(page.locator('.pnav-mobile')).toBeHidden()
  await expect(page.locator('.pnav-dest-link--more')).toHaveCount(0)
  for (const name of ['Tools', 'Discover', 'Learn', 'Plans', 'Dashboard']) await expect(page.locator('.pnav-dests').getByRole('link', { name, exact: true })).toBeVisible()
  await expect(page.locator('.pnav-tabs')).toBeHidden()
  await shot(page, 'no-tab-bar-768-light')
  await ctx.close()
})

test('the phone menu button and tab bar are gone at 1440 mouse', async ({ browser }) => {
  const { ctx, page } = await openPage(browser, DESKTOP, 'light', null, '/create/palette')
  await expect(page.locator('.pnav-mobile')).toBeHidden()
  await expect(page.locator('.pnav-tabs')).toBeHidden()
  await shot(page, 'no-phone-controls-1440-light')
  await ctx.close()
})
