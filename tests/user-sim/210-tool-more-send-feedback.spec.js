// SENDING FEEDBACK FROM INSIDE A TOOL.
//
// Every tool toolbar's More menu ends with "Send feedback" (Type Scale's holds
// only its own actions; see its section below). The row opens the app's one
// feedback dialog, filled in with the page and tool the person is on, and
// closing it gives focus back to the More button. A signed-out sender can leave
// an optional reply address; a signed-in sender cannot (the account's address is
// used). The browser's own copy of what was sent never holds an address.
//
// Checked on four tools, on a touch phone at 390 (bottom sheet) and on a desktop
// at 1440 (popover):
//   - the menu ends with the feedback row, and choosing it opens the dialog on
//     "Feedback" with this page and tool in the attached context;
//   - Escape closes the dialog and focus lands on the More button;
//   - signed out: a mistyped address is named inline and focus goes to the
//     field with nothing sent; no address sends and says it is one-way; a
//     valid address sends and says a reply can reach it;
//   - signed in: no address field; the request carries the account address, the
//     chosen area and severity;
//   - vs-feedback holds no address afterwards, including one written by an older
//     build.
//
// Further down (the second half of the file):
//   - More is always on the row. Below 768px it is a square (36px, 44px on a
//     coarse pointer, label gone); from 768px it keeps its label;
//   - below 768px the primary action is in the bottom dock, `[data-tl-dock]`
//     (spec 220), and More still ends in Send feedback: the open dialog covers
//     the dock, and closing it brings the dock back. Tools without a dock
//     (File Converter) and the 1440 desktop have none. Type Scale's dock is its
//     own and has no Send feedback to cover;
//   - the dialog's right-click tip (`.fb-cap-tip`) is absent on a coarse pointer
//     and present with a mouse, at the same 390px width;
//   - the Icon and Emoji libraries have no More menu, so a `.lib-feedback` text
//     button in the masthead opens the same dialog with the route as context
//     (390 touch and 1440).
//
// /api/support is ALWAYS intercepted; nothing here reaches a real endpoint.
//
// MUTATIONS this file was seen to fail under (one each, restored after):
//   src/utils/analytics.js  delete `feedback.forEach(f => { delete f.email })`
//        fails the "browser copy" checks in the signed-out test at both widths.
//   src/components/tool/ToolLayout.jsx  remove the `data-tl-menu-item="feedback"`
//        row            fails every test in this file.
//   src/pages/IconEmojiLibrary.jsx  remove the `.lib-feedback` button
//        fails the four library tests and the keyboard one.
//   src/components/FeedbackModal.jsx  drop `&& !coarsePointer` from the tip
//        fails "the right-click tip is left out at 390 touch".
//   src/styles/pages/tool-layout.css  delete the `.tl-more-btn { width: 36px }`
//        square rule   fails "More is a 36px square" at 600 and 767.
import { test, expect } from './base.js'
import { go, watch, signIn, chooseMenuOption } from './helpers.js'

const VIEWS = [
  { name: '390 touch', phone: true, context: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true } },
  { name: '1440 desktop', phone: false, context: { viewport: { width: 1440, height: 900 } } },
]

const TOOLS = [
  { id: 'palette', route: '/create/palette', label: 'Palette' },
  { id: 'gradient', route: '/create/gradient', label: 'Gradient' },
  { id: 'tint', route: '/create/tint', label: 'Tint' },
  { id: 'converter', route: '/create/file-converter', label: 'File Converter' },
]

// Type Scale's toolbar is the type tools' shared bar: its More holds the project
// chip (when it has to fold), Reset scale, Copy font import and, from 768, the
// specimen ground. It has no Send feedback row, so it stays out of TOOLS.
const TYPE_SCALE = { id: 'type scale', route: '/create/type-scale', label: 'Type Scale' }

const OLD_ENTRY = { id: 'old-1', type: 'bug', subject: 'Older', message: 'Written by an older build.', email: 'older.sender@example.com', status: 'new' }

