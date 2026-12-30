// The styled dropdowns (MenuSelect) and the custom menus that share their design:
// PageUp / PageDown / Home / End, the phone sheet, the lock on Pro marks, the
// focus ring, and a right-click menu that is built to the same row.
//
// Ratio in the Type Scale's fine tuning is the long list. The Palette Generator's
// own menus (its keys, its Pro marks, its rows) are checked in 261 and 134.
//
// Each test names the code to break to see it fail (MUTATION lines).
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'
import { colourMenu, column, columns, openColourMenu } from './palette-helpers.js'

const IOS_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1'

/** A context at an exact width: touch metrics on a phone, a mouse above it. */
async function at(browser, width, { theme = 'light', path } = {}) {
  const ctx = await browser.newContext(width < 700
    ? { viewport: { width, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, userAgent: IOS_UA }
    : { viewport: { width, height: 900 } })
  await ctx.addInitScript((t) => { try { localStorage.setItem('vs-t', t) } catch { /* private mode */ } }, theme)
  const page = await ctx.newPage()
  watch(page, `menus visitor at ${width}px`)
  await go(page, path)
  return { ctx, page }
}

/** Which row the list has highlighted (its data-option-index), or -1. */
const activeIndex = (list) => list.evaluate((el) => {
  const row = el.querySelector('[role="option"].is-active')
  return row ? Number(row.dataset.optionIndex) : -1
})

for (const width of [1440, 390]) {
  test.describe(`Dropdown keys at ${width}px`, () => {
    // MUTATION: in listboxKeys.js take 'PageUp' and 'PageDown' out of the 'move' list in listboxKeyAction.
    test(`Home, End, PageDown and PageUp move the highlight and clamp at the ends (${width})`, async ({ browser }) => {
      const { ctx, page } = await at(browser, width, { path: '/create/type-scale' })
      const list = await openRatio(page)
      const count = await list.locator('[role="option"]').count()
      expect(count, 'a list long enough to page').toBeGreaterThan(5)
      await expect(list.locator('[role="option"][aria-disabled="true"]'), 'no disabled rows, so a page is plain').toHaveCount(0)

      // One page is the rows in view less one, at least one: the same sum MenuSelect makes.
      const page1 = await list.evaluate((el) => {
        const row = el.querySelector('[role="option"]')
        return Math.max(Math.floor(el.clientHeight / row.offsetHeight) - 1, 1)
      })

      await page.keyboard.press('Home')
      expect(await activeIndex(list), 'Home').toBe(0)
      await page.keyboard.press('PageDown')
      expect(await activeIndex(list), 'PageDown from the top').toBe(Math.min(page1, count - 1))
      await page.keyboard.press('End')
      expect(await activeIndex(list), 'End').toBe(count - 1)
      await page.keyboard.press('PageDown')
      expect(await activeIndex(list), 'PageDown at the end clamps, it does not wrap').toBe(count - 1)
      await page.keyboard.press('PageUp')
      expect(await activeIndex(list), 'PageUp from the end').toBe(Math.max(count - 1 - page1, 0))
      await page.keyboard.press('Home')
      await page.keyboard.press('PageUp')
      expect(await activeIndex(list), 'PageUp at the top clamps, it does not wrap').toBe(0)
      // the highlighted row stays inside the scrolling list
      await page.keyboard.press('End')
      const inView = await list.evaluate((el) => {
        const row = el.querySelector('[role="option"].is-active').getBoundingClientRect()
        const box = el.getBoundingClientRect()
        return row.top >= box.top - 1 && row.bottom <= box.bottom + 1
      })
      expect(inView, 'the last row scrolled into view').toBe(true)

      // The page keys do not choose anything: Escape leaves the value alone.
      // (the list is open and its scrim covers the page, so read the trigger without clicking anything)
      const trigger = page.locator('#tsc-ratio').first()
      const before = await trigger.innerText()
      await page.keyboard.press('Escape')
      await expect(list).toBeHidden()
      expect(await trigger.innerText()).toBe(before)
      await ctx.close()
    })
  })
}

/** The Scale ratio dropdown (11 rows, the longest plain list on a phone), open and settled. */
async function openRatio(page) {
  await page.getByRole('button', { name: 'Fine tuning' }).click()
  await page.locator('#tsc-ratio').first().click()
  // A phone shows the mobile end of the scale, so its list is named Mobile ratio.
  const list = page.getByRole('listbox', { name: /^(Scale|Mobile) ratio$/ })
  await expect(list).toBeVisible()
  const bottom = () => list.evaluate((el) => el.getBoundingClientRect().bottom)
  await expect.poll(async () => { const first = await bottom(); await page.waitForTimeout(120); return first === await bottom() }, { message: 'the list has settled' }).toBe(true)
  return list
}

test.describe('The dropdown sheet over the phone tab bar (390px)', () => {
  // MUTATION: in global.css put the `html.has-tabbar .pop.menu-select-list{bottom:calc(var(--tabbar-h) + ...)}`
  // lift back, or take the sheet's max-height cap back down from 640px to 560px.
  for (const theme of ['light', 'dark']) {
    test(`the whole Scale ratio sheet shows, over an inert tab bar (${theme})`, async ({ browser }) => {
      const { ctx, page } = await at(browser, 390, { theme, path: '/create/type-scale' })
      const list = await openRatio(page)
      const r = await list.evaluate((el) => {
        const rows = [...el.querySelectorAll('[role="option"]')]
        const last = rows.at(-1)
        const box = last.getBoundingClientRect()
        const hit = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2)
        const tabs = document.querySelector('.pnav-tabs')
        const tabBox = tabs.getBoundingClientRect()
        const overTabs = document.elementFromPoint(tabBox.x + tabBox.width / 2, tabBox.y + tabBox.height / 2)
        const z = (node) => Number.parseInt(getComputedStyle(node).zIndex, 10) || 0
        const scrim = document.querySelector('.menu-select-scrim')
        return {
          lastText: last.textContent, vw: window.innerWidth, vh: window.innerHeight,
          box: { top: box.top, bottom: box.bottom, left: box.left, right: box.right },
          hitIsLast: !!hit && last.contains(hit),
          scrolls: el.scrollHeight > el.clientHeight + 1,
          sheetBottom: el.getBoundingClientRect().bottom,
          sheetZ: z(el), scrimZ: z(scrim), tabsZ: z(tabs),
          tabsCovered: !!overTabs && !overTabs.closest('.pnav-tabs'),
        }
      })
      expect(r.lastText, 'the last row is Custom ratio').toContain('Custom ratio')
      expect(r.box.top, 'the last row starts in the viewport').toBeGreaterThanOrEqual(0)
      expect(r.box.bottom, 'the last row ends in the viewport').toBeLessThanOrEqual(r.vh)
      expect(r.box.left).toBeGreaterThanOrEqual(0)
      expect(r.box.right).toBeLessThanOrEqual(r.vw)
      expect(r.hitIsLast, 'what is under the last row\'s centre is the row, not the tab bar or the scrim').toBe(true)
      expect(r.scrolls, 'every row fits, so the list does not scroll').toBe(false)
      expect(Math.abs(r.sheetBottom - r.vh), 'the sheet sits on the screen edge').toBeLessThanOrEqual(1)
      expect(r.sheetZ, 'the sheet is above the tab bar').toBeGreaterThan(r.tabsZ)
      expect(r.scrimZ, 'the scrim is above the tab bar').toBeGreaterThan(r.tabsZ)
      expect(r.tabsCovered, 'a press on the tab bar lands on the sheet or the scrim, so the bar is inert').toBe(true)
      await ctx.close()
    })
  }
})

