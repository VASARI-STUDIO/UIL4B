// THE TOOL TOOLBAR NEVER WRAPS, AND NOTHING ON IT IS LOST.
//
// Toolbars never wrap, on any width, desktop included. When the actions do not fit, ToolToolbar (src/components/tool/ToolLayout.jsx)
// moves them into its overflow — a popover from 768px, a bottom sheet below.
//
// For every tool on the shared layout, from 320 to 1920:
//   1. the toolbar is ONE row — every direct child sits on the same line;
//   2. nothing on it runs past the viewport;
//   3. every action is reachable: either on the row, or listed by name in the
//      overflow once it is opened.
//
// MUTATION: set `flex-wrap: wrap` on `.tl .tl-toolbar` in tool-layout.css and
// remove the `hidden` filter in ToolToolbar — the narrow widths report two
// rows. Or delete the overflow button — the narrow widths report actions that
// cannot be reached.
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'
import { openGradient, saveButton, randomButton, undoButton, redoButton, showTab, stopHexes } from './gradient-controls.js'

// An action's accessible name starts with its label; a disabled one may add a
// reason after it.
const startsWith = (s) => new RegExp('^' + s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))

const WIDTHS = [320, 360, 390, 480, 640, 768, 900, 1024, 1280, 1440, 1920]

