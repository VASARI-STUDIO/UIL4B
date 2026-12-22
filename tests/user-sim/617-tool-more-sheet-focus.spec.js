// A TOOL'S MORE MENU OPENS WITH FOCUS ON ITS FIRST USABLE ITEM, NOT ON CLOSE.
//
// On a phone More is a bottom sheet with a Close (X) button in its header. Focus used to land on that X, so a
// keyboard or switch user had to Tab past it every time. Now Enter on More puts focus on the first enabled
// [data-tl-menu-item] row (or the first enabled control inside a custom one). Desktop lands on the first item
// too. Close is still one Shift+Tab away (and one Tab past the last item), ArrowDown/ArrowUp/Home/End walk the
// items only (never Close), and Escape or Close hands focus back to the More button. A tap or click open leaves
// focus on the first item with no focus ring; a keyboard open keeps the ring.
//
//   1. At 390 touch, on the Contrast checker, Font Gallery, Type Scale and the Palette Builder: Enter on More
//      focuses the first menu item (or something inside it), Shift+Tab reaches Close, ArrowDown moves on to the
//      next item, Escape and the Close button both return focus to More.
//   2. At 1440: Enter on More lands on the first item and Escape returns focus to More. Clicking outside
//      closes the popover (and, being a pointer dismissal, is not asserted to move focus).
//
// BREAK 2: set `arrowSkip: '.tl-sheet-x'` to null in the usePopover call in ToolToolbar. Arrows, Home and End
// then reach Close, and the wrap, Home/End and "every row once" cases fail at 390 (seen: 14 failures).
// BREAK 3: check out 2f9a4bb1f's ToolLayout.jsx and usePopover.js (inclusion list and a re-focus after a pointer
// open). The "one focus event" cases fail at 390 and 1440 (seen: 7 failures).
// BREAK: in src/components/tool/ToolLayout.jsx drop `initialFocus: FIRST_MENU_CONTROL` from the useToolSheet
// call in ToolToolbar (the phone sheet falls back to its first tabbable, the Close X), so the "not on Close"
// and "first item" assertions fail at 390. Dropping it from usePopover fails the 1440 test the same way.
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'

const TOOLS = [
  { name: 'Contrast checker', url: '/create/contrast' },
  { name: 'Font Gallery', url: '/create/font-gallery' },
  { name: 'Type Scale', url: '/create/type-scale' },
  { name: 'Palette Builder', url: '/create/palette' },
]

const PHONE = { width: 390, height: 844 }

// Where focus is, as plain facts the assertions can read.
const where = (page) => page.evaluate(() => {
  const a = document.activeElement
  const dlg = a && a.closest('[role="dialog"][aria-label]')
  const items = dlg ? [...dlg.querySelectorAll('[data-tl-menu-item]')] : []
  const own = a ? items.findIndex((el) => el === a || el.contains(a)) : -1
  return {
    tag: a ? a.tagName : null,
    cls: a ? String(a.className) : '',
    label: a ? (a.getAttribute('aria-label') || a.textContent || '').trim().slice(0, 40) : '',
    inSheet: !!dlg,
    isClose: !!(a && a.classList.contains('tl-sheet-x')),
    isMore: !!(a && a.classList.contains('tl-more-btn')),
    itemIndex: own,
  }
})

// The index (among all menu items) of the first one that can take focus: an enabled button, or a custom item
// (a DIV row such as Type Scale's "Sample") that holds an enabled control.
const firstUsable = (page) => page.evaluate(() => {
  const dlg = document.querySelector('[role="dialog"][aria-label]')
  const items = [...dlg.querySelectorAll('[data-tl-menu-item]')]
  const ok = (el) => !el.disabled && el.getAttribute('aria-disabled') !== 'true' && el.getAttribute('tabindex') !== '-1'
  return items.findIndex((el) => (el.matches('button, a[href]') ? ok(el) : !![...el.querySelectorAll('button, a[href], input, select, textarea, [tabindex]')].find(ok)))
})

async function openByKeyboard(page) {
  const more = page.locator('.tl-more-btn:visible').first()
  await expect(more, 'More is on the toolbar').toBeVisible()
  await more.focus()
  await page.keyboard.press('Enter')
  await expect(more).toHaveAttribute('aria-expanded', 'true')
  // Focus lands in two steps (the sheet, then the popover a frame later); let both finish before keys go in.
  await settle(page)
  return more
}