test.describe('The chosen row of a dropdown', () => {
  // MUTATION: in global.css put `var(--accent-text)` back on `.menu-select-option[aria-selected="true"]`.
  test('keeps the row ink and shows the tick, not the accent colour (1440)', async ({ browser }) => {
    const { ctx, page } = await at(browser, 1440, { path: '/create/type-scale' })
    await page.getByRole('button', { name: 'Fine tuning' }).click()
    await page.locator('#tsc-ratio').first().click()
    const list = page.getByRole('listbox', { name: 'Scale ratio' })
    await expect(list).toBeVisible()
    const r = await list.evaluate((el) => {
      const ink = (value) => {
        const probe = document.createElement('span')
        probe.style.color = value
        document.body.append(probe)
        const out = getComputedStyle(probe).color
        probe.remove()
        return out
      }
      const chosen = el.querySelector('[role="option"][aria-selected="true"]')
      const check = chosen.querySelector('.menu-select-check')
      return {
        colour: getComputedStyle(chosen).color, t0: ink('var(--t0)'), accent: ink('var(--accent-text)'),
        tick: getComputedStyle(check).visibility,
      }
    })
    expect(r.colour, 'the chosen row reads in the page ink').toBe(r.t0)
    expect(r.colour, 'not the accent').not.toBe(r.accent)
    expect(r.tick, 'the tick still marks it').toBe('visible')
    await ctx.close()
  })
})