// Each tool: its route, and the names of every toolbar action it must offer.
// An action is its name, or { row, menu } when the row's button and the
// overflow's row are named differently. `selects` are listbox triggers that move
// the same way, and `sliders` likewise; `links` are actions drawn as a link on the row (a button once
// they are in the overflow); `menuOnly` actions live in the overflow at every
// width; and `overflow` is what the tool calls its overflow (default "More"; a function
// of the width when the name changes with it). A tool with a `sheet` swaps the overflow
// for a sheet below `sheet.below`: the controls that are off the row are looked for in
// the sheet, opened from its `open` button. `linksFrom` is the width from which the
// links are offered at all (a phone's switcher carries them), and `bareMore(width)`
// names a More that has no Send feedback entry: with every action reached it holds
// only `ids` (and may be absent when `optional`).
const TOOLS = [
  {
    route: '/create/palette',
    title: 'Palette Generator',
    primary: /^Save or share/,
    phoneDock: true,
    overflow: 'Extra tools',
    actions: [
      { row: 'Suggest variations', menu: 'Suggest' },
      // Lower-priority buttons (icon-only below 768px): on the row where there is room, else in Extra tools.
      'Explore palettes and brands',
      'Preview',
      'Undo',
      'Redo',
      'Randomise',
    ],
    selects: ['Colour system', 'Colour vision check'],
    menuOnly: ['Open in Gradient', 'History', 'Reset palette'],
  },
  { route: '/create/contrast', actions: [], primary: /^Copy/, title: 'Contrast Checker', phoneDock: true },
  { route: '/create/tint', actions: [], primary: /^Copy or save/, title: 'Tint', phoneDock: true },
  // Signed out, so Save and Open are not offered here. The page's own Download menu is gone (SPEC 3.1 item 1):
  // Export (the primary) opens the shared dialog and Copy CSS is on the row where it fits, else in More.
  // Reset is in More at every width. On a phone Copy CSS is a 48px icon in the dock beside Export, so
  // it leaves the row (the dock test below checks it is there).
  { route: '/create/semantic-color', actions: ['Copy CSS'], menuOnly: ['Reset'], primary: /^Export/, title: 'Semantic Colour', phoneDock: true, dockedBelow: 768, docked: ['Copy CSS'] },
  // Studio tools. The converter's and the Brand Starter's run actions live
  // with their inputs (the action bar, the brief), so their toolbars have no
  // primary; /seo's three tools are tabs under the toolbar, so its row is the
  // back button and the name.
  { route: '/create/file-converter', title: 'File Converter', actions: ['Open the 3D Model Converter'] },
  { route: '/create/alt-text', title: 'Alt Text Generator', actions: [], primary: /^Add images/, phoneDock: true },
  { route: '/create/auto-builder', title: 'Brand Starter', actions: [] },
  { route: '/create/3d-converter', title: '3D Model Converter', actions: ['For Blender', 'Open a file'] },
  { route: '/seo', title: 'Meta & SERP Inspector', actions: [], minChildren: 2 },
  {
    route: '/create/font-pair',
    actions: [
      { row: 'Swap', menu: 'Swap heading and body' },
      { row: 'Undo', menu: 'Undo the last change' },
      'Build a type scale from this pair',
      'Copy font import',
    ],
    primaryFrom: 768,
    // The phone's More leaves the gallery link out: the bar's switcher goes there.
    links: ['Browse the Font Gallery'],
    linksFrom: 768,
    primary: /^Copy CSS/,
    title: 'Font Pair',
  },
  {
    route: '/create/type-scale',
    // Copy CSS ends the toolbar from 768 (Code and Save to a project are in the
    // tool's own docked bar); under 768 the shell dock holds the scale trigger, Save
    // and Copy CSS. The switcher's Pair link carries the pair, so there is no
    // "Find a pairing" action, and the tool has no Send feedback entry.
    actions: ['Reset scale', 'Copy font import'],
    primary: /^Copy CSS/,
    primaryDockedBelow: 768,
    phoneDock: true,
    // With every action on the row, More holds the project chip or is not there.
    bareMore: () => ({ ids: ['ttb-chip'], optional: true }),
    title: 'Type Scale',
  },
  {
    route: '/create/font-gallery',
    actions: ['All', 'Serif', 'Display'],
    selects: ['Sort families'],
    sliders: ['Specimen size'],
    // Preview text is a field on the row only where the row has room for it (about
    // 1440 and up); below that it is in the overflow ("More filters" at 1024 and up).
    fields: ['Preview text'],
    links: ['Build a font pair'],
    // The phone has no onward link: its switcher goes to Font Pair.
    linksFrom: 768,
    // At 320 and 360 the row is Back and More; the switcher joins it from 390.
    minChildren: 2,
    // Below 1024 the page's own .fg-bar2 holds search and Filters; from 1024 a second toolbar (.fg-row2) holds the filters.
    // A phone's category chips and Filters button sit in the page's own .fg-chiprow.
    secondRow: '.fg-row2, .fg-bar2, .fg-chiprow',
    // Under 1024 the page has a Filters sheet in place of the filter rows. Whatever
    // is off the row must be in the sheet, found by the role and name the sheet gives
    // it (the sheet spells Sort out as pills and Specimen size as a slider called Size,
    // and each category pill carries its family count after the name).
    sheet: {
      below: 1024,
      open: 'Filters',
      reach: {
        All: ['button', /^All \d/],
        Serif: ['button', /^Serif \d/],
        Display: ['button', /^Display \d/],
        'Sort families': ['group', 'Sort'],
        'Specimen size': ['slider', 'Size'],
        'Preview text': ['textbox', 'Preview text'],
      },
    },
    // What the tool calls whatever is left in its overflow at each width.
    overflow: () => 'More',
    // The phone's More holds the Project row, the ground and the View, and no Send feedback.
    bareMore: (width) => (width < 768 ? { ids: ['project', 'ttb-ground', 'view'], optional: false } : null),
    // On a tablet the category pills and the ground switch also fold into More, beside Send feedback.
    menuExtras: (width) => (width >= 768 && width < 1024 ? 2 : 0),
    title: 'Font Gallery',
  },
  { route: '/create/aspect-ratio', actions: ['Swap width and height'], primary: /^Copy size/, title: 'Aspect & Resolution', phoneDock: true },
]

