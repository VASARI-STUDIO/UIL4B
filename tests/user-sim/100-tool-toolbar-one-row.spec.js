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
import { go, watch, openGradientControls, closeGradientControls } from './helpers.js'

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
    // The page's own bar. Its phone buttons hold Randomise and Save or share, and its overflow is a menu.
    bar: '.pal-bar',
    dockBar: '.pal-foot',
    phoneDock: true,
    docked: ['Randomise'],
    dockedBelow: 768,
    menu: true,
    overflow: 'More tools',
    actions: [
      // Lower-priority buttons (icon-only below 768px): on the row where there is room, else in More tools.
      // Explore (it opens on Suggested) is the one gallery button; there is no separate Suggest.
      { row: 'Explore palettes and brands', menu: 'Explore' },
      'Preview',
      'Undo',
      'Redo',
      'Randomise',
    ],
    selects: ['Colour system', 'Colour vision check'],
    menuSelects: { 'Colour system': 'System', 'Colour vision check': 'Vision' },
    menuOnly: ['Open in Gradient', 'Check contrast', 'History', 'Reset palette', 'Send feedback'],
  },
  // Tint is a one-screen tool frame with its own bar: 737 holds its one-row check.
  // Studio tools. The converter's and the Brand Starter's run actions live
  // with their inputs (the action bar, the brief), so their toolbars have no
  // primary; /seo's three tools are tabs under the toolbar, so its row is the
  // back button and the name.
  { route: '/create/file-converter', title: 'File Converter', actions: ['Open the 3D Model Converter'] },
  { route: '/create/alt-text', title: 'Alt Text', actions: [], primary: /^Add images/, phoneDock: true, dropBoxPrimaryFrom: 768 },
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
    // 1440 and up); below that it is in the second row's overflow, "Filters" at 1024 and up.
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
    // The second row's own overflow has its own name, so the page never shows two Mores.
    secondOverflow: 'Filters',
    // The phone's More holds the Project row, the ground and the View, and no Send feedback.
    bareMore: (width) => (width < 768 ? { ids: ['project', 'ttb-ground', 'view'], optional: false } : null),
    // On a tablet the category pills and the ground switch also fold into More, beside Send feedback.
    menuExtras: (width) => (width >= 768 && width < 1024 ? 2 : 0),
    title: 'Font Gallery',
  },
  { route: '/create/aspect-ratio', actions: ['Swap width and height'], primary: /^Copy size/, title: 'Aspect & Resolution', phoneDock: true },
]

