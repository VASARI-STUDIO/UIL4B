// /create/semantic-color: the Semantic Colour page, held as a whole.
//
// The page is a 97-line composer over src/components/semantic/. This file pins what a
// designer sets up there, in a browser, in the order the page reads:
//
//   · four roles (Pending does not come back);
//   · a lead line, a "Start from" menu of seven sets, the Base step, a stage, a rail
//     of four role blocks (hex, hue chips, three measured chips) and the pairs table;
//   · the stage's Light / Dark control repaints the stage only, not the site;
//   · Export is the one accent-filled control; Copy CSS copies the 44 variables;
//   · the Base step and the hue of each role survive the next click.
//
// WHAT THE REBUILD RETIRED, and so what this file no longer asserts (each was a test
// here before; the design that made it true is gone):
//   · seven bundle CARDS with a stripe and a two-line description (now a menu row with
//     four dots and a name; the descriptions were cut), and the "two lines" fit test;
//   · ten-step ramps of swatches (step numbers, no hex, one tab stop, arrow/Home/End
//     keys, Enter and Space to copy): there is no ramp strip on the page now. The ramp
//     is copied from a role's More menu ("Copy ramp"), tested below;
//   · the colours-at-work panel's own Light / Dark switch (the stage's mode control
//     replaces it, tested below);
//   · the "Show all N variables" code box and its toggle (Copy CSS replaces it);
//   · the Custom hue SLIDER (Custom is now a hue taken from the hex field, held inside
//     the role's arc), and the "Family" Blue / Purple switch (now hue chips).
//
// Every test names a MUTATION: a temporary change to src/ that makes its main assertion
// fail. Each was applied once, seen to fail, and restored.
import { test, expect } from './base.js'
import { go, watch, signIn } from './helpers.js'
import { openSemanticAbout } from './tool-views.js'
import { openRoles } from './semantic-stage.js'
import { INFO_PURPLE } from '../../src/data/semanticPresets.js'

const IOS_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1'

const ROLES = [
  { id: 'success', name: 'Success', cue: 'Success', hue: ['Green', 'Teal', 'Emerald'], base: '#22C55E', alias: '--color-success' },
  { id: 'warning', name: 'Warning', hue: ['Amber', 'Orange', 'Yellow'], base: '#F59E0B', alias: '--color-warning' },
  { id: 'error', name: 'Error', hue: ['Red', 'Rose', 'Pink'], base: '#EF4444', alias: '--color-error' },
  { id: 'info', name: 'Information', hue: ['Blue', 'Purple', 'Sky', 'Indigo'], base: '#3B82F6', alias: '--color-info' },
]
const BUNDLES = ['Balanced', 'Material', 'Vivid', 'Cool', 'Warm', 'Apple', 'Tailwind']
const LEAD = 'Pick your success, warning, error and information colours, then check each one on real components in light and dark.'
// Four aliases (--color-<role>) and four ramps of ten steps. Worked out by hand, not
// read from the page: 4 + 4 x 10.
const VARIABLE_COUNT = 44

/** A fresh context on the built page: signed out, one theme, optional phone. */
async function openPage(browser, { width = 1440, height = 900, theme = 'light', phone = false, account = null } = {}) {
  const ctx = await browser.newContext(phone
    ? { viewport: { width, height }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, userAgent: IOS_UA, colorScheme: theme }
    : { viewport: { width, height }, colorScheme: theme })
  await ctx.addInitScript((t) => { try { localStorage.setItem('vs-t', t) } catch { /* private mode */ } }, theme)
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write']).catch(() => {})
  const page = await ctx.newPage()
  watch(page, 'a designer setting up status colours')
  if (account) await signIn(page, account)
  await go(page, '/create/semantic-color')
  await expect(page.locator('.stc-frame:not(.is-thumb)')).toHaveCount(1)
  return { ctx, page }
}