async function readRow(page) {
  return page.locator('[data-tool-toolbar]').first().evaluate((bar) => {
    const kids = [...bar.children].filter((el) => {
      const r = el.getBoundingClientRect()
      return r.width > 0 && r.height > 0 && getComputedStyle(el).position !== 'absolute'
    })
    const tops = kids.map((el) => Math.round(el.getBoundingClientRect().top + el.getBoundingClientRect().height / 2))
    const right = Math.max(...kids.map((el) => el.getBoundingClientRect().right))
    return {
      children: kids.length,
      centres: [...new Set(tops)],
      spread: Math.max(...tops) - Math.min(...tops),
      right: Math.round(right),
      vw: window.innerWidth,
      height: Math.round(bar.getBoundingClientRect().height),
    }
  })
}

for (const tool of TOOLS) {
  test.describe(`${tool.route} · the toolbar is one row at every width`, () => {
    for (const width of WIDTHS) {
      test(`${width}px`, async ({ page }) => {
        watch(page, `someone using ${tool.title} at ${width}px`)
        await page.setViewportSize({ width, height: 900 })
        await go(page, tool.route)
        await expect(page.getByRole('heading', { level: 1, name: tool.title })).toBeAttached()
        const bar = page.locator('[data-tool-toolbar]').first()
        await expect(bar).toBeVisible()
        // Where an action can sit while it is still "on the row": the toolbar, or
        // the tool's own second row when it names one.
        const scope = tool.secondRow ? page.locator(`[data-tool-toolbar], ${tool.secondRow}`) : bar

        const row = await readRow(page)
        // POSITIVE CONTROL: the row really has its parts on it. A phone's row has one
        // part fewer where the primary is in the dock (back and the name remain).
        const primaryInDock = Boolean(tool.phoneDock) && width < 768
        expect(row.children, 'the toolbar rendered its controls').toBeGreaterThanOrEqual(tool.minChildren || (primaryInDock ? 2 : 3))
        expect(row.spread, `${width}px: toolbar children sit on ${row.centres.length} lines`).toBeLessThanOrEqual(2)
        expect(row.right, `${width}px: the toolbar runs ${row.right - row.vw}px past the screen`).toBeLessThanOrEqual(row.vw)
        expect(row.height, `${width}px: the toolbar is ${row.height}px tall — a second row`).toBeLessThan(72)

        // From 360 the tool's name is never cut short: actions leave first.
        if (width >= 360) {
          const name = await bar.locator('.tl-title:not(.sr-only)').evaluateAll((els) => els.map((el) => ({ text: el.textContent.trim(), cut: el.scrollWidth - el.clientWidth })))
          for (const t of name) expect(t.cut, `${width}px: "${t.text}" is truncated`).toBeLessThanOrEqual(0)
        }

        // The primary, where the tool has one, is always on the row from the
        // width the tool names, or in a docked bar where the tool says so: the
        // layout's own dock under 768 (`phoneDock`, a bar fixed to the foot of the
        // screen), or Type Scale's on a phone.
        if (tool.primary && width >= (tool.primaryFrom || 0)) {
          const layoutDock = (Boolean(tool.phoneDock) || tool.route === '/create/type-scale') && width < 768
          const docked = layoutDock || width < (tool.primaryDockedBelow || 0)
          await expect(docked
            ? page.locator('[data-tl-dock]').getByRole('button', { name: tool.primary })
            : bar.getByRole('button', { name: tool.primary })).toBeVisible()
          if (docked) await expect(bar.getByRole('button', { name: tool.primary }), `${width}px: the primary is in the dock, not also on the row`).toHaveCount(0)
          if (!layoutDock) await expect(page.locator('[data-tl-dock]'), `${width}px: a dock for a primary that is on the row`).toHaveCount(0)
        }

        // Every action: on the row, or in the overflow.
        await expect(bar, `${width}px: the toolbar is still measuring`).not.toHaveClass(/is-measuring/)
        const overflowName = typeof tool.overflow === 'function' ? tool.overflow(width) : (tool.overflow || 'More')
        const inSheet = Boolean(tool.sheet) && width < tool.sheet.below
        const rowName = (a) => (typeof a === 'string' ? a : a.row)
        const menuName = (a) => (typeof a === 'string' ? a : a.menu)
        const missingActions = []
        for (const action of tool.actions.filter((a) => !(width < (tool.dockedBelow || 0) && (tool.docked || []).includes(typeof a === 'string' ? a : a.row)))) {
          // A row action that navigates is a link; its overflow row is a button.
          const named = { name: startsWith(rowName(action)) }
          const shown = await scope.getByRole('button', named).or(scope.getByRole('link', named)).first().isVisible().catch(() => false)
          if (!shown) missingActions.push(menuName(action))
        }
        const missingLinks = []
        for (const name of width >= (tool.linksFrom || 0) ? (tool.links || []) : []) {
          const shown = await scope.getByRole('link', { name: startsWith(name) }).first().isVisible().catch(() => false)
          if (!shown) missingLinks.push(name)
        }
        const missing = [...missingActions, ...missingLinks]
        const missingSelects = []
        for (const name of tool.selects || []) {
          const shown = await scope.getByRole('button', { name }).first().isVisible().catch(() => false)
          if (!shown) missingSelects.push(name)
        }
        const missingFields = []
        for (const name of tool.fields || []) {
          const shown = await scope.getByRole('textbox', { name }).first().isVisible().catch(() => false)
          if (!shown) missingFields.push(name)
        }
        const missingSliders = []
        for (const name of tool.sliders || []) {
          const shown = await scope.getByRole('slider', { name }).or(scope.getByRole('button', { name })).first().isVisible().catch(() => false)
          if (!shown) missingSliders.push(name)
        }
        // Where a sheet takes the place of the overflow, what is off the row is
        // reached through the sheet; links and menu-only actions still use the overflow.
        const sheetControls = inSheet ? [...missingActions, ...missingSelects, ...missingSliders, ...missingFields] : []
        if (inSheet) {
          const open = scope.getByRole('button', { name: tool.sheet.open, exact: true })
          await expect(open, `${width}px: ${sheetControls.join(', ')} are off the row and there is no ${tool.sheet.open} button`).toBeVisible()
          await open.click()
          const sheet = page.getByRole('dialog', { name: tool.sheet.open })
          await expect(sheet).toBeVisible()
          for (const name of sheetControls) {
            const target = tool.sheet.reach[name]
            expect(target, `${width}px: the spec does not say where the ${tool.sheet.open} sheet keeps "${name}"`).toBeTruthy()
            const [role, label] = target
            const found = sheet.getByRole(role, { name: label, exact: true })
            await expect(found.first(), `${width}px: "${name}" is not in the ${tool.sheet.open} sheet`).toBeVisible()
            // A group of choices is only reachable if it has choices in it.
            if (role === 'group') await expect(found.first().getByRole('button'), `${width}px: the "${label}" group in the ${tool.sheet.open} sheet is empty`).not.toHaveCount(0)
          }
          // The sheet is dismissable, and gives focus back.
          await page.keyboard.press('Escape')
          await expect(sheet).toBeHidden()
          await expect(open).toBeFocused()
        }
        const inOverflow = inSheet ? [...missingLinks, ...(tool.menuOnly || [])] : [...missing, ...(tool.menuOnly || [])]
        const overflowSelects = inSheet ? [] : missingSelects
        const overflowSliders = inSheet ? [] : missingSliders
        const overflowFields = inSheet ? [] : missingFields
        // Every toolbar keeps its overflow button, because the overflow always ends
        // with "Send feedback". When every action fits on the row, that row is the
        // ONLY thing in it: anything else listed means the row is stuck in its
        // measuring pass (seen once on /create/tint).
        const bare = tool.bareMore?.(width)
        if (!inOverflow.length && !overflowSelects.length && !overflowSliders.length && !overflowFields.length && bare) {
          // No action overflows and the tool has no feedback entry: More is absent (when
          // the tool allows that) or holds only the named items.
          const more = bar.getByRole('button', { name: overflowName, exact: true })
          if (await more.count()) {
            await more.click()
            const panel = page.getByRole('dialog', { name: overflowName })
            await expect(panel).toBeVisible()
            const ids = await panel.locator('[data-tl-menu-item]').evaluateAll((els) => els.map((el) => el.dataset.tlMenuItem))
            expect(ids.length, `${width}px: the ${overflowName} is empty`).toBeGreaterThan(0)
            expect(bare.ids, `${width}px: the ${overflowName} holds ${ids.join(', ')}`).toEqual(expect.arrayContaining(ids))
            await page.keyboard.press('Escape')
            await expect(panel).toBeHidden()
            await expect(more).toBeFocused()
          } else {
            expect(bare.optional, `${width}px: no ${overflowName} button`).toBe(true)
          }
        } else if (!inOverflow.length && !overflowSelects.length && !overflowSliders.length && !overflowFields.length) {
          const more = bar.getByRole('button', { name: overflowName, exact: true })
          await expect(more, `${width}px: the ${overflowName} button that holds Send feedback`).toBeVisible()
          await more.click()
          const panel = page.getByRole('dialog', { name: overflowName })
          await expect(panel).toBeVisible()
          await expect(panel.locator('[data-tl-menu-item]'), `${width}px: the ${overflowName} holds more than Send feedback although every action fits`).toHaveCount(1 + (tool.menuExtras?.(width) ?? 0))
          await expect(panel.locator('[data-tl-menu-item="feedback"]')).toBeVisible()
          await page.keyboard.press('Escape')
          await expect(panel).toBeHidden()
          await expect(more).toBeFocused()
        }
        if (inOverflow.length || overflowSelects.length || overflowSliders.length || overflowFields.length) {
          // A tool with a second toolbar folds what does not fit into that one's More.
          const more = (tool.secondRow ? page.locator('[data-tool-toolbar]').last() : bar).getByRole('button', { name: overflowName, exact: true })
          await expect(more, `${width}px: ${[...inOverflow, ...overflowSelects, ...overflowSliders, ...overflowFields].join(', ')} are off the row and there is no ${overflowName}`).toBeVisible()
          await more.click()
          const panel = page.getByRole('dialog', { name: overflowName })
          await expect(panel).toBeVisible()
          for (const name of inOverflow) {
            await expect(panel.getByRole('button', { name: startsWith(name) }).first(), `${width}px: "${name}" is not in the overflow`).toBeVisible()
          }
          for (const name of overflowSelects) {
            await expect(panel.getByRole('button', { name }), `${width}px: the "${name}" select is not in the overflow`).toBeVisible()
          }
          for (const name of overflowFields) {
            await expect(panel.getByRole('textbox', { name }).first(), `${width}px: the "${name}" field is not in the overflow`).toBeVisible()
          }
          for (const name of overflowSliders) {
            await expect(panel.getByRole('slider', { name }).or(panel.getByRole('button', { name })).first(), `${width}px: the "${name}" control is not in the overflow`).toBeVisible()
          }
          // The overflow is dismissable, and gives focus back.
          await page.keyboard.press('Escape')
          await expect(panel).toBeHidden()
          await expect(more).toBeFocused()
        }
      })
    }
  })
}