/** Record every POST to /api/support and answer it ok. Returns the ledger. */
async function interceptSupport(page) {
  const seen = []
  await page.route('**/api/support', (route) => {
    seen.push(JSON.parse(route.request().postData() || '{}'))
    return route.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true}' })
  })
  return seen
}

const dialog = (page) => page.locator('.fb-modal')

/** Press with a tap on the touch phone and a click on the desktop. */
const press = (view, locator) => (view.phone ? locator.tap() : locator.click())

async function newPage(browser, view, persona) {
  const ctx = await browser.newContext(view.context)
  const page = await ctx.newPage()
  watch(page, persona)
  return { ctx, page }
}

// Palette, Tint and Gradient have their own bars: their More and menu rows are not the shared tool toolbar's.
const OWN_BAR = {
  '/create/palette': (page) => page.locator('.pal-bar'),
  '/create/tint': (page) => page.getByRole('group', { name: 'Tint actions' }),
  '/create/gradient': (page) => page.getByRole('toolbar', { name: 'Gradient' }),
}
const moreButton = (page, route) => (OWN_BAR[route]
  ? OWN_BAR[route](page).getByRole('button', { name: /^More( tools)?$/ })
  : page.locator('.tl-more-btn').first())
const feedbackRow = (page) => page.locator('[data-tl-menu-item="feedback"]').or(page.getByRole('menuitem', { name: 'Send feedback', exact: true }))

/** More -> Send feedback, the way a person does it. */
async function sendFeedbackFromMore(page, view, route) {
  await press(view, moreButton(page, route))
  const row = feedbackRow(page)
  await expect(row).toBeVisible()
  await press(view, row)
  await expect(dialog(page)).toBeVisible()
}