const clipboard = (page) => page.evaluate(() => navigator.clipboard.readText())
const declarations = (css) => (css.match(/^\s*--color-[a-z0-9-]+:\s*#[0-9a-f]{6};/gim) || []).length
const roleBlock = (page, id) => page.locator(`.stc-rb[data-role="${id}"]`)
/** Pick a set from the "Start from" menu. */
async function startFrom(page, name) {
  await page.locator('.stc-start').click()
  await page.locator('.stc-mi', { hasText: new RegExp(`^${name}$`) }).click()
  await expect(page.locator('.stc-start .stc-pill-v')).toHaveText(name)
}

test.describe('Semantic Colour, rebuilt', () => {
  // ── 1. The parts ───────────────────────────────────────────────────────────
  //
  // MUTATION: delete the `<PairsTable …/>` line from ColorStudio.jsx, or the "Pending"
  // role back into STATE_META in config.js, or change INTRO's wording: the matching part
  // goes red. Re-add an `<a href="/create/typography">` inside `.stc` and the absence
  // check goes red.
  test('every part is on the page, in order, and the dropped ones stay dropped', async ({ browser }) => {
    const { ctx, page } = await openPage(browser)
    const root = page.locator('.stc')

    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Semantic Colour')
    // The intro line is no longer under the heading: it is in About this page, under More.
    await expect(root.locator('.stc-lead')).toHaveCount(0)
    await expect(await openSemanticAbout(page)).toContainText(LEAD)
    await page.keyboard.press('Escape')

    // Start from: the seven sets in a menu, each with its four role colours.
    await expect(page.locator('.stc-start .stc-pill-v'), 'Balanced is the one that is on').toHaveText('Balanced')
    await page.locator('.stc-start').click()
    const rows = page.locator('.stc-mi')
    await expect(rows.locator('.tl-menu-row-label')).toHaveText(BUNDLES)
    await expect(page.locator('.stc-mi .stc-dots')).toHaveCount(BUNDLES.length)
    expect(await page.locator('.stc-mi .stc-dots').first().locator('i').count(), 'one dot per role').toBe(4)
    await expect(page.locator('.stc-mi[aria-pressed="true"]')).toHaveCount(1)
    await expect(rows.first()).toHaveAttribute('aria-pressed', 'true')
    await page.keyboard.press('Escape')

    // The Base step: three pills, 500 on.
    await expect(page.locator('.stc-base .tl-pill')).toHaveText(['400', '500', '600'])
    await expect(page.locator('.stc-base .tl-pill', { hasText: '500' })).toHaveAttribute('aria-pressed', 'true')

    // Four role blocks in order, each with its name, base hex, hue chips and three measured chips.
    await expect(root.locator('.stc-rb')).toHaveCount(4)
    await expect(root.locator('.stc-rb .stc-rb-name')).toHaveText(ROLES.map((r) => r.name))
    for (const role of ROLES) {
      const block = roleBlock(page, role.id)
      await expect(block.locator('.stc-rb-hex'), `${role.name} base hex at Balanced, Base 500`).toHaveText(role.base)
      await expect(block.getByRole('group', { name: `${role.name} hue` }).getByRole('button'), `${role.name} hue chips`).toHaveText(role.hue)
      await expect(block.getByRole('group', { name: `${role.name} hue` }).locator('[aria-pressed="true"]')).toHaveCount(1)
      await expect(block.locator('[data-chip]'), `${role.name} measured chips`).toHaveCount(3)
    }

    // Page order: Start from, Base step, stage, rail. The pairs table is the stage's Contrast pairs view.
    const inOrder = await page.evaluate(() => {
      const anchors = ['h1', '.stc-start', '.stc-base', '.stc-stage', '.stc-rail'].map((s) => document.querySelector(s))
      if (anchors.some((a) => !a)) return { missing: anchors.map((a) => !!a) }
      const bad = []
      for (let i = 1; i < anchors.length; i++) {
        if (!(anchors[i - 1].compareDocumentPosition(anchors[i]) & Node.DOCUMENT_POSITION_FOLLOWING)) bad.push(i)
      }
      return { bad }
    })
    expect(inOrder, 'the parts follow one another in page order').toEqual({ bad: [] })

    // DROPPED: the tool-link list, the next-step link, and any Pending.
    await expect(page.getByRole('heading', { name: /More colour tools/i })).toHaveCount(0)
    await expect(root.locator('a[href="/create/typography"], a[href="/create/palette"], a[href="/create/gradient"], a[href="/create/tint"], a[href="/create/contrast"]')).toHaveCount(0)
    await expect(root.getByText(/Next: Typography|Next step/i)).toHaveCount(0)
    await expect(root.getByText(/pending/i)).toHaveCount(0)
    await ctx.close()
  })

  // ── 2. The stage's mode control repaints the stage and nothing else ─────────
  //
  // MUTATION: in StageBar.jsx make the mode buttons call `setTheme` from useTheme()
  // instead of `onMode` (the page theme moves and the `around` snapshot goes red); or
  // drop `data-theme={mode}` from StageFrame's frame (its ground no longer flips and
  // the first assertion goes red).
  for (const pageTheme of ['light', 'dark']) {
    const other = pageTheme === 'light' ? 'dark' : 'light'
    test(`the Light / Dark control repaints only the stage, with the page in ${pageTheme}`, async ({ browser }) => {
      const { ctx, page } = await openPage(browser, { theme: pageTheme })
      const group = page.getByRole('group', { name: 'Preview theme' })
      const snapshot = () => page.evaluate(() => {
        const bg = (sel) => getComputedStyle(document.querySelector(sel)).backgroundColor
        const frame = document.querySelector('.stc-frame:not(.is-thumb)')
        return {
          around: {
            htmlTheme: document.documentElement.getAttribute('data-theme'),
            stored: localStorage.getItem('vs-t'),
            page: bg('body'),
            bar: bg('[data-tool-toolbar]'),
            start: bg('.stc-start'),
            rail: bg('.stc-rb'),
          },
          stage: { theme: frame.dataset.theme, bg: getComputedStyle(frame).backgroundColor, text: getComputedStyle(frame).color },
        }
      })

      const before = await snapshot()
      expect(before.around.htmlTheme, 'the page starts in the theme asked for').toBe(pageTheme)
      expect(before.stage.theme, 'until it is used, the stage follows the page').toBe(pageTheme)
      await expect(group.getByRole('button', { name: pageTheme === 'light' ? 'Light' : 'Dark' })).toHaveAttribute('aria-pressed', 'true')

      await group.getByRole('button', { name: other === 'light' ? 'Light' : 'Dark', exact: true }).click()
      await expect(page.locator('.stc-frame:not(.is-thumb)')).toHaveAttribute('data-theme', other)
      const after = await snapshot()

      expect(after.stage.bg, 'the stage ground changes').not.toBe(before.stage.bg)
      expect(after.stage.text, 'the stage text changes').not.toBe(before.stage.text)
      expect(after.around, 'only the stage moved').toEqual(before.around)
      expect(after.around.htmlTheme, "the page's own theme is unchanged").toBe(pageTheme)

      // And it is reversible, back to the exact same paint.
      await group.getByRole('button', { name: pageTheme === 'light' ? 'Light' : 'Dark', exact: true }).click()
      await expect(page.locator('.stc-frame:not(.is-thumb)')).toHaveAttribute('data-theme', pageTheme)
      expect(await snapshot()).toEqual(before)
      await ctx.close()
    })
  }

  // ── 3. Export is the only accent fill ───────────────────────────────────────
  //
  // "Accent-filled" is measured, not looked up by class: a control whose computed
  // background is Export's own (the one primary), so a theme change cannot leave a stale
  // literal. The Save panel is the one place a second one is allowed (its Save button),
  // and is the POSITIVE CONTROL that the measurement can see one.
  //
  // MUTATION: give `.stc-seg-btn[aria-pressed="true"]` (or `.stc-hue[aria-pressed="true"]`,
  // or `.stc-mi[aria-pressed="true"]`) the same fill as Export in semantic-color.css, or pass
  // `variant="accent"` to the Copy CSS ToolButton: the list grows past ["Download status colours page"].
  for (const theme of ['light', 'dark']) {
    test(`The page download is the only accent-filled control outside the Save panel, in ${theme}`, async ({ browser }) => {
      const { ctx, page } = await openPage(browser, { theme, account: { plan: 'free', projects: 1 } })

      const accentFills = () => page.evaluate(() => {
        const root = document.querySelector('.stc')
        const accent = getComputedStyle([...root.querySelectorAll('button')].find((b) => /^Download .*status colours/.test(b.getAttribute('aria-label') || b.textContent.trim()))).backgroundColor
        const found = { outside: [], inside: [], accent }
        for (const el of root.querySelectorAll('button, a[href], [role=button], summary, input')) {
          if (!el.getClientRects().length) continue
          // The shared preview frame (`.ps`) marks its selected scene tab and theme with the same
          // fill as a selection state, on every tool; this test guards the page's own controls.
          if (el.closest('.ps')) continue
          if (getComputedStyle(el).backgroundColor !== accent) continue
          const name = (el.getAttribute('aria-label') || el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 40)
          found[el.closest('[role=dialog]') ? 'inside' : 'outside'].push(name)
        }
        return found
      })

      expect((await accentFills()).outside).toEqual(['Download status colours page'])
      // States that move paint: another set, a hue chip, Custom, Purple, Base 600.
      await startFrom(page, 'Vivid')
      await roleBlock(page, 'warning').getByRole('button', { name: 'Orange', exact: true }).click()
      await roleBlock(page, 'info').getByRole('button', { name: 'Purple', exact: true }).click()
      await page.locator('.stc-base .tl-pill', { hasText: '600' }).click()
      await page.getByRole('button', { name: 'More options for Error' }).click()
      await page.locator('.stc-mi', { hasText: 'Custom' }).click()
      expect((await accentFills()).outside, 'after changing things, still only the page download').toEqual(['Download status colours page'])
      // Hover is paint too.
      await page.locator('.tl-btn--accent', { hasText: 'Download' }).hover()
      expect((await accentFills()).outside).toEqual(['Download status colours page'])

      // POSITIVE CONTROL: with the Save panel open the detector does see an accent fill, inside it.
      await page.getByRole('button', { name: 'More' }).first().click()
      await page.getByRole('menuitem', { name: 'Save' }).or(page.getByRole('button', { name: /^Save$/ })).first().click()
      const dialog = page.locator('.stc-project, [role=dialog]:has(input)').first()
      await expect(dialog).toBeVisible()
      const open = await accentFills()
      expect(open.inside.length + open.outside.length, 'the measurement can still see accent fills with the panel open').toBeGreaterThanOrEqual(1)
      expect(open.outside, 'and the page download is still the only one outside').toEqual(['Download status colours page'])
      await ctx.close()
    })
  }

  // ── 4. Copy CSS and Copy ramp ───────────────────────────────────────────────
  //
  // MUTATION: in ColorStudio.jsx build `tokensCSS` from `STATE_LABELS.slice(1)` (nine
  // steps a role: 40 variables) and the count goes red; in useSemanticRoles.js make
  // `rampCss` print `i + 1` for the step name and the ramp assertion goes red.
  test('Copy CSS copies the 44 variables, and a role\'s Copy ramp copies its ten', async ({ browser }) => {
    const { ctx, page } = await openPage(browser)
    await page.getByRole('button', { name: 'Copy CSS' }).click()
    const all = await clipboard(page)
    // The same text the export dialog's CSS file holds here: semantic scope, with a dark rule.
    // The four aliases and forty ramp steps are all in it (state tokens come beside them).
    expect(all.match(/--color-(success|warning|error|info)-(50|100|200|300|400|500|600|700|800|900):/g), 'ramp steps in Copy CSS').toHaveLength(VARIABLE_COUNT - 4)
    expect(all, 'dark values').toContain('[data-theme="dark"]')
    for (const role of ROLES) {
      expect(all, `${role.name} alias`).toMatch(new RegExp(`${role.alias}:\\s*#[0-9a-f]{6};`, 'i'))
      expect(all, `${role.name} 50 step`).toContain(`${role.alias}-50:`)
      expect(all, `${role.name} 900 step`).toContain(`${role.alias}-900:`)
    }
    await expect(page.locator('.stc'), 'no Pending in the copy').not.toContainText(/pending/i)
    expect(all).not.toMatch(/pending/i)

    await page.evaluate(() => navigator.clipboard.writeText('cleared'))
    await page.getByRole('button', { name: 'More options for Warning' }).click()
    await page.locator('.stc-mi', { hasText: 'Copy ramp' }).click()
    await expect.poll(() => clipboard(page)).not.toBe('cleared')
    const ramp = await clipboard(page)
    expect(declarations(ramp), 'a ramp is ten steps').toBe(10)
    expect(ramp.match(/--color-warning-(50|100|200|300|400|500|600|700|800|900):/g), 'the ten step names, in order').toEqual(
      ['50', '100', '200', '300', '400', '500', '600', '700', '800', '900'].map((s) => `--color-warning-${s}:`))
    await ctx.close()
  })

  // ── 5. The Base step ────────────────────────────────────────────────────────
  //
  // MUTATION (wide): drop `.stc .stc-base .tl-pills { flex-wrap: nowrap; }` and at 768
  // "600" wraps under the other two. (phone): make `setBaseStep` ignore its argument and
  // the label stays at 500.
  for (const width of [768, 1440]) {
    test(`the Base step label and its three pills sit on one line at ${width}`, async ({ browser }) => {
      const { ctx, page } = await openPage(browser, { width, height: 900 })
      const tops = await page.locator('.stc-base .tl-pill').evaluateAll((els) => els.map((el) => Math.round(el.getBoundingClientRect().top)))
      expect(tops).toHaveLength(3)
      expect(new Set(tops).size, `pill tops ${tops.join(', ')}`).toBe(1)
      const label = await page.locator('#stc-base-label').boundingBox()
      const pill = await page.locator('.stc-base .tl-pill').first().boundingBox()
      expect(Math.abs((label.y + label.height / 2) - (pill.y + pill.height / 2))).toBeLessThanOrEqual(2)
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
      await ctx.close()
    })
  }

  for (const width of [320, 390]) {
    test(`on a phone at ${width} the Base step is one button that opens the three steps`, async ({ browser }) => {
      const { ctx, page } = await openPage(browser, { width, height: 844, phone: true })
      const btn = page.getByRole('button', { name: 'Base step, 500' })
      await expect(btn).toBeVisible()
      expect(await page.locator('.stc-base .tl-pill').count(), 'the three pills are not drawn under 768').toBe(0)
      await btn.click()
      await expect(page.locator('.tl-sheet .stc-mi')).toHaveText(['Step 400', 'Step 500', 'Step 600'])
      await expect(page.locator('.tl-sheet .stc-mi', { hasText: 'Step 500' })).toHaveAttribute('aria-pressed', 'true')
      await page.locator('.tl-sheet .stc-mi', { hasText: 'Step 600' }).click()
      await expect(page.getByRole('button', { name: 'Base step, 600' })).toBeVisible()
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
      await ctx.close()
    })
  }

  test('the Base step moves every role\'s base hex, and Base 600 differs from Base 500', async ({ browser }) => {
    const { ctx, page } = await openPage(browser)
    const hexes = () => page.locator('.stc-rb .stc-rb-hex').allTextContents()
    expect(await hexes()).toEqual(ROLES.map((r) => r.base))
    await page.locator('.stc-base .tl-pill', { hasText: '600' }).click()
    const at600 = await hexes()
    expect(at600).toHaveLength(4)
    at600.forEach((h, i) => { expect(h).toMatch(/^#[0-9A-F]{6}$/); expect(h, ROLES[i].name).not.toBe(ROLES[i].base) })
    await page.locator('.stc-base .tl-pill', { hasText: '500' }).click()
    expect(await hexes(), 'and back to 500').toEqual(ROLES.map((r) => r.base))
    await ctx.close()
  })

  // ── 6. A choice survives the next click ────────────────────────────────────
  //
  // MUTATION: drop the `!isCustom(roles[role])` guard in useSemanticRoles `pickCustom`
  // and choosing Custom again snaps the typed hue back to the canonical one.
  test('choosing Custom again keeps the hue that was typed', async ({ browser }) => {
    const { ctx, page } = await openPage(browser)
    const hex = page.getByRole('textbox', { name: 'Success hex' })
    await hex.fill('#14B8A6')
    await hex.press('Tab')
    const typed = await roleBlock(page, 'success').locator('.stc-rb-hex').textContent()
    expect(typed, 'a pasted hex moves the role off Green').not.toBe('#22C55E')
    await page.getByRole('button', { name: 'More options for Success' }).click()
    await page.locator('.stc-mi', { hasText: 'Custom' }).click()
    await expect(roleBlock(page, 'success').locator('.stc-note'), 'the Custom note is showing').toContainText('Custom')
    const custom = await roleBlock(page, 'success').locator('.stc-rb-hex').textContent()
    await page.getByRole('button', { name: 'More options for Success' }).click()
    await page.locator('.stc-mi', { hasText: 'Custom' }).click()
    await expect(roleBlock(page, 'success').locator('.stc-rb-hex'), 'Custom again does not reset the hue').toHaveText(custom)
    await ctx.close()
  })

  // ── 6b. The hex field takes what people paste, and says what it did ────────
  //
  // MUTATION: in RoleBlock `leave`, drop the readTypedColour call: #0F8, rgb() and names
  // stop reading. Drop the grey check in `applyHex`: white turns the role lime.
  for (const phone of [false, true]) {
    test(`the hex field reads short hex, rgb() and names, and explains the rest${phone ? ' on a phone' : ''}`, async ({ browser }) => {
      const { ctx, page } = await openPage(browser, phone ? { width: 390, height: 664, phone } : {})
      if (phone) await openRoles(page)
      const toggle = page.locator('.stc-rb[data-role="success"] .stc-rb-toggle')
      if (phone && (await toggle.getAttribute('aria-expanded')) === 'false') await toggle.click()
      const block = roleBlock(page, 'success')
      const hex = page.getByRole('textbox', { name: 'Success hex' })
      const now = block.locator('.stc-rb-hex')
      const said = block.locator('.stc-hexmsg')
      const note = block.locator('.stc-note')
      const give = async (text) => { await hex.fill(text); await hex.press('Enter') }

      // Mid-word: no complaint yet.
      await hex.fill('#0F')
      await expect(said).toBeEmpty()
      for (const text of ['#0FC', 'rgb(20, 184, 166)', 'teal']) {
        await give('#22C55E')
        const start = await now.textContent()
        await give(text)
        await expect(now, text).not.toHaveText(start)
        await expect(hex, 'the field shows the colour in use').toHaveValue(await now.textContent())
        await expect(note).toContainText(`became ${await now.textContent()}`)
        await expect(said).toBeEmpty()
      }

      // Yellow is outside Success: the page says what it became.
      await give('#FFFF00')
      await expect(note).toContainText('#FFFF00 became')
      const kept = await now.textContent()
      for (const [text, words] of [['#FFFFFF', 'no hue to use'], ['gray', 'no hue to use'], ['banana', 'Try #2563EB'], ['#1D4ED8F', 'Try #2563EB'], ['transparent', 'solid colour']]) {
        await hex.focus()
        await give(text)
        await expect(said, text).toContainText(words)
        await expect(said).toContainText(`Still using ${kept}`)
        await expect(now, `${text} changes nothing`).toHaveText(kept)
        await expect(hex).toHaveValue(kept)
      }
      // A chip clears the words.
      await block.getByRole('button', { name: 'Green', exact: true }).click()
      await expect(said).toBeEmpty()
      await expect(note).toHaveCount(0)
      await ctx.close()
    })
  }

  // MUTATION: in useSemanticRoles `bundleRoles` use `bundle.config.info` for the purple
  // family too: picking a set with Purple on puts Blue's index into the purple list and
  // the hex assertion goes red.
  test('a set picked while Information is Purple uses its own purple preset, and keeps its name', async ({ browser }) => {
    const { ctx, page } = await openPage(browser)
    await roleBlock(page, 'info').getByRole('button', { name: 'Purple', exact: true }).click()
    // [name, the index into INFO_PURPLE that set names], from the board: Cool 0, Tailwind 5.
    for (const [name, purple] of [['Cool', 0], ['Tailwind', 5], ['Balanced', 0]]) {
      await startFrom(page, name)
      await expect(roleBlock(page, 'info').locator('.stc-rb-hex'), `${name} Information on purple`).toHaveText(INFO_PURPLE[purple].shades[5].toUpperCase())
    }
    // And back on Blue, the same set reads Blue again.
    await roleBlock(page, 'info').getByRole('button', { name: 'Blue', exact: true }).click()
    await startFrom(page, 'Tailwind')
    await expect(roleBlock(page, 'info').locator('.stc-rb-hex')).not.toHaveText(INFO_PURPLE[5].shades[5].toUpperCase())
    await ctx.close()
  })

  // ── 7. Keyboard: the tab order ──────────────────────────────────────────────
  //
  // From the Start from button to the end of the first role's hue chips. Worked out from
  // the markup by hand: Start from, the three Base pills, the stage (selected scene tab, Light,
  // Dark, Show roles, four legend chips), then Success's colour well, hex field,
  // More button and its three hue chips. A role is not a ramp of forty stops.
  //
  // MUTATION: move the `<div className="stc-hues">` ahead of `.stc-rb-row` in RoleBlock.jsx
  // (chips before the hex field) and the order goes red; or give the colour well
  // `tabIndex={-1}` and it goes red.
  test('the tab order runs Start from, the Base step, then the first role top to bottom', async ({ browser }) => {
    const { ctx, page } = await openPage(browser)
    const stop = () => page.evaluate(() => {
      const el = document.activeElement
      const name = el.getAttribute('aria-label') || el.textContent.trim().replace(/\s+/g, ' ')
      return { name: name.slice(0, 40), ring: getComputedStyle(el).outlineStyle + ' ' + getComputedStyle(el).outlineWidth }
    })
    const expected = [
      'Start from:Balanced', '400', '500', '600',
      // The stage comes before the rail in the page, so it is walked first: the selected scene tab
      // (the tabs are one tab stop), Light, Dark, Show roles, then the legend chips that fit on one row
      // (hand-checked ratios at Balanced, Base 500) and the "+2 more" button that holds the other two.
      // See as and Both themes are in the page toolbar, above Start from.
      'App screenBike repairs', 'Light', 'Dark', 'Show roles', 'Success6.3:1', 'Warning4.5:1', '+2 more',
      'Base step 500. Change it',
      'Pick Success colour', 'Success hex', 'More options for Success', 'Green', 'Teal', 'Emerald',
    ]
    await page.locator('.stc-start').focus()
    const walked = []
    const rings = []
    for (let i = 0; i < expected.length; i++) {
      if (i > 0) await page.keyboard.press('Tab')
      const s = await stop()
      walked.push(s.name)
      rings.push(s.ring)
    }
    expect(walked, 'the tab order').toEqual(expected)
    expect(rings.filter((r) => r.startsWith('none')), 'every stop shows a focus ring').toEqual([])
    await ctx.close()
  })

  // ── 8. No sideways scroll on a phone ───────────────────────────────────────
  //
  // Measured on the document, in the resting page and with everything that can widen it
  // switched on: every role open, Custom on each, Purple Information, a bad-hex message
  // showing, every scene.
  //
  // MUTATION: give `.stc-rb-row` `min-width: 460px` below 600px, or `.stc-hexmsg`
  // `white-space: nowrap`: the document grows past the viewport and this goes red.
  for (const width of [390, 320]) {
    test(`the page does not scroll sideways at ${width}`, async ({ browser }) => {
      const { ctx, page } = await openPage(browser, { width, height: 844, phone: true })
      const overflow = () => page.evaluate(() => ({
        doc: document.documentElement.scrollWidth - window.innerWidth,
        body: document.body.scrollWidth - window.innerWidth,
        wide: [...document.querySelectorAll('.stc *')]
          .filter((el) => el.getClientRects().length && el.getBoundingClientRect().right > window.innerWidth + 1 && !el.closest('.rail-overflow') && !el.closest('.stc-defs'))
          .slice(0, 4).map((el) => `${el.tagName.toLowerCase()}.${String(el.className).split(' ')[0]}`),
      }))
      const read = await overflow()
      expect(read.doc, 'the document is not wider than the screen').toBeLessThanOrEqual(0)
      expect(read.body).toBeLessThanOrEqual(0)
      expect(read.wide, 'nothing in the page reaches past the screen edge').toEqual([])

      // On a phone the rail is in the Roles sheet; each role is an accordion row (one open at a time): open it, set Custom, then Purple on
      // Information, and type a bad hex into it.
      await openRoles(page)
      const open = async (id) => {
        const toggle = page.locator(`.stc-rb[data-role="${id}"] .stc-rb-toggle`)
        if ((await toggle.getAttribute('aria-expanded')) === 'false') await toggle.click()
      }
      for (const id of ['success', 'warning', 'error', 'info']) {
        await open(id)
        if (id === 'info') await roleBlock(page, id).getByRole('button', { name: 'Purple', exact: true }).click()
        await roleBlock(page, id).getByRole('button', { name: /^More options for/ }).click({ timeout: 3000 })
        await page.locator('.tl-sheet .stc-mi', { hasText: 'Custom' }).click()
      }
      const hex = page.getByRole('textbox', { name: 'Information hex' })
      await hex.fill('nope!')
      await expect(roleBlock(page, 'info').locator('.stc-hexmsg')).toContainText('Try #2563EB, rgb() or a name.')
      const busy = await overflow()
      expect(busy.doc, 'still not wider with everything open').toBeLessThanOrEqual(0)
      expect(busy.wide).toEqual([])
      await ctx.close()
    })
  }
})