test('/create/semantic-color · on a phone Copy CSS is a square 44px-plus icon in the dock beside Export', async ({ page }) => {
  watch(page, 'someone copying the semantic CSS on a phone')
  await page.setViewportSize({ width: 390, height: 844 })
  await go(page, '/create/semantic-color')
  const dock = page.locator('[data-tl-dock]')
  await expect(dock.getByRole('button', { name: 'Export' })).toBeVisible()
  const copy = dock.getByRole('button', { name: 'Copy CSS' })
  await expect(copy).toBeVisible()
  const box = await copy.boundingBox()
  // SPEC 3.1 asks for 48px; semantic-color.css draws it 52px (the same as Export). The test holds the
  // floor that matters: a square touch target of at least 44px.
  expect(Math.round(box.width), 'Copy CSS is at least 44px wide').toBeGreaterThanOrEqual(44)
  expect(Math.round(box.height), 'Copy CSS is at least 44px tall').toBeGreaterThanOrEqual(44)
  expect(Math.abs(box.width - box.height), 'Copy CSS is a square icon').toBeLessThanOrEqual(1)
  await expect(page.locator('[data-tool-toolbar]').first().getByRole('button', { name: 'Copy CSS' })).toHaveCount(0)
})

// THE GRADIENT PAGE draws its own toolbar (.gu-tl-toolbar), not the shared one, so the table above does not
// list it. The same promises are held here: one row at every width, nothing past the screen, the title whole,
// and every action reachable: on the row, or in More (Undo and Redo under 1100px, Send feedback always), or
// on a phone in the controls sheet (Export, Random settings).
const gradientBar = (page) => page.locator('.gu-tl-toolbar')