for (const view of VIEWS) {
  for (const tool of TOOLS) {
    test.describe(`${tool.id} at ${view.name}`, () => {
      test('More ends with Send feedback, which opens the dialog for this tool; Escape returns focus to More', async ({ browser }) => {
        const { ctx, page } = await newPage(browser, view, `someone on the ${tool.id} tool who wants to say something`)
        await go(page, tool.route)

        await press(view, moreButton(page, tool.route))
        const row = feedbackRow(page)
        await expect(row).toBeVisible()
        await expect(row).toContainText('Send feedback')
        // On a phone Palette's Cancel sits under the card, so it is not one of the menu's rows.
        if (['tint', 'gradient', 'palette'].includes(tool.id)) await expect((tool.id === 'palette' ? page.locator('.pal-menu .pal-mi') : page.getByRole('menu').getByRole('menuitem')).last(), 'the feedback row is the last thing in the menu').toHaveText('Send feedback')
        else await expect(page.locator('.tl-menu-list > :last-child'), 'the feedback row is the last thing in the menu').toHaveAttribute('data-tl-menu-item', 'feedback')
        if (view.phone) {
          // Polled: the phone sheet is still scaling up when the row first shows.
          await expect.poll(async () => (await row.boundingBox()).height, { message: 'a touch target of at least 44px' }).toBeGreaterThanOrEqual(44)
        }

        await press(view, row)
        await expect(dialog(page)).toBeVisible()
        await expect(feedbackRow(page), 'the menu closed behind the dialog').toHaveCount(0)
        await expect(dialog(page).locator('.fb-type.on')).toContainText('General')
        const context = dialog(page).locator('.fb-cap-row')
        await expect(context.filter({ hasText: 'Page you were on' })).toContainText(tool.route)
        await expect(context.filter({ hasText: 'Tool' }).first()).toContainText(tool.label)
        expect(await page.evaluate(() => document.querySelector('.fb-modal').contains(document.activeElement)), 'focus moved into the dialog').toBe(true)

        // Viewport-only capture of the open dialog, kept with the test result.
        await test.info().attach(`dialog-${tool.id}-${view.name}`, { body: await page.screenshot(), contentType: 'image/png' })

        await page.keyboard.press('Escape')
        await expect(dialog(page)).toHaveCount(0)
        await expect(moreButton(page, tool.route), 'focus returns to the More button').toBeFocused()
        await ctx.close()
      })

      test('signed out: a mistyped address is named inline, no address says one-way, a good one says a reply can reach it', async ({ browser }) => {
        const { ctx, page } = await newPage(browser, view, `a signed-out visitor sending feedback from ${tool.id}`)
        await page.addInitScript((old) => {
          if (!localStorage.getItem('vs-feedback')) localStorage.setItem('vs-feedback', JSON.stringify([old]))
        }, OLD_ENTRY)
        const seen = await interceptSupport(page)
        await go(page, tool.route)
        await sendFeedbackFromMore(page, view, tool.route)

        const contact = page.locator('#fb-contact')
        const message = page.locator('#fb-message')
        await expect(contact).toBeVisible()

        // A mistyped address: named on the field, focus goes there, nothing is sent.
        await message.fill(`Typed on ${tool.id}.`)
        await contact.fill('bob@')
        await dialog(page).getByRole('button', { name: 'Submit' }).click()
        const error = page.locator('#fb-contact-error')
        await expect(error).toBeVisible()
        await expect(error).toHaveAttribute('role', 'alert')
        await expect(contact).toHaveAttribute('aria-invalid', 'true')
        await expect(contact).toHaveAttribute('aria-describedby', 'fb-contact-error')
        await expect(contact, 'focus moves to the field that needs fixing').toBeFocused()
        expect(seen, 'nothing is sent with a bad address').toHaveLength(0)

        // Clearing the field sends without one, and the success screen says so.
        await contact.fill('')
        await dialog(page).getByRole('button', { name: 'Submit' }).click()
        await expect(page.locator('.fb-success-reply')).toContainText('one-way')
        await expect.poll(() => seen.length, { message: 'the first feedback never reached the support route' }).toBe(1)
        expect(seen[0].email).toBe('')
        expect(seen[0].message).toContain(tool.route)
        await dialog(page).locator('.fb-success-actions').getByRole('button', { name: 'Close', exact: true }).click()
        await expect(dialog(page)).toHaveCount(0)

        // Opened again, the field starts empty; a valid address is sent and named.
        await sendFeedbackFromMore(page, view, tool.route)
        await expect(contact, 'the last address is not carried to the next dialog').toHaveValue('')
        await message.fill(`Second note on ${tool.id}.`)
        await contact.fill('reply.me@example.com')
        await dialog(page).getByRole('button', { name: 'Submit' }).click()
        await expect(page.locator('.fb-success-reply')).toContainText('reply.me@example.com')
        // The success screen can draw before the request reaches the route handler.
        await expect.poll(() => seen.length, { message: 'the second feedback never reached the support route' }).toBe(2)
        expect(seen[1].email).toBe('reply.me@example.com')

        // The browser's copy keeps the messages and no address, old entry included.
        const raw = await page.evaluate(() => localStorage.getItem('vs-feedback'))
        const stored = JSON.parse(raw)
        expect(stored.length, 'the older entry and the two just sent').toBe(3)
        expect(stored.some((f) => 'email' in f), 'an entry still carries an email field').toBe(false)
        expect(raw).not.toContain('reply.me@example.com')
        expect(raw).not.toContain('older.sender@example.com')
        expect(stored.find((f) => f.id === 'old-1').message, 'the older entry is kept, only its address goes').toBe(OLD_ENTRY.message)
        await ctx.close()
      })

      test('signed in: no address field; the request carries the account, area and severity; the browser copy has no address', async ({ browser }) => {
        const { ctx, page } = await newPage(browser, view, `a signed-in user reporting a bug from ${tool.id}`)
        const seen = await interceptSupport(page)
        const account = await signIn(page)
        await go(page, tool.route)
        await sendFeedbackFromMore(page, view, tool.route)

        await expect(page.locator('#fb-contact')).toHaveCount(0)
        await expect(dialog(page).locator('.fb-sending-as')).toContainText(account.email)

        await dialog(page).locator('.fb-type', { hasText: 'Bug' }).click()
        await chooseMenuOption(page, page.locator('#fb-category'), { label: 'Icons' })
        await chooseMenuOption(page, page.locator('#fb-severity'), { label: 'Major — feature broken' })
        await page.locator('#fb-message').fill(`Something broke on ${tool.id}.`)
        await dialog(page).getByRole('button', { name: 'Submit' }).click()

        await expect(page.locator('.fb-success-reply')).toContainText(account.email)
        expect(seen).toHaveLength(1)
        expect(seen[0]).toMatchObject({ type: 'bug', category: 'Icons', severity: 'Major — feature broken', email: account.email, source: 'inline' })
        expect(seen[0].message).toContain(tool.route)

        const raw = await page.evaluate(() => localStorage.getItem('vs-feedback'))
        const stored = JSON.parse(raw)
        expect(stored).toHaveLength(1)
        expect(stored[0].message).toContain(`Something broke on ${tool.id}.`)
        expect('email' in stored[0]).toBe(false)
        expect(raw).not.toContain(account.email)
        await ctx.close()
      })
    })
  }
}

