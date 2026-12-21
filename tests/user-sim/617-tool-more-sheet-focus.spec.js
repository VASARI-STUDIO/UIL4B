// A TOOL'S MORE MENU OPENS WITH FOCUS ON ITS FIRST USABLE ITEM, NOT ON CLOSE.
//
// On a phone More is a bottom sheet with a Close (X) button in its header. Focus used to land on that X, so a
// keyboard or switch user had to Tab past it every time. Now Enter on More puts focus on the first enabled
// [data-tl-menu-item] row (or the first enabled control inside a custom one). Desktop lands on the first item
// too. Close is still one Shift+Tab away, ArrowDown walks the items, and Escape or Close hands focus back to
// the More button.
//
//   1. At 390 touch, on the Contrast checker, Font Gallery, Type Scale and the Palette Builder: Enter on More
//      focuses the first menu item (or something inside it), Shift+Tab reaches Close, ArrowDown moves on to the
//      next item, Escape and the Close button both return focus to More.
//   2. At 1440: Enter on More lands on the first item and Escape returns focus to More. Clicking outside
//      closes the popover (and, being a pointer dismissal, is not asserted to move focus).
//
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
const itemCount = (page) => page.evaluate(() => document.querySelectorAll('[role="dialog"][aria-label] [data-tl-menu-item]').length)

async function openByKeyboard(page) {
  const more = page.locator('.tl-more-btn:visible').first()
  await expect(more, 'More is on the toolbar').toBeVisible()
  await more.focus()
  await page.keyboard.press('Enter')
  await expect(more).toHaveAttribute('aria-expanded', 'true')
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

    test('ArrowDown moves to the next item', async () => {
      await openByKeyboard(page)
      test.skip(await itemCount(page) < 2, `${t.name}'s More has one item, so there is no next item to move to`)
      await expect.poll(async () => (await where(page)).itemIndex).toBeGreaterThanOrEqual(0)
      const before = (await where(page)).itemIndex
      await page.keyboard.press('ArrowDown')
      await expect.poll(async () => (await where(page)).itemIndex, 'ArrowDown went to a later item').toBeGreaterThan(before)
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