// The first and last menu item that can take focus (same test as firstUsable).
const usableRange = (page) => page.evaluate(() => {
  const dlg = document.querySelector('[role="dialog"][aria-label]')
  const items = [...dlg.querySelectorAll('[data-tl-menu-item]')]
  const ok = (el) => !el.disabled && el.getAttribute('aria-disabled') !== 'true' && el.getAttribute('tabindex') !== '-1'
  const usable = items.map((el, i) => ((el.matches('button, a[href]') ? ok(el) : !![...el.querySelectorAll('button, a[href], input, select, textarea, [tabindex]')].find(ok)) ? i : -1)).filter((i) => i >= 0)
  return { first: usable[0], last: usable[usable.length - 1], count: usable.length }
})

// Focus facts for the ring checks: does :focus-visible match, is an outline drawn, how many things are focused.
const ring = (page) => page.evaluate(() => {
  const a = document.activeElement
  const cs = a ? getComputedStyle(a) : null
  return {
    visible: !!(a && a.matches(':focus-visible')),
    outlineNone: !cs || cs.outlineStyle === 'none' || parseFloat(cs.outlineWidth) === 0,
    focusedCount: document.querySelectorAll(':focus').length,
  }
})
const settle = (page) => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(r, 100))))))

// Every control in the open panel that is a Tab stop and not the sheet's Close.
const stopsScript = () => {
  const dlg = document.querySelector('[role="dialog"][aria-label]')
  return [...dlg.querySelectorAll('button, a[href], input, select, textarea, [tabindex]')]
    .filter((el) => !el.disabled && el.getAttribute('aria-disabled') !== 'true' && el.getAttribute('tabindex') !== '-1'
      && !el.classList.contains('tl-sheet-x') && el.offsetParent !== null)
}

// Step ArrowDown through one whole lap of the panel. A row that opens its own list on ArrowDown (a select, marked
// aria-haspopup) is passed with Tab instead; every other step is the arrow key. Returns what was visited.
async function lapByArrow(page) {
  const total = await page.evaluate((fn) => new Function(`return (${fn})()`)().length, stopsScript.toString())
  const id = () => page.evaluate((fn) => {
    const stops = new Function(`return (${fn})()`)()
    const a = document.activeElement
    return { index: stops.indexOf(a), isClose: !!(a && a.classList.contains('tl-sheet-x')), pop: !!(a && a.getAttribute('aria-haspopup')) }
  }, stopsScript.toString())
  const start = await id()
  const visited = [start.index]
  let cur = start
  for (let i = 0; i < total + 2; i++) {
    await page.keyboard.press(cur.pop ? 'Tab' : 'ArrowDown')
    await expect.poll(async () => (await id()).index, 'the step landed on a panel stop').toBeGreaterThanOrEqual(0)
    cur = await id()
    expect(cur.isClose, 'a step never lands on Close').toBe(false)
    if (cur.index === start.index) break
    visited.push(cur.index)
  }
  return { total, visited }
}

// Count focusin events inside the panel from now on (call before opening).
const countFocusIn = (page) => page.evaluate(() => {
  window.__fin = []
  document.addEventListener('focusin', (e) => { if (e.target.closest && e.target.closest('[role="dialog"][aria-label]')) window.__fin.push(e.target.getAttribute('data-tl-menu-item') || e.target.className) }, true)
})

async function openByPointer(page, touch) {
  const more = page.locator('.tl-more-btn:visible').first()
  await expect(more, 'More is on the toolbar').toBeVisible()
  if (touch) await more.tap(); else await more.click()
  await expect(more).toHaveAttribute('aria-expanded', 'true')
  await settle(page)
  return more
}