// ── The More button below 768px, and the dock ───────────────────────────────
// More is always on the row (it holds "Send feedback"). Below 768px its label is
// gone, so it is a square like the back arrow: 36px, and 44px on a coarse pointer.
// From 768px it keeps its label and is wider than it is tall.

const TOUCH = (width) => ({ viewport: { width, height: 844 }, hasTouch: true, isMobile: true })
const MOUSE = (width) => ({ viewport: { width, height: 900 } })

const SQUARE = [
  { name: '390 touch', context: TOUCH(390), side: 44 },
  { name: '320 touch', context: TOUCH(320), side: 44 },
  { name: '600 mouse', context: MOUSE(600), side: 36 },
  { name: '767 mouse', context: MOUSE(767), side: 36 },
]

for (const sq of SQUARE) {
  // Type Scale joins on a touch screen. With a mouse at 600 and 767 its two
  // folding actions fit on the row, so it has no More to measure.
  for (const tool of sq.context.hasTouch ? [...TOOLS, TYPE_SCALE] : TOOLS) {
    test(`${tool.id}: More is a ${tool.id === 'palette' ? 44 : sq.side}px square at ${sq.name}`, async ({ browser }) => {
      const ctx = await browser.newContext(sq.context)
      const page = await ctx.newPage()
      watch(page, `someone on the ${tool.id} tool at ${sq.name}`)
      await go(page, tool.route)
      const more = moreButton(page, tool.route)
      await expect(more).toBeVisible()
      const b = await more.boundingBox()
      // Palette's, Tint's and Gradient's own bars draw it at 44 whatever the pointer.
      const side = ['tint', 'gradient', 'palette'].includes(tool.id) ? 44 : sq.side
      expect([Math.round(b.width), Math.round(b.height)], 'More is a square').toEqual([side, side])
      await expect(more.locator('.tl-btn-label--collapse'), 'its label is gone below 768px').toBeHidden()
      if (tool.id === 'gradient' || tool.id === 'palette') await expect(more, 'an icon only').toHaveText('')
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), 'the page scrolls sideways').toBeLessThanOrEqual(0)
      await ctx.close()
    })
  }
}

for (const width of [768, 1440]) {
  test(`Tint: More is a square named More at ${width}`, async ({ browser }) => {
    const ctx = await browser.newContext(MOUSE(width))
    const page = await ctx.newPage()
    watch(page, `someone on a ${width}px desktop`)
    await go(page, '/create/tint')
    const b = await moreButton(page, '/create/tint').boundingBox()
    expect(Math.round(b.width), 'a square icon button').toBe(Math.round(b.height))
    expect(b.width).toBeGreaterThanOrEqual(34)
    await ctx.close()
  })
}

// The dock tools: the primary lives in the dock, More stays on the row. (Type Scale
// has a dock too, but its More has no feedback row; spec 220 covers its dock.)
const DOCK_TOOLS = TOOLS.filter((t) => ['palette', 'gradient'].includes(t.id))
const NO_DOCK_TOOLS = TOOLS.filter((t) => ['converter'].includes(t.id))