test.describe('/create/gradient · its own toolbar is one row at every width and loses nothing', () => {
  for (const width of WIDTHS) {
    test(`${width}px`, async ({ page }) => {
      watch(page, `someone using the gradient page at ${width}px`)
      await page.setViewportSize({ width, height: 900 })
      await openGradient(page)
      const bar = gradientBar(page)
      await expect(bar).toBeVisible()
      const phone = width < 768
      const row = await bar.evaluate((el) => {
        const kids = [...el.children].filter((k) => { const r = k.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(k).position !== 'absolute' })
        const mids = kids.map((k) => { const r = k.getBoundingClientRect(); return Math.round(r.top + r.height / 2) })
        return { children: kids.length, spread: Math.max(...mids) - Math.min(...mids), right: Math.round(Math.max(...kids.map((k) => k.getBoundingClientRect().right))), vw: window.innerWidth, height: Math.round(el.getBoundingClientRect().height) }
      })
      // POSITIVE CONTROL: the row has its parts on it (title, Random, More, Save at least).
      expect(row.children, 'the toolbar rendered its controls').toBeGreaterThanOrEqual(4)
      expect(row.spread, `${width}px: toolbar children sit on more than one line`).toBeLessThanOrEqual(2)
      expect(row.right, `${width}px: the toolbar runs ${row.right - row.vw}px past the screen`).toBeLessThanOrEqual(row.vw)
      expect(row.height, `${width}px: the toolbar is ${row.height}px tall, a second row`).toBeLessThan(72)

      // From 360 the name is never cut short: actions leave first.
      if (width >= 360) {
        const cut = await bar.locator('.gu-tl-title').evaluate((el) => el.scrollWidth - el.clientWidth)
        expect(cut, `${width}px: the title is truncated`).toBeLessThanOrEqual(0)
      }

      // On the row at every width: Random, Save and More.
      await expect(randomButton(page)).toBeVisible()
      await expect(saveButton(page)).toBeVisible()
      const more = bar.getByRole('button', { name: 'More', exact: true })
      await expect(more).toBeVisible()
      if (phone) {
        await expect(bar.getByRole('button', { name: 'Back to the uses' }), `${width}px: no way back to the uses`).toBeVisible()
        await expect(bar.getByRole('button', { name: 'Export', exact: true }), `${width}px: Export on the row`).toHaveCount(0)
        await expect(bar.getByRole('button', { name: 'Random settings', exact: true }), `${width}px: the caret on a phone`).toHaveCount(0)
      } else {
        await expect(bar.getByRole('button', { name: 'Export', exact: true })).toBeVisible()
        await expect(bar.getByRole('button', { name: 'Random settings', exact: true })).toBeVisible()
      }

      // Undo and Redo: on the row from 1100, in More under it.
      const wide = width >= 1100
      if (wide) {
        await expect(undoButton(page).first()).toBeVisible()
        await expect(redoButton(page).first()).toBeVisible()
      }

      // More: opens, lists what is off the row, ends in Send feedback, closes on Escape and gives focus back.
      await more.click()
      const panel = page.getByRole('dialog', { name: 'More', exact: true })
      await expect(panel).toBeVisible()
      await expect(panel.getByRole('button', { name: 'Undo', exact: true }), `${width}px: Undo is ${wide ? 'on the row and also' : 'neither on the row nor'} in More`).toHaveCount(wide ? 0 : 1)
      await expect(panel.getByRole('button', { name: 'Redo', exact: true })).toHaveCount(wide ? 0 : 1)
      const rows = panel.getByRole('button')
      await expect(rows.last(), 'More ends with Send feedback').toHaveText('Send feedback')
      await page.keyboard.press('Escape')
      await expect(panel).toBeHidden()
      await expect(more).toBeFocused()

      // What is off the row on a phone is in the sheet: Random settings on Colours, Export on Export.
      if (phone) {
        await showTab(page, 'Colours')
        await expect(page.getByRole('button', { name: 'Random settings', exact: true })).toBeVisible()
        await showTab(page, 'Export')
        await expect(page.getByRole('button', { name: /^Copy CSS/ }), `${width}px: the sheet's Export tab has no Copy CSS`).toBeVisible()
      }
    })
  }
})