for (const t of TOOLS) {
  test.describe(`${t.name} More sheet at 390`, () => {
    let ctx, page
    test.beforeEach(async ({ browser }) => {
      ctx = await browser.newContext({ viewport: PHONE, hasTouch: true, isMobile: true })
      page = await ctx.newPage()
      watch(page, `a keyboard user opening More on ${t.name} at 390`)
      await go(page, t.url)
    })
    test.afterEach(async () => { await ctx.close() })

    test('Enter on More focuses the first item, not Close', async () => {
      await openByKeyboard(page)
      await expect(page.locator('.tl-sheet')).toBeVisible()
      const first = await firstUsable(page)
      await expect.poll(async () => (await where(page)).itemIndex, 'focus is on the first usable menu item').toBe(first)
      const w = await where(page)
      expect(w.isClose, `focus landed on Close (${w.label})`).toBe(false)
      expect(w.inSheet, 'focus is inside the sheet').toBe(true)
    })

    test('Shift+Tab from the first item reaches Close', async () => {
      await openByKeyboard(page)
      await expect.poll(async () => (await where(page)).itemIndex).toBeGreaterThanOrEqual(0)
      await page.keyboard.press('Shift+Tab')
      await expect.poll(async () => (await where(page)).isClose, 'Close is one Shift+Tab before the first item').toBe(true)
    })

    test('ArrowDown moves to the next item, never Close', async () => {
      await openByKeyboard(page)
      await settle(page)
      const { first, count } = await usableRange(page)
      test.skip(count < 2, `${t.name}'s More has one item, so there is no next item to move to`)
      await expect.poll(async () => (await where(page)).itemIndex).toBe(first)
      // A select row (the Palette's Colour system) opens its own list on ArrowDown, so step from the last item back
      // with ArrowUp there; every other tool steps forward from the first.
      const ownsKeys = await page.evaluate(() => !!document.activeElement.getAttribute('aria-haspopup'))
      if (ownsKeys) {
        await page.keyboard.press('End')
        const { last } = await usableRange(page)
        await expect.poll(async () => (await where(page)).itemIndex).toBe(last)
        await page.keyboard.press('ArrowUp')
        await expect.poll(async () => (await where(page)).itemIndex, 'ArrowUp went to an earlier item').toBeLessThan(last)
      } else {
        await page.keyboard.press('ArrowDown')
        await expect.poll(async () => (await where(page)).itemIndex, 'ArrowDown went to a later item').toBeGreaterThan(first)
      }
      expect((await where(page)).isClose, 'arrows never land on Close').toBe(false)
    })

    test('ArrowDown from the last item wraps to the first, never Close', async () => {
      await openByKeyboard(page)
      await settle(page)
      const { first, last, count } = await usableRange(page)
      test.skip(count < 2, 'one item only')
      await page.keyboard.press('End')
      await expect.poll(async () => (await where(page)).itemIndex).toBe(last)
      await page.keyboard.press('ArrowDown')
      await expect.poll(async () => (await where(page)).itemIndex, 'ArrowDown wrapped to the first item').toBe(first)
      expect((await where(page)).isClose).toBe(false)
    })

    test('ArrowUp from the first item wraps to the last, never Close', async () => {
      await openByKeyboard(page)
      await settle(page)
      const { first, last, count } = await usableRange(page)
      test.skip(count < 2, 'one item only')
      await expect.poll(async () => (await where(page)).itemIndex).toBe(first)
      await page.keyboard.press('ArrowUp')
      await expect.poll(async () => (await where(page)).itemIndex, 'ArrowUp wrapped to the last item').toBe(last)
      expect((await where(page)).isClose).toBe(false)
    })

    test('Home and End land on the first and last item', async () => {
      await openByKeyboard(page)
      const { first, last } = await usableRange(page)
      await expect.poll(async () => (await where(page)).itemIndex).toBe(first)
      await page.keyboard.press('End')
      await expect.poll(async () => (await where(page)).itemIndex, 'End goes to the last item').toBe(last)
      expect((await where(page)).isClose).toBe(false)
      await page.keyboard.press('Home')
      await expect.poll(async () => (await where(page)).itemIndex, 'Home goes to the first item').toBe(first)
      expect((await where(page)).isClose).toBe(false)
    })

    test('Tab from the last item reaches Close', async () => {
      await openByKeyboard(page)
      const { last } = await usableRange(page)
      await page.keyboard.press('End')
      await expect.poll(async () => (await where(page)).itemIndex).toBe(last)
      await page.keyboard.press('Tab')
      await expect.poll(async () => (await where(page)).isClose, 'Close is the next Tab stop after the last item').toBe(true)
    })

    test('an arrow pressed on Close enters at the first or last item', async () => {
      await openByKeyboard(page)
      await settle(page)
      const { first, last } = await usableRange(page)
      await expect.poll(async () => (await where(page)).itemIndex).toBe(first)
      await page.keyboard.press('Shift+Tab')
      await expect.poll(async () => (await where(page)).isClose).toBe(true)
      await page.keyboard.press('ArrowDown')
      await expect.poll(async () => (await where(page)).itemIndex, 'ArrowDown from Close enters at the first item').toBe(first)
      await page.keyboard.press('Shift+Tab')
      await expect.poll(async () => (await where(page)).isClose).toBe(true)
      await page.keyboard.press('ArrowUp')
      await expect.poll(async () => (await where(page)).itemIndex, 'ArrowUp from Close enters at the last item').toBe(last)
    })

    test('a tap open leaves focus on the first item with no focus ring', async () => {
      await openByPointer(page, true)
      const { first } = await usableRange(page)
      await expect.poll(async () => (await where(page)).itemIndex, 'focus is still on the first item').toBe(first)
      const r = await ring(page)
      expect(r.focusedCount, 'only one element is focused').toBe(1)
      expect(r.visible || !r.outlineNone, `no ring after a tap (focus-visible ${r.visible}, outline none ${r.outlineNone})`).toBe(false)
    })

    test('ArrowDown reaches every row once and never Close', async () => {
      await openByKeyboard(page)
      const { total, visited } = await lapByArrow(page)
      if (t.name === 'Palette Builder') expect(total, 'the Palette panel has nine rows').toBe(9)
      expect([...visited].sort((a, b) => a - b), 'each stop visited exactly once').toEqual([...Array(total).keys()])
    })

    test('a tap open fires one focus event, on the first item', async () => {
      await countFocusIn(page)
      await openByPointer(page, true)
      const { first } = await usableRange(page)
      const fin = await page.evaluate(() => window.__fin)
      expect(fin.length, `focus events in the panel: ${JSON.stringify(fin)}`).toBe(1)
      expect((await where(page)).itemIndex).toBe(first)
    })

    test('a keyboard open keeps the focus ring', async () => {
      await openByKeyboard(page)
      await settle(page)
      const { first } = await usableRange(page)
      await expect.poll(async () => (await where(page)).itemIndex).toBe(first)
      const r = await ring(page)
      expect(r.visible, 'focus-visible matches after a keyboard open').toBe(true)
      expect(r.focusedCount, 'only one element is focused').toBe(1)
    })

    test('Escape returns focus to More', async () => {
      const more = await openByKeyboard(page)
      await page.keyboard.press('Escape')
      await expect(page.locator('.tl-sheet')).toBeHidden()
      await expect(more, 'focus is back on More').toBeFocused()
    })

    test('the Close button returns focus to More', async () => {
      const more = await openByKeyboard(page)
      await page.locator('.tl-sheet-x').click()
      await expect(page.locator('.tl-sheet')).toBeHidden()
      await expect(more, 'focus is back on More').toBeFocused()
    })
  })
}