for (const tool of DOCK_TOOLS) {
  test(`${tool.id}: with the primary in the dock, More still ends in Send feedback; the dialog covers the dock and closing it brings the dock back`, async ({ browser }) => {
    const view = VIEWS[0]
    const { ctx, page } = await newPage(browser, view, `someone on the ${tool.id} tool on a phone`)
    await go(page, tool.route)
    // Gradient and Palette have their own bottom row and top row; the others use the shared dock and toolbar.
    const own = tool.id === 'gradient'
    const palette = tool.id === 'palette'
    const dockSelector = own ? '.grd-modes' : palette ? '.pal-foot' : '[data-tl-dock]'
    const dock = page.locator(dockSelector)
    await expect(dock, 'the primary has moved to the dock').toBeVisible()
    await expect(own ? page.locator('.grd-pbar').getByRole('button', { name: /^Copy/ }) : page.locator(palette ? '.pal-bar .plb-save' : '[data-tool-toolbar] .tl-primary'), 'and is not also on the toolbar').toHaveCount(0)
    await expect(moreButton(page, tool.route), 'More is on the toolbar all the same').toBeVisible()

    await sendFeedbackFromMore(page, view, tool.route)
    const underDialog = () => page.evaluate(([dockSel, buttonSel]) => {
      const button = document.querySelector(buttonSel)
      if (!button) return 'no dock button'
      const r = button.getBoundingClientRect()
      const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)
      return hit && !hit.closest(dockSel) ? 'covered' : 'reachable'
    }, [dockSelector, own ? '.grd-modes .grd-dock-copy' : `${dockSelector} button`])
    expect(await underDialog(), 'a tap on the dock button under the open dialog').toBe('covered')

    await page.keyboard.press('Escape')
    await expect(dialog(page)).toHaveCount(0)
    await expect(moreButton(page, tool.route)).toBeFocused()
    await expect(dock).toBeVisible()
    expect(await underDialog(), 'the dock button works again once the dialog is closed').toBe('reachable')
    await ctx.close()
  })
}

// Tint keeps Copy or save in its own bottom bar on a phone.
test('tint: the feedback dialog covers the bottom bar, and closing it gives the bar back', async ({ browser }) => {
  const view = VIEWS[0]
  const { ctx, page } = await newPage(browser, view, 'someone on the tint tool on a phone')
  await go(page, '/create/tint')
  const copy = page.getByRole('button', { name: 'Copy or save' })
  await expect(copy).toBeVisible()
  const underDialog = () => copy.evaluate((button) => {
    const r = button.getBoundingClientRect()
    return button.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)) ? 'reachable' : 'covered'
  })
  await sendFeedbackFromMore(page, view, '/create/tint')
  expect(await underDialog(), 'a tap on Copy or save under the open dialog').toBe('covered')
  await page.keyboard.press('Escape')
  await expect(dialog(page)).toHaveCount(0)
  await expect(moreButton(page, '/create/tint')).toBeFocused()
  expect(await underDialog()).toBe('reachable')
  await ctx.close()
})

for (const tool of NO_DOCK_TOOLS) {
  test(`${tool.id}: no [data-tl-dock] on a phone, More still ends in Send feedback`, async ({ browser }) => {
    const view = VIEWS[0]
    const { ctx, page } = await newPage(browser, view, `someone on the ${tool.id} tool on a phone`)
    await go(page, tool.route)
    await expect(page.locator('[data-tl-dock]')).toHaveCount(0)
    await sendFeedbackFromMore(page, view, tool.route)
    await expect(dialog(page).locator('.fb-cap-row').filter({ hasText: 'Page you were on' })).toContainText(tool.route)
    await ctx.close()
  })
}

for (const tool of TOOLS) {
  test(`${tool.id}: no dock at 1440, and More still ends in Send feedback`, async ({ browser }) => {
    const view = VIEWS[1]
    const { ctx, page } = await newPage(browser, view, `someone on the ${tool.id} tool on a desktop`)
    await go(page, tool.route)
    await expect(page.locator('[data-tl-dock], .grd-modes, .pal-foot')).toHaveCount(0)
    await sendFeedbackFromMore(page, view, tool.route)
    await ctx.close()
  })
}