test('/create/gradient · an action run from the phone More sheet still does its job', async ({ page }) => {
  watch(page, 'a designer undoing a shuffle from the bottom sheet')
  // Random is inline on the phone row; Undo lives in More. Shuffle first, so there is something to undo.
  await page.setViewportSize({ width: 360, height: 844 })
  await openGradient(page)
  const initial = await stopHexes(page)
  await randomButton(page).click()
  await expect.poll(async () => JSON.stringify(await stopHexes(page)), 'Random changed the stops').not.toBe(JSON.stringify(initial))
  await page.getByRole('button', { name: 'More', exact: true }).click()
  const sheet = page.getByRole('dialog', { name: 'More', exact: true })
  await expect(sheet).toBeVisible()
  // A bottom sheet on a phone: it rests on the app's tab bar, or on the bottom of the screen
  // when there is none. Measured once its slide-up has finished: mid-slide it sits lower.
  await sheet.evaluate((el) => Promise.all(el.getAnimations().map((x) => x.finished)))
  const box = await sheet.boundingBox()
  const tabs = page.getByRole('navigation', { name: 'App sections' })
  const floor = (await tabs.isVisible()) ? (await tabs.boundingBox()).y : 844
  expect(Math.abs(Math.round(box.y + box.height) - Math.round(floor)), `the sheet's bottom (${box.y + box.height}) meets ${floor}`).toBeLessThanOrEqual(1)
  await sheet.getByRole('button', { name: 'Undo', exact: true }).click()
  await expect(sheet).toBeHidden()
  await expect.poll(async () => JSON.stringify(await stopHexes(page))).toBe(JSON.stringify(initial))
})

test('/create/palette · Reset run from the phone Extra tools sheet still resets', async ({ page }) => {
  watch(page, 'a designer resetting a palette from the bottom sheet')
  await page.setViewportSize({ width: 390, height: 844 })
  await go(page, '/create/palette')
  const hexes = page.locator('.plb-col .plb-hex')
  await expect(hexes).toHaveCount(5)
  const before = (await hexes.allTextContents()).join()
  await page.getByRole('button', { name: 'Extra tools', exact: true }).click()
  const sheet = page.getByRole('dialog', { name: 'Extra tools' })
  await expect(sheet).toBeVisible()
  const box = await sheet.boundingBox()
  expect(Math.round(box.y + box.height)).toBeGreaterThanOrEqual(843)
  await sheet.getByRole('button', { name: 'Reset palette', exact: true }).click()
  await expect(sheet).toBeHidden()
  await expect.poll(async () => (await hexes.allTextContents()).join()).not.toBe(before)
})