test.describe('More popover at 1440', () => {
  for (const t of TOOLS) {
    test(`${t.name}: Enter lands on the first item, Escape returns focus to More`, async ({ browser }) => {
      const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
      const page = await ctx.newPage()
      watch(page, `a keyboard user opening More on ${t.name} at 1440`)
      await go(page, t.url)
      const more = page.locator('.tl-more-btn:visible').first()
      test.skip(await more.count() === 0, `${t.name} has no More at 1440 (everything fits on the row)`)
      await more.focus()
      await page.keyboard.press('Enter')
      await expect(page.locator('.tl-pop')).toBeVisible()
      const first = await firstUsable(page)
      await expect.poll(async () => (await where(page)).itemIndex, 'focus is on the first usable item').toBe(first)
      await page.keyboard.press('Escape')
      await expect(page.locator('.tl-pop')).toBeHidden()
      await expect(more, 'focus is back on More').toBeFocused()
      await ctx.close()
    })
  }

  for (const t of TOOLS) {
    test(`${t.name}: Home and End land on the first and last item`, async ({ browser }) => {
      const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
      const page = await ctx.newPage()
      watch(page, `a keyboard user walking More on ${t.name} at 1440`)
      await go(page, t.url)
      const more = page.locator('.tl-more-btn:visible').first()
      test.skip(await more.count() === 0, `${t.name} has no More at 1440`)
      await more.focus()
      await page.keyboard.press('Enter')
      await expect(page.locator('.tl-pop')).toBeVisible()
      const { first, last } = await usableRange(page)
      await expect.poll(async () => (await where(page)).itemIndex).toBe(first)
      await page.keyboard.press('End')
      await expect.poll(async () => (await where(page)).itemIndex, 'End goes to the last item').toBe(last)
      await page.keyboard.press('Home')
      await expect.poll(async () => (await where(page)).itemIndex, 'Home goes to the first item').toBe(first)
      await ctx.close()
    })

    test(`${t.name}: ArrowDown reaches every row once and never Close`, async ({ browser }) => {
      const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
      const page = await ctx.newPage()
      watch(page, `a keyboard user stepping through More on ${t.name} at 1440`)
      await go(page, t.url)
      const more = page.locator('.tl-more-btn:visible').first()
      test.skip(await more.count() === 0, `${t.name} has no More at 1440`)
      await more.focus()
      await page.keyboard.press('Enter')
      await expect(page.locator('.tl-pop')).toBeVisible()
      await settle(page)
      const { total, visited } = await lapByArrow(page)
      expect([...visited].sort((a, b) => a - b), 'each stop visited exactly once').toEqual([...Array(total).keys()])
      await ctx.close()
    })

    test(`${t.name}: a click open fires one focus event, on the first item`, async ({ browser }) => {
      const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
      const page = await ctx.newPage()
      watch(page, `a mouse user opening More on ${t.name} at 1440`)
      await go(page, t.url)
      test.skip(await page.locator('.tl-more-btn:visible').count() === 0, `${t.name} has no More at 1440`)
      await countFocusIn(page)
      await openByPointer(page, false)
      const { first } = await usableRange(page)
      const fin = await page.evaluate(() => window.__fin)
      expect(fin.length, `focus events in the panel: ${JSON.stringify(fin)}`).toBe(1)
      expect((await where(page)).itemIndex).toBe(first)
      await ctx.close()
    })

    test(`${t.name}: a click open shows no focus ring, a keyboard open does`, async ({ browser }) => {
      const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
      const page = await ctx.newPage()
      watch(page, `a mouse user opening More on ${t.name} at 1440`)
      await go(page, t.url)
      const more = page.locator('.tl-more-btn:visible').first()
      test.skip(await more.count() === 0, `${t.name} has no More at 1440`)
      await openByPointer(page, false)
      await expect(page.locator('.tl-pop')).toBeVisible()
      const { first } = await usableRange(page)
      await expect.poll(async () => (await where(page)).itemIndex, 'focus is still on the first item').toBe(first)
      const r = await ring(page)
      expect(r.focusedCount, 'only one element is focused').toBe(1)
      expect(r.visible || !r.outlineNone, `no ring after a click (focus-visible ${r.visible}, outline none ${r.outlineNone})`).toBe(false)
      await page.keyboard.press('Escape')
      await expect(page.locator('.tl-pop')).toBeHidden()
      await more.focus()
      await page.keyboard.press('Enter')
      await expect(page.locator('.tl-pop')).toBeVisible()
      await settle(page)
      await expect.poll(async () => (await where(page)).itemIndex).toBe(first)
      expect((await ring(page)).visible, 'focus-visible matches after a keyboard open').toBe(true)
      await ctx.close()
    })
  }

  test('clicking outside closes the popover', async ({ browser }) => {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
    const page = await ctx.newPage()
    watch(page, 'a mouse user dismissing More at 1440')
    await go(page, '/create/palette')
    const more = page.locator('.tl-more-btn:visible').first()
    test.skip(await more.count() === 0, 'no More at 1440')
    await more.click()
    await expect(page.locator('.tl-pop')).toBeVisible()
    await page.mouse.click(5, 450)
    await expect(page.locator('.tl-pop')).toBeHidden()
    // What happens to focus is reported, not pinned: see the run notes.
    console.log('focus after outside click:', JSON.stringify(await where(page)))
    await ctx.close()
  })
})