// ── Type Scale's More has no Send feedback ──────────────────────────────────
// Its More holds Reset scale and Copy font import (and the specimen ground from
// 768) and stops there. At 1440 both fit on the row, so there is no More at all.
// Reset scale is the positive control: the menu is open and has its rows, so the
// missing feedback row is a fact about the menu and not a menu that never opened.

const TYPE_SCALE_MORE = [
  { name: '390 touch', phone: true, context: TOUCH(390) },
  { name: '768 mouse', phone: false, context: MOUSE(768) },
]

for (const c of TYPE_SCALE_MORE) {
  test(`type scale at ${c.name}: More holds Reset scale and Copy font import, with no Send feedback`, async ({ browser }) => {
    const { ctx, page } = await newPage(browser, c, 'someone on the type scale tool looking in More')
    await go(page, TYPE_SCALE.route)
    await press(c, page.locator('.tl-more-btn').first())

    const reset = page.locator('[data-tl-menu-item="reset"]')
    await expect(reset).toContainText('Reset scale')
    await expect(page.locator('[data-tl-menu-item="import"]')).toContainText('Copy font import')
    await expect(page.locator('[data-tl-menu-item="feedback"]'), 'a Send feedback row').toHaveCount(0)
    await expect(page.locator('.tl-menu-list')).not.toContainText('Send feedback')
    if (c.phone) {
      for (const item of ['reset', 'import']) {
        const box = await page.locator(`[data-tl-menu-item="${item}"]`).boundingBox()
        expect(box.height, `${item} is a touch target of at least 44px`).toBeGreaterThanOrEqual(44)
      }
    }
    await ctx.close()
  })
}

test('type scale at 1440: Reset scale and Copy font import sit on the row, with no More button', async ({ browser }) => {
  const view = VIEWS[1]
  const { ctx, page } = await newPage(browser, view, 'someone on the type scale tool on a desktop')
  await go(page, TYPE_SCALE.route)
  const bar = page.locator('[data-tool-toolbar]')
  await expect(bar.getByRole('button', { name: 'Reset scale' })).toBeVisible()
  await expect(bar.getByRole('button', { name: 'Copy font import' })).toBeVisible()
  await expect(page.locator('.tl-more-btn'), 'nothing folds, so there is no More').toHaveCount(0)
  await ctx.close()
})

// ── The right-click tip is for a mouse ──────────────────────────────────────
// The dialog's "right-click ..." tip (.fb-cap-tip) names a gesture a touch screen
// does not have, so it is left out on a coarse primary pointer (the markup is
// absent, not hidden). A narrow window with a mouse still shows it: it is the
// pointer, not the width.

const TIP_CASES = [
  { name: '390 touch', phone: true, context: TOUCH(390), tip: false },
  { name: '390 with a mouse', phone: false, context: MOUSE(390), tip: true },
  { name: '1440 with a mouse', phone: false, context: MOUSE(1440), tip: true },
]

for (const c of TIP_CASES) {
  test(`the right-click tip is ${c.tip ? 'shown' : 'left out'} at ${c.name}`, async ({ browser }) => {
    const { ctx, page } = await newPage(browser, c, 'someone opening feedback from a tool')
    await go(page, '/create/tint')
    // POSITIVE CONTROL: the context has the pointer it claims.
    expect(await page.evaluate(() => matchMedia('(pointer: coarse)').matches), 'pointer: coarse').toBe(c.phone)
    await sendFeedbackFromMore(page, c, '/create/tint')
    await expect(dialog(page).locator('.fb-cap-row').first(), 'the context list itself is there').toBeVisible()
    if (c.tip) await expect(dialog(page).locator('.fb-cap-tip')).toBeVisible()
    else await expect(dialog(page).locator('.fb-cap-tip')).toHaveCount(0)
    await ctx.close()
  })
}