async function readRow(page, tool) {
  return page.locator(tool.bar || '[data-tool-toolbar]').first().evaluate((bar) => {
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
        const bar = page.locator(tool.bar || '[data-tool-toolbar]').first()
        await expect(bar).toBeVisible()
        const dockBar = page.locator(tool.dockBar || '[data-tl-dock]')
        // Where an action can sit while it is still "on the row": the toolbar, or
        // the tool's own second row when it names one.
        const scope = tool.secondRow ? page.locator(`[data-tool-toolbar], ${tool.secondRow}`) : bar

        const row = await readRow(page, tool)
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
          // Alt Text, empty, from 768: the one Add images is the drop box, and
          // the toolbar has none (b786c64d1, "one Add images").
          const inDropBox = Boolean(tool.dropBoxPrimaryFrom) && width >= tool.dropBoxPrimaryFrom
          if (inDropBox) {
            await expect(page.getByRole('button', { name: /^Drop images here/ })).toBeVisible()
            await expect(bar.getByRole('button', { name: tool.primary }), `${width}px: a second Add images in the toolbar`).toHaveCount(0)
          } else await expect(docked
            ? dockBar.getByRole('button', { name: tool.primary })
            : bar.getByRole('button', { name: tool.primary })).toBeVisible()
          if (docked) await expect(bar.getByRole('button', { name: tool.primary }), `${width}px: the primary is in the dock, not also on the row`).toHaveCount(0)
          if (!layoutDock) await expect(dockBar, `${width}px: a dock for a primary that is on the row`).toHaveCount(0)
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
          const spillName = tool.secondOverflow || overflowName
          // A tool with a second toolbar folds what does not fit into that one's More.
          const more = (tool.secondRow ? page.locator('[data-tool-toolbar]').last() : bar).getByRole('button', { name: spillName, exact: true })
          await expect(more, `${width}px: ${[...inOverflow, ...overflowSelects, ...overflowSliders, ...overflowFields].join(', ')} are off the row and there is no ${spillName}`).toBeVisible()
          await more.click()
          const panel = page.getByRole(tool.menu ? 'menu' : 'dialog', { name: spillName })
          await expect(panel).toBeVisible()
          for (const name of inOverflow) {
            await expect(panel.getByRole(tool.menu ? 'menuitem' : 'button', { name: startsWith(name) }).first(), `${width}px: "${name}" is not in the overflow`).toBeVisible()
          }
          for (const name of overflowSelects) {
            await expect((tool.menu ? panel.getByRole('menuitem', { name: startsWith(tool.menuSelects[name]) }) : panel.getByRole('button', { name })), `${width}px: the "${name}" select is not in the overflow`).toBeVisible()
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

// Gradient draws its own toolbar (one for a phone, one from 768), so it is held
// here: one row, and every action on the row or in its More.
test.describe('/create/gradient · the toolbar is one row at every width', () => {
  for (const width of WIDTHS) {
    test(`${width}px`, async ({ page }) => {
      watch(page, `someone using Gradient at ${width}px`)
      await page.setViewportSize({ width, height: 900 })
      await go(page, '/create/gradient')
      await expect(page.getByRole('heading', { level: 1, name: 'Gradient' })).toBeAttached()
      const bar = page.getByRole('toolbar', { name: 'Gradient' })
      await expect(bar).toBeVisible()
      const row = await bar.evaluate((el) => {
        const boxes = [...el.children].filter((k) => getComputedStyle(k).position !== 'absolute')
          .map((k) => k.getBoundingClientRect()).filter((r) => r.width > 1 && r.height > 1)
        const mids = boxes.map((r) => r.top + r.height / 2)
        return { children: boxes.length, spread: Math.max(...mids) - Math.min(...mids), right: Math.max(...boxes.map((r) => r.right)), vw: window.innerWidth, height: el.getBoundingClientRect().height }
      })
      expect(row.children, 'the toolbar rendered its controls').toBeGreaterThanOrEqual(3)
      expect(row.spread, `${width}px: toolbar children sit on more than one line`).toBeLessThanOrEqual(2)
      expect(row.right, `${width}px: the toolbar runs past the screen`).toBeLessThanOrEqual(row.vw)
      expect(row.height, `${width}px: a second row`).toBeLessThan(72)

      for (const name of ['Random', 'Undo', 'Preview', 'More']) {
        await expect(bar.getByRole('button', { name, exact: true }), `${width}px: ${name}`).toBeVisible()
      }
      // Save and Copy CSS sit in the toolbar from 768, in the bottom row on a phone.
      await expect(page.getByRole('button', { name: 'Save or share', exact: true })).toBeVisible()
      await expect(page.getByRole('button', { name: 'Copy CSS', exact: true })).toBeVisible()

      const more = bar.getByRole('button', { name: 'More', exact: true })
      await more.click()
      const menu = page.getByRole('menu', { name: 'More' })
      await expect(menu).toBeVisible()
      const kept = [/^Reset to the start/, /^Send feedback/, ...(width < 768 ? [/^Redo/, /^Presets/, /^Random settings/, /^Reverse/] : [])]
      for (const name of kept) await expect(menu.getByRole('menuitem', { name }), `${width}px: ${name} is not in More`).toBeVisible()
      if (width >= 768) {
        for (const name of ['Redo', 'Presets']) await expect(bar.getByRole('button', { name, exact: true }), `${width}px: ${name}`).toBeVisible()
      }
      await page.keyboard.press('Escape')
      await expect(menu).toBeHidden()
      await expect(more).toBeFocused()
    })
  }
})

test('/create/gradient · an action run from the phone overflow still does its job', async ({ page }) => {
  watch(page, 'a designer resetting a gradient from the bottom sheet')
  // The phone row keeps Random inline and Reset lives in More: shuffle first, so
  // a reset has something to undo.
  await page.setViewportSize({ width: 360, height: 844 })
  await go(page, '/create/gradient')
  // The stops live in a sheet that makes the toolbar inert while open: open it to read, close it to press.
  const readStops = async () => {
    await openGradientControls(page)
    const values = await page.locator('input.grd-hex').evaluateAll((els) => els.map((el) => el.value).join())
    await closeGradientControls(page)
    return values
  }
  const initial = await readStops()
  await page.getByRole('button', { name: 'Random', exact: true }).click()
  await expect.poll(readStops).not.toBe(initial)
  await page.getByRole('button', { name: 'More', exact: true }).click()
  const sheet = page.getByRole('menu', { name: 'More' })
  await expect(sheet).toBeVisible()
  // A bottom sheet on a phone: it rests just above the tab bar, which stays usable.
  const tabs = (await page.locator('.pnav-tabs').boundingBox()).y
  await expect.poll(async () => { const box = await sheet.boundingBox(); return Math.abs(tabs - (box.y + box.height)) }).toBeLessThanOrEqual(8)
  await sheet.getByRole('menuitem', { name: /^Reset to the start/ }).click()
  await expect(sheet).toBeHidden()
  await expect.poll(readStops).toBe(initial)
})

test('/create/palette · Reset run from the phone More menu still resets', async ({ page }) => {
  watch(page, 'a designer resetting a palette from the bottom sheet')
  await page.setViewportSize({ width: 390, height: 844 })
  await go(page, '/create/palette')
  const hexes = page.locator('.pal-col .pal-hex')
  await expect(hexes).toHaveCount(5)
  const before = (await hexes.allTextContents()).join()
  await page.locator('.pal-bar').getByRole('button', { name: 'More tools', exact: true }).click()
  const sheet = page.getByRole('menu', { name: 'More tools' })
  await expect(sheet).toBeVisible()
  const box = await sheet.boundingBox()
  expect(Math.round(box.y + box.height), 'the menu is at the foot of the screen').toBeGreaterThanOrEqual(828)
  await sheet.getByRole('menuitem', { name: 'Reset palette', exact: true }).click()
  await expect(sheet).toHaveCount(0)
  await expect.poll(async () => (await hexes.allTextContents()).join()).not.toBe(before)
})