test.describe('The focus ring', () => {
  // MUTATION: in tool-layout.css set `--tl-focus` back to `var(--accent)`.
  test('the closed trigger ring is the tool frame focus ink, like the toolbar', async ({ browser }) => {
    const { ctx, page } = await at(browser, 1440, { path: '/create/type-scale' })
    await page.getByRole('button', { name: 'Fine tuning' }).click()
    const trigger = page.locator('#tsc-round')
    await expect(trigger).toBeVisible()
    await page.keyboard.press('Shift') // the last input was the keyboard, so :focus-visible matches
    await trigger.focus()
    await expect(trigger).toBeFocused()
    const ring = await trigger.evaluate((el) => {
      const probe = document.createElement('span')
      probe.style.color = 'var(--tl-focus)'
      el.closest('.tl').append(probe)
      const link = getComputedStyle(probe).color
      probe.remove()
      const cs = getComputedStyle(el)
      return { link, color: cs.outlineColor, width: cs.outlineWidth, matches: el.matches(':focus-visible') }
    })
    expect(ring.matches, 'focus-visible').toBe(true)
    expect(ring.width).toBe('2px')
    expect(ring.color).toBe(ring.link)
    await ctx.close()
  })
})

test.describe('A colour\'s menu on the Palette Generator', () => {
  // MUTATION: in palette-new.css take the `:focus-visible` outline off `.pal-mi`.
  test('a row focused by keyboard has a ring inside it, in the menu\'s own ink (1440)', async ({ browser }) => {
    const { ctx, page } = await at(browser, 1440, { path: '/create/palette' })
    await expect(columns(page)).toHaveCount(5)
    await column(page, 1).click({ button: 'right' })
    await expect(colourMenu(page)).toBeVisible()
    await page.keyboard.press('ArrowDown')
    const ring = await page.evaluate(() => {
      const el = document.activeElement
      const cs = getComputedStyle(el)
      return { role: el.getAttribute('role'), visible: el.matches(':focus-visible'), style: cs.outlineStyle, width: parseFloat(cs.outlineWidth), offset: parseFloat(cs.outlineOffset) }
    })
    expect(ring).toMatchObject({ role: 'menuitem', visible: true, style: 'solid' })
    expect(ring.width).toBeGreaterThanOrEqual(2)
    expect(ring.offset, 'the ring sits inside the row').toBeLessThan(0)
    await ctx.close()
  })

  test('on a phone everything to press in it is a 44px target (390)', async ({ browser }) => {
    const { ctx, page } = await at(browser, 390, { path: '/create/palette' })
    await expect(columns(page)).toHaveCount(5)
    const menu = await openColourMenu(page, 1)
    const rows = await menu.getByRole('menuitem').evaluateAll((els) => els.map((el) => Math.min(el.offsetHeight, el.offsetWidth)))
    expect(rows.length).toBeGreaterThan(6)
    expect(Math.min(...rows), 'every row is at least 44px').toBeGreaterThanOrEqual(44)
    await ctx.close()
  })
})