// ── Send feedback on the Icon and Emoji libraries ───────────────────────────
// These routes are chromeless: no More menu and no floating Feedback button. A
// quiet text button in the masthead's status line opens the same dialog, with the
// route as its context.

const LIBRARIES = [
  { route: '/create/icons', label: 'icons' },
  { route: '/create/emoji', label: 'emoji' },
]

for (const view of VIEWS) {
  for (const lib of LIBRARIES) {
    test(`${lib.label} library at ${view.name}: "Send feedback" opens the dialog with this route`, async ({ browser }) => {
      const { ctx, page } = await newPage(browser, view, `someone in the ${lib.label} library who wants to say something`)
      const seen = await interceptSupport(page)
      await go(page, lib.route)
      const button = page.locator('.lib-feedback')
      await expect(button).toBeVisible()
      await expect(button).toHaveText('Send feedback')
      if (view.phone) {
        const b = await button.boundingBox()
        expect(b.height, 'a touch target of at least 44px').toBeGreaterThanOrEqual(44)
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), 'the page scrolls sideways').toBeLessThanOrEqual(0)

      await press(view, button)
      await expect(dialog(page)).toBeVisible()
      await expect(dialog(page).locator('.fb-type.on')).toContainText('General')
      await expect(dialog(page).locator('.fb-cap-row').filter({ hasText: 'Page you were on' })).toContainText(lib.route)
      await test.info().attach(`dialog-${lib.label}-${view.name}`, { body: await page.screenshot(), contentType: 'image/png' })

      // It sends, with the route in the message.
      await page.locator('#fb-message').fill(`Note from the ${lib.label} library.`)
      await dialog(page).getByRole('button', { name: 'Submit' }).click()
      await expect(page.locator('.fb-success-reply')).toBeVisible()
      expect(seen).toHaveLength(1)
      expect(seen[0].message).toContain(lib.route)
      expect(seen[0].source).toBe('inline')
      await ctx.close()
    })
  }
}

test('the library button opens the dialog from the keyboard and Escape returns focus to it', async ({ browser }) => {
  const view = VIEWS[1]
  const { ctx, page } = await newPage(browser, view, 'a keyboard user in the icon library')
  await go(page, '/create/icons')
  const button = page.locator('.lib-feedback')
  await button.focus()
  await page.keyboard.press('Enter')
  await expect(dialog(page)).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(dialog(page)).toHaveCount(0)
  await expect(button).toBeFocused()
  await ctx.close()
})

// The dialog and the /feedback page name the four types the same way, so a
// person never wonders whether "Feature" and "Feature request" are two queues.
// Each name stays on one line in its cell.
for (const view of VIEWS) {
  test(`the dialog's type names are the page's, one line each, at ${view.name}`, async ({ browser }) => {
    const { ctx, page } = await newPage(browser, view, 'someone comparing the dialog with the feedback page')
    await go(page, '/feedback')
    const pageNames = (await page.locator('.fb-page [role="radio"] [id$="-l"]').allTextContents()).map((s) => s.trim()).sort()
    expect(pageNames).toEqual(['Bug report', 'Feature request', 'General', 'Help request'])

    await go(page, '/create/palette')
    await sendFeedbackFromMore(page, view, '/create/palette')
    const cells = dialog(page).locator('.fb-type > span')
    expect((await cells.allTextContents()).map((s) => s.trim()).sort()).toEqual(pageNames)
    const lines = await cells.evaluateAll((els) => els.map((el) => {
      const lh = parseFloat(getComputedStyle(el).lineHeight) || parseFloat(getComputedStyle(el).fontSize) * 1.2
      return [el.textContent.trim(), Math.round(el.getBoundingClientRect().height / lh), el.getBoundingClientRect().width <= el.parentElement.clientWidth]
    }))
    for (const [name, n, fits] of lines) {
      expect(n, `"${name}" wraps to ${n} lines`).toBe(1)
      expect(fits, `"${name}" is wider than its cell`).toBe(true)
    }
    await ctx.close()
  })
}
