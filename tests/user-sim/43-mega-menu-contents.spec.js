// The mega menu shows the product, and says where to start.
//
// The "Index and stage" menu (SPEC.md, 06_mega_menu): an index of every tool by family on the left, a stage
// on the right that shows what the pointed or focused tool makes, a foot with the count and the links. This
// file guards what a person can rely on: the stage shows real values (never a drawing of them), every
// published guide is listed, Soon rows promise nothing, and the keyboard contract holds.
//
// THE KEYBOARD CONTRACT IS THE POINT OF THIS FILE, not a footnote: fifteen behaviours were verified by hand
// once and only three were ever committed as assertions, so any refactor of the panel could take the other
// twelve without a test going red. They are written down here against the markup that ships now.
//
// MUTATIONS (each should fail the named test, then be put back):
//   - Draw the stage's palette from anything but the brand's colours (Output in nav/MenuStage.jsx):
//     "the stage draws the brand's palette as real colours" fails.
//   - Take the foot's brand-kit button out of the keyboard ring (drop its `data-pnav-menuitem` in
//     MenuFoot, nav/MenuIndex.jsx): "the full keyboard contract" fails.
//   - Give `.mx-row` a `min-height` under 44px: "every row is one line and at least 44px tall" fails.
import { test, expect } from './base.js'
import { watch, go, signIn } from './helpers.js'
import { inkFor } from '../../src/utils/styleGuideExport.js'
import { contrastRatio } from '../../src/utils/colors.js'
import { LEARN_ARTICLES, readingMinutes } from '../../src/data/learnIndex.js'
import { createTools } from '../../src/data/toolTree.js'

// ── DRIVEN FROM AN APP ROUTE, NOT FROM '/' ───────────────────
//
// This menu belongs to the APP HEADER (PillNav). The front door is Spectrum and mounts a different nav with a
// full-screen menu and no .pnav-* markup, so these tests would assert the app header on the one page that
// deliberately does not have it. /discover is chromeless, public, and not a surface these tests read data from.
// The panel is built from the tool tree and is identical on every route that mounts it.
const MENU_ROUTE = '/discover'

const TRIGGERS = ['Create', 'Discover', 'Learn']
// "Create" is now "Tools" on the bar and in the sheet's segments; the panel's own region is labelled "Tools menu".
// Under 1100 Learn folds into More and has no arrow of its own.
const barLabel = (name) => (name === 'Create' ? 'Tools' : name)
const hasArrow = (name, width) => name !== 'Learn' || width >= 1100

// The sample brand the stage draws on while signed out (menuBrand.js): hand-checked, not derived, so the test
// cannot agree with a bug by working its expected value out the same way the code does.
const SAMPLE_PALETTE = [['Marigold', '#E8B23A'], ['Paper', '#F5F5F2'], ['Ledger', '#16171A'], ['Fern', '#2F6B4F'], ['Clay', '#C4664A']]
const asRgb = (hex) => {
  const n = parseInt(hex.replace('#', ''), 16)
  return `rgb(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255})`
}

// Nine shapes x three menus: the panel is the thing on screen from 900px (below that it is the sheet, which
// has its own coverage). Tall AND short pairs at the same width are deliberate: a height regression that only
// shows at 608 would otherwise pass at 768.
const DESKTOP_MATRIX = [
  { width: 1024, height: 768 }, { width: 1024, height: 608 }, { width: 1152, height: 864 },
  { width: 1280, height: 800 }, { width: 1280, height: 720 }, { width: 1366, height: 768 },
  { width: 1366, height: 608 }, { width: 1440, height: 900 }, { width: 1600, height: 1200 },
]

// A server-rendered control does nothing until React has attached to it; a React-bound prop is the signal.
const hydrated = (page, selector) => page.waitForFunction((sel) => {
  const el = document.querySelector(sel)
  return !!el && Object.keys(el).some((key) => key.startsWith('__reactProps$'))
}, selector)

/** Every menu item a person can actually reach: rendered ones, in DOM order. */
function ring(page) {
  return page.evaluate(() => [...document.querySelectorAll('#pnav-mega [data-pnav-menuitem]')]
    .filter((el) => el.getClientRects().length > 0)
    .map((el) => (el.getAttribute('aria-label') || el.textContent || '').trim()))
}

const focusedText = (page) => page.evaluate(() => (document.activeElement.getAttribute('aria-label') || document.activeElement.textContent || '').trim())

/**
 * Wait for the panel to STOP MOVING before measuring it: anything read between "the region is visible" and
 * "the animation is done" is the real geometry mid-animation. This waits on the animation LAYER
 * (getAnimations().finished), not a timeout a slower machine would invalidate.
 */
async function settle(page) {
  await page.locator('#pnav-mega').evaluate((el) => Promise.all(
    el.getAnimations({ subtree: true }).map((a) => a.finished.catch(() => {})),
  ))
}

/** The computed font-family of the site's two faces, read off probes that use the tokens. */
function fontFaces(page) {
  return page.evaluate(() => {
    const read = (token) => {
      const el = document.createElement('span')
      el.style.fontFamily = `var(${token})`
      document.body.appendChild(el)
      const family = getComputedStyle(el).fontFamily
      el.remove()
      return family
    }
    return { sans: read('--font'), mono: read('--mono') }
  })
}

/**
 * Every text node under `rootSelector` whose parent computes to the mono face, as "tag.class: text".
 * `skip` leaves out pictures of output (the stage's output box and the sheet's stills are aria-hidden
 * decoration, and the spec lets a value that stands alone, such as a hex or a gradient's CSS, be mono).
 */
async function monoText(page, rootSelector, skip) {
  const { mono } = await fontFaces(page)
  return page.evaluate(({ rootSelector: sel, mono: monoFamily, skip: skipSel }) => {
    const out = []
    for (const root of document.querySelectorAll(sel)) {
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
      for (let n = walker.nextNode(); n; n = walker.nextNode()) {
        const text = (n.textContent || '').trim()
        const el = n.parentElement
        if (!text || !el || el.closest('.pnav-prev') || (skipSel && el.closest(skipSel))) continue
        const family = getComputedStyle(el).fontFamily
        if (family === monoFamily || /mono|monospace|consolas|menlo/i.test(family)) {
          out.push(`${el.tagName.toLowerCase()}.${el.className}: ${text.slice(0, 40)}`)
        }
      }
    }
    return out
  }, { rootSelector, mono, skip: skip || null })
}

async function openWithPointer(page, name) {
  await hydrated(page, '.pnav-dest-arrow')
  await page.getByRole('button', { name: `${barLabel(name)} menu`, exact: true }).click()
  await expect(page.getByRole('region', { name: `${barLabel(name)} menu` })).toBeVisible()
  await settle(page)
}

/** Point at a row by its name and wait for the stage to follow. */
async function pointAt(page, name) {
  const row = page.locator('#pnav-mega .mx-row', { hasText: name }).first()
  await row.hover()
  await expect(page.locator('#pnav-mega .mx-st-name')).toHaveText(name)
  return row
}

/**
 * Enter dark by seeding storage and RELOADING. Stamping data-theme on <html> with setAttribute does not
 * re-render React, so a branch written that way asserts nothing; the boot script reads vs-t before first
 * paint, so seeding plus a reload is the only honest way in.
 */
async function enterDark(page) {
  await page.addInitScript(() => {
    try { localStorage.setItem('vs-t', 'dark') } catch { /* blocked storage */ }
  })
  await go(page, MENU_ROUTE)
  await expect.poll(() => page.evaluate(() => document.documentElement.getAttribute('data-theme'))).toBe('dark')
}

test.describe('the mega menu shows real contents and keeps its keyboard contract', () => {
  // ── The complaint: it read as a directory, not as this product ────────────

  test('the stage draws the brand\'s palette as real colours, not a drawing of one', async ({ page }) => {
    watch(page, 'a first-time visitor deciding whether this product is for them')
    await go(page, MENU_ROUTE)
    await openWithPointer(page, 'Create')
    await pointAt(page, 'Palette')

    // Five bands, each painted in the colour its own label names (un-fakeable: a decorative row of pleasant
    // rectangles fails here), on the sample brand while signed out, and the stage says so.
    const bands = page.locator('#pnav-mega .mx-st-out .mx-o-sw > div')
    await expect(bands).toHaveCount(5)
    const shown = await bands.evaluateAll((els) => els.map((el) => ({ name: el.querySelector('b').textContent, hex: el.querySelector('span').textContent, bg: getComputedStyle(el).backgroundColor, ink: getComputedStyle(el).color })))
    expect(shown.map((b) => [b.name, b.hex.toUpperCase()])).toEqual(SAMPLE_PALETTE)
    expect(shown.map((b) => b.bg)).toEqual(SAMPLE_PALETTE.map(([, hex]) => asRgb(hex)))
    // The label is in the ink the exporter chooses for that fill: the claim the colour page makes.
    expect(shown.map((b) => b.ink)).toEqual(SAMPLE_PALETTE.map(([, hex]) => (inkFor(hex).ink === '#000000' ? 'rgb(0, 0, 0)' : 'rgb(255, 255, 255)')))
    await expect(page.locator('#pnav-mega .mx-st-cap')).toHaveText('Shown on a sample brand')
    // The picture is decoration of the sentence beside it, so a screen reader skips it.
    await expect(page.locator('#pnav-mega .mx-st-out')).toHaveAttribute('aria-hidden', 'true')
  })

  test('the stage computes a contrast ratio from the brand it draws on', async ({ page }) => {
    watch(page, 'a designer checking the menu does not make numbers up')
    await go(page, MENU_ROUTE)
    await openWithPointer(page, 'Create')
    await pointAt(page, 'Contrast Checker')
    // Marigold on Paper: the first two colours of the sample brand. The ratio is floored to one decimal.
    const ratio = contrastRatio(SAMPLE_PALETTE[0][1], SAMPLE_PALETTE[1][1])
    const shown = `${(Math.floor(ratio * 10) / 10).toFixed(1)}:1`
    await expect(page.locator('#pnav-mega .mx-o-big')).toHaveText(shown)
    const grade = ratio >= 7 ? 'AAA' : ratio >= 4.5 ? 'AA' : ratio >= 3 ? 'AA large text only' : 'Fails'
    await expect(page.locator('#pnav-mega .mx-st-out')).toContainText(`Marigold on Paper: ${grade}.`)
  })

  // The old test counted the palettes and gradients in Discover's promo pane. The Index and stage menu has no
  // such counts (SPEC.md:32: Discover keeps its promo title, blurb and button as the resting stage), so what is
  // kept is the part that still exists: the library count, and the way in.
  test('the Discover menu counts its libraries from the tree and offers the way in', async ({ page }) => {
    watch(page, 'a designer scanning for something worth a tab')
    await go(page, MENU_ROUTE)
    await openWithPointer(page, 'Discover')

    const libraries = page.locator('#pnav-mega .mx-fam', { has: page.locator('h3', { hasText: 'Libraries' }) }).locator('.mx-row')
    await expect(libraries.first()).toHaveText('Palette Library')
    expect(await libraries.count(), 'the Libraries family lists the five libraries').toBe(5)
    const words = ['Zero', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten']
    await expect(page.locator('#pnav-mega .mx-foot .mx-note')).toHaveText(`${words[await libraries.count()]} libraries, free to browse.`)
    const cta = page.locator('#pnav-mega .mx-stage .mx-btn')
    await expect(cta).toHaveText(/Open Discover/)
    await expect(cta).toHaveAttribute('href', '/discover')
  })

  // Learn is BUILT: every guide is listed under its own page title, and the read time follows from the
  // article's measured word count, never typed.
  test('the Learn menu lists every published guide, and the stage gives each its reading time', async ({ page }) => {
    watch(page, 'a visitor checking whether the guides exist yet')
    await go(page, MENU_ROUTE)
    await openWithPointer(page, 'Learn')

    for (const a of LEARN_ARTICLES) {
      const row = page.locator(`#pnav-mega a.mx-row[href="/learn/${a.slug}"]`)
      await expect(row, `${a.slug} is not offered in the Learn menu`).toHaveText(a.title)
    }
    await expect(page.locator('#pnav-mega a.mx-row[data-row-id^="learn-"]')).toHaveCount(LEARN_ARTICLES.length)
    await expect(page.locator('#pnav-mega .mx-foot a', { hasText: 'See all guides' })).toBeVisible()
    // The resting stage points at the whole shelf.
    const cta = page.locator('#pnav-mega .mx-stage .mx-btn')
    await expect(cta).toHaveText('Read the guides')
    await expect(cta).toHaveAttribute('href', '/learn')
    for (const a of LEARN_ARTICLES) {
      await page.locator(`#pnav-mega a.mx-row[href="/learn/${a.slug}"]`).hover()
      await expect(page.locator('#pnav-mega .mx-st-mins')).toHaveText(`${readingMinutes(a.words)} min read`)
    }
  })

  test('the Create menu launches the guided path from its foot', async ({ page }) => {
    watch(page, 'a new visitor asking which tool to open first')
    await go(page, MENU_ROUTE)
    await openWithPointer(page, 'Create')
    // The promo pane became a foot link (SPEC.md:32); it starts the same walkthrough.
    const cta = page.locator('#pnav-mega .mx-foot').getByRole('button', { name: /Build a brand kit|Resume:/ })
    await expect(cta).toBeVisible()
    await cta.click()
    await expect.poll(() => new URL(page.url()).pathname).toBe('/create/palette')
    await expect(page.getByRole('region', { name: 'Brand kit walkthrough' })).toBeVisible()
  })

  // Family labels are quiet captions in the body face: one colour, no rule, sentence case, untracked, never
  // mono. (Built at 14px/600; the old 12px/500 was the old menu's role.)
  test('family labels are quiet captions in the body face: one colour, no rule, sentence case', async ({ page }) => {
    watch(page, 'a scanner trying to tell the families apart')
    await go(page, MENU_ROUTE)
    await openWithPointer(page, 'Create')
    const faces = await fontFaces(page)
    const labels = await page.locator('#pnav-mega .mx-fam h3').evaluateAll((els) => els.map((el) => {
      const cs = getComputedStyle(el)
      return {
        text: el.textContent, color: cs.color, size: cs.fontSize, weight: cs.fontWeight, family: cs.fontFamily,
        transform: cs.textTransform, spacing: cs.letterSpacing, rule: getComputedStyle(el, '::before').content,
      }
    }))
    // Signed out, so a family made only of soon tools is not drawn: Colour, Typography, Icons, Media, AI.
    expect(labels.map((l) => l.text)).toEqual(['Colour', 'Typography', 'Icons', 'Media', 'AI'])
    expect(new Set(labels.map((l) => l.color)).size).toBe(1)
    for (const l of labels) {
      expect(l.size, `${l.text} is not 14px`).toBe('14px')
      expect(l.weight, `${l.text} is not weight 600`).toBe('600')
      expect(l.family, `${l.text} is not in the body face`).toBe(faces.sans)
      expect(l.family, `${l.text} is in the mono face`).not.toBe(faces.mono)
      expect(l.transform).toBe('none')
      expect(['normal', '0px'], `${l.text} is tracked`).toContain(l.spacing)
      // "AI" is an acronym; anything longer typed in capitals is not sentence case.
      expect(l.text === l.text.toUpperCase() && l.text.length > 3, `${l.text} is typed in capitals`).toBe(false)
      expect(['none', 'normal']).toContain(l.rule)
    }
  })

  // Mono stays only for a value that stands alone, and the index and the resting stage show none. What the stage
  // draws as output (a hex, a gradient's CSS, scale steps) is the one place left out.
  test('no text in any desktop menu is set in the mono face outside the stage\'s output, and the tags are sentence case', async ({ page }) => {
    watch(page, 'a visitor reading all three menus')
    await go(page, MENU_ROUTE)
    for (const name of TRIGGERS) {
      await page.keyboard.press('Escape')
      await openWithPointer(page, name)
      expect(await monoText(page, '.pnav-menu', '.mx-st-out'), `mono text in the ${name} menu`).toEqual([])
      const first = page.locator('#pnav-mega .mx-row').first()
      await first.hover()
      await expect(page.locator('#pnav-mega .mx-st-name')).toHaveText((await first.textContent()).trim())
      expect(await monoText(page, '.pnav-menu', '.mx-st-out'), `mono prose on the ${name} stage`).toEqual([])
      const tags = await page.locator('.pnav-menu .mx-tag').evaluateAll((els) => els.map((el) => {
        const cs = getComputedStyle(el)
        return { text: el.textContent, size: cs.fontSize, transform: cs.textTransform, spacing: cs.letterSpacing, rowSpacing: getComputedStyle(el.closest('.mx-row')).letterSpacing }
      }))
      if (name === 'Create') expect(tags.map((t) => t.text), 'the 3D Model Converter carries its Beta tag').toContain('Beta')
      for (const t of tags) {
        expect(t.size, `${t.text} tag is not 12px`).toBe('12px')
        expect(t.transform).toBe('none')
        // The tag adds no tracking of its own: it carries its row's -.01em (-0.17px on a 17px row), never positive.
        expect(parseFloat(t.spacing) || 0, 'a tag is tracked out').toBeLessThanOrEqual(0)
        expect(t.spacing, 'a tag has exactly its row\'s tracking').toBe(t.rowSpacing)
      }
    }
  })

  // ── The fifteen-part keyboard contract, on the new markup ────────────────

  test('the full keyboard contract survives the restructure', async ({ page }) => {
    watch(page, 'a keyboard-first designer')
    await go(page, MENU_ROUTE)
    await hydrated(page, '.pnav-dest-arrow')

    const create = page.getByRole('button', { name: 'Tools menu', exact: true })
    const discover = page.getByRole('button', { name: 'Discover menu', exact: true })
    const learn = page.getByRole('button', { name: 'Learn menu', exact: true })
    const menu = page.getByRole('region', { name: 'Tools menu' })

    // 13 + 14 · the disclosure contract, closed.
    await expect(create).toHaveAttribute('aria-expanded', 'false')
    expect(await create.getAttribute('aria-controls')).toBeNull()

    // 1 · ArrowDown opens and enters at the top.
    await create.focus()
    await create.press('ArrowDown')
    await expect(menu).toBeVisible()
    // 13 + 14 · and open.
    await expect(create).toHaveAttribute('aria-expanded', 'true')
    await expect(create).toHaveAttribute('aria-controls', 'pnav-mega')

    const items = await ring(page)
    expect(items.length).toBeGreaterThan(5)

    // WHAT IS IN THE RING, not just how many. Every assertion below reads items[0] and items[at end] back out
    // of the live DOM, so on its own the walk would pass against a ring that had silently lost members. These
    // names are the contract: the foot's brand-kit button and view-all are the panel's two exits.
    const names = items.join(' | ')
    expect(names, 'the guided path fell out of the keyboard ring').toMatch(/Build a brand kit|Resume:/)
    expect(names, 'the view-all fell out of the keyboard ring').toContain('View all tools')
    // The ring opens on the first TOOL (a keyboard user must not Tab into a 1040px panel at its far right and
    // walk back left, WCAG 2.4.3) and ends on the foot's last link.
    expect(items[0]).toContain('Palette')
    expect(items[items.length - 1]).toMatch(/Build a brand kit|Resume:/)
    // The trigger handler focuses inside requestAnimationFrame twice over, so every assertion that follows a
    // trigger key has to settle rather than read the first frame. Arrow keys WITHIN the panel move focus
    // synchronously and are asserted directly.
    await expect.poll(() => focusedText(page)).toBe(items[0])

    // The stage's own controls are in the ring once a row is live: Open is reachable without a pointer.
    await expect(page.locator('#pnav-mega .mx-st-act .mx-btn')).toHaveText('Open Palette')
    expect(await ring(page)).toContain('Open Palette')
    expect(await ring(page)).toContain('Pin Palette')

    // 5 · ArrowDown walks forward.
    await page.keyboard.press('ArrowDown')
    expect(await focusedText(page)).toBe(items[1])

    // 6 · ArrowUp walks back, and wraps off the top.
    await page.keyboard.press('ArrowUp')
    expect(await focusedText(page)).toBe(items[0])
    await page.keyboard.press('ArrowUp')
    expect(await focusedText(page)).toBe(items[items.length - 1])

    // 7 + 8 · Home and End.
    await page.keyboard.press('Home')
    expect(await focusedText(page)).toBe(items[0])
    await page.keyboard.press('End')
    expect(await focusedText(page)).toBe(items[items.length - 1])

    // 11 · Shift+Tab off the first item returns to the trigger that owns it.
    await page.keyboard.press('Home')
    await page.keyboard.press('Shift+Tab')
    await expect(create).toBeFocused()

    // 10 · forward Tab off an open trigger bridges into the panel it opened, rather than landing on the next
    // trigger (the panel is rendered after </nav>, so nothing but this handler puts it in reach).
    await page.keyboard.press('Tab')
    await expect.poll(() => focusedText(page)).toBe(items[0])

    // 12 · Tab off the last item closes the menu and carries on along the bar.
    await page.keyboard.press('End')
    await page.keyboard.press('Tab')
    await expect(menu).toBeHidden()
    await expect(create).toHaveAttribute('aria-expanded', 'false')

    // 9 · Escape closes and gives focus back to the control that owns the layer.
    await create.focus()
    await create.press('ArrowDown')
    await expect(menu).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(menu).toBeHidden()
    await expect(create).toBeFocused()

    // 2 · ArrowUp opens and enters at the last ROW (the bottom of the index, not the foot).
    await create.press('ArrowUp')
    await expect(menu).toBeVisible()
    await expect.poll(() => page.evaluate(() => document.activeElement.closest('.mx-row')?.getAttribute('data-row-id') || null)).not.toBeNull()
    await page.keyboard.press('Escape')

    // 3 + 4 · Left/Right walk the three triggers, and wrap both ways.
    await create.focus()
    await create.press('ArrowRight')
    await expect(discover).toBeFocused()
    await discover.press('ArrowRight')
    await expect(learn).toBeFocused()
    await learn.press('ArrowRight')
    await expect(create).toBeFocused()
    await create.press('ArrowLeft')
    await expect(learn).toBeFocused()
  })

  test('the Soon tag adds no focus stop, and a Soon row says so without an Open button', async ({ page }) => {
    watch(page, 'a keyboard user tabbing past what is not built yet')
    // Unfinished rows are an admin-only sight (128-soon-pages-hidden.spec.js).
    await signIn(page, { admin: true })
    await go(page, MENU_ROUTE)
    // Create lists no Soon tool while its unbuilt ones are hidden (toolTree `hidden: true`), so the Soon row
    // under test lives in Discover (Collections). Asserted, so this cannot quietly go vacuous.
    expect(createTools().filter((t) => t.soon), 'Create lists no Soon tool while the unbuilt ones are hidden').toHaveLength(0)
    await openWithPointer(page, 'Discover')

    const soonRow = page.locator('#pnav-mega .mx-row[data-soon]').first()
    await expect(soonRow.locator('.mx-tag')).toHaveCount(1)
    await soonRow.focus()
    // Soon: dim, no moment, and the stage says "Coming soon" with no Open button (SPEC.md section 3).
    await expect(page.locator('#pnav-mega .mx-st-desc')).toHaveText('Coming soon')
    await expect(page.locator('#pnav-mega .mx-stage .mx-btn')).toHaveCount(0)

    const before = await focusedText(page)
    await page.keyboard.press('Tab')
    const after = await focusedText(page)

    // The tag is inside the row it qualifies, so a tabindex on it would put a stop between the tool and the
    // next one. Focus must skip straight past.
    expect(after).not.toBe(before)
    const isTag = await page.evaluate(() => document.activeElement.classList.contains('mx-tag'))
    expect(isTag).toBe(false)
  })

  // The ring filter matters the moment a layout hides something, so this hides a row and proves Home steps over it.
  test('the keyboard ring skips items the layout has hidden', async ({ page }) => {
    watch(page, 'a keyboard user on a small laptop')
    await go(page, MENU_ROUTE)
    await hydrated(page, '.pnav-dest-arrow')
    const create = page.getByRole('button', { name: 'Tools menu', exact: true })
    await create.focus()
    await create.press('ArrowDown')
    await expect(page.getByRole('region', { name: 'Tools menu' })).toBeVisible()
    // Park focus on the third row, hide the first, then Home: the ring must land on the second row, never on
    // the hidden one (a silent no-op).
    const second = await page.evaluate(() => {
      const rows = [...document.querySelectorAll('#pnav-mega [data-pnav-menuitem]')]
      rows[2].focus()
      rows[0].style.display = 'none'
      return rows[1].textContent.trim()
    })
    await page.keyboard.press('Home')
    expect(await focusedText(page)).toBe(second)
    const onBody = await page.evaluate(() => document.activeElement === document.body)
    expect(onBody).toBe(false)
  })

  // ── Both themes are shipped surfaces ─────────────────────────────────────

  test('the panel and its stage hold up in dark theme', async ({ page }) => {
    watch(page, 'a designer who works at night')
    await enterDark(page)
    await openWithPointer(page, 'Create')
    await pointAt(page, 'Palette')

    // Dark panels use the 1px border alone, with no shadow (SPEC.md:101).
    const frame = await page.locator('#pnav-mega').evaluate((el) => { const cs = getComputedStyle(el); return { shadow: cs.boxShadow, border: cs.borderTopWidth } })
    expect(frame).toEqual({ shadow: 'none', border: '1px' })

    // The sample palette opens on near-black Ledger, which a black hairline could not separate from a dark
    // stage, so every band carries its own inset edge (SPEC.md:109).
    const shadows = await page.locator('#pnav-mega .mx-o-sw > div').evaluateAll((els) => els.map((el) => getComputedStyle(el).boxShadow))
    expect(shadows).toHaveLength(5)
    for (const s of shadows) expect(s, 'a band lost its hairline').not.toBe('none')
    await expect(page.locator('#pnav-mega .mx-st-out')).toBeVisible()
    await expect(page.locator('#pnav-mega .mx-stage .mx-btn')).toHaveText('Open Palette')

    // And the keyboard contract is not a light-theme feature.
    const create = page.getByRole('button', { name: 'Tools menu', exact: true })
    await page.keyboard.press('Escape')
    await create.focus()
    await create.press('ArrowDown')
    const darkRing = await ring(page)
    await expect.poll(() => focusedText(page)).toBe(darkRing[0])
    await page.keyboard.press('Escape')
    await expect(create).toBeFocused()
  })

  // Nine shapes across the range where the desktop panel is the thing on screen, times the three menus.
  test('every section still opens and closes cleanly across all 27 viewport-by-menu combinations', async ({ page }) => {
    watch(page, 'a visitor on whatever machine they happen to own')
    test.setTimeout(15000 + DESKTOP_MATRIX.length * 9000)
    for (const size of DESKTOP_MATRIX) {
      await page.setViewportSize(size)
      await go(page, MENU_ROUTE)
      for (const name of TRIGGERS.filter((n) => hasArrow(n, size.width))) {
        await openWithPointer(page, name)
        const panel = page.locator('#pnav-mega')
        const box = await panel.boundingBox()
        // A fixed panel taller than the space it has simply clips with no scrollbar to recover the bottom. The
        // panel scrolls, stays inside the screen, and its foot can be brought into view.
        expect(box.y + box.height,
          `${name} at ${size.width}x${size.height} runs past the bottom`).toBeLessThanOrEqual(size.height + 1)
        const foot = panel.locator('.mx-foot')
        await expect(foot).toBeVisible()
        await foot.scrollIntoViewIfNeeded()
        const footBox = await foot.boundingBox()
        expect(footBox.y + footBox.height, `${name} at ${size.width}x${size.height}: the foot cannot be reached`).toBeLessThanOrEqual(size.height + 1)

        // NOTHING MAY CLIP: -webkit-line-clamp and ellipsis render overflow as a tidy dot dot dot that looks
        // deliberate in a screenshot. Measured: no ellipsis on the stage, no stage text wider than its box.
        const clipped = await panel.evaluate((el) => [...el.querySelectorAll('.mx-stage *')]
          .filter((d) => getComputedStyle(d).textOverflow === 'ellipsis' || (d.children.length === 0 && d.scrollWidth > d.clientWidth + 1))
          .map((d) => d.textContent))
        expect(clipped, `${name} at ${size.width}x${size.height} clipped stage text`).toEqual([])

        // A row is at least 44px (SPEC.md:105); a guide title that wraps grows the row.
        const short = await panel.evaluate((el) => [...el.querySelectorAll('.mx-row')]
          .filter((r) => r.getBoundingClientRect().height < 43.5)
          .map((r) => r.textContent.trim()))
        expect(short,
          `${name} at ${size.width}x${size.height} has a row under 44px`,
        ).toEqual([])
        // And no row runs out of the index into the stage.
        const spill = await panel.evaluate((el) => {
          const index = el.querySelector('.mx-index').getBoundingClientRect()
          return [...el.querySelectorAll('.mx-row')].filter((r) => r.getBoundingClientRect().right > index.right + 1).map((r) => r.textContent.trim())
        })
        expect(spill, `${name} at ${size.width}x${size.height} has a row past the index`).toEqual([])

        await page.keyboard.press('Escape')
      }
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      )
      expect(overflow, `${size.width} should not scroll horizontally`).toBeLessThanOrEqual(1)
    }
  })

  // ── Rows say what they are; the stage says what they do ──────────────────

  test('a Soon row never describes what it will do once it exists', async ({ page }) => {
    watch(page, 'an admin checking what the unbuilt rows say')
    await signIn(page, { admin: true })
    await go(page, MENU_ROUTE)

    for (const name of ['Create', 'Discover']) {
      await openWithPointer(page, name)
      const soon = page.locator('#pnav-mega .mx-row[data-soon]')
      // Create's unbuilt tools are hidden from the menu, so it shows exactly as many Soon rows as the data lists
      // (none today); Discover still has its Collections row, so it must show at least one.
      if (name === 'Create') expect(await soon.count(), 'Create Soon rows match the listed Soon tools').toBe(createTools().filter((t) => t.soon).length)
      else expect(await soon.count(), `${name} has Soon rows to check`).toBeGreaterThan(0)
      // A sentence about an unbuilt tool is a claim about something that does not exist: the stage says
      // "Coming soon" and draws nothing, for every Soon row.
      for (const row of await soon.all()) {
        await row.hover()
        await expect(page.locator('#pnav-mega .mx-st-desc'), `${name}: a Soon row describes itself`).toHaveText('Coming soon')
        await expect(page.locator('#pnav-mega .mx-st-out')).toHaveCount(0)
      }
      await page.keyboard.press('Escape')
    }
  })

  test('Learn separates the guides that exist from the topics that do not', async ({ page }) => {
    watch(page, 'an admin checking whether the guides exist yet')
    await signIn(page, { admin: true })
    await go(page, MENU_ROUTE)
    await openWithPointer(page, 'Learn')

    // A Soon topic must never become clickable and a published guide must never be marked Soon. Learn's unbuilt
    // topics are not shown at all now (019ee0b4e removed the "Coming:" line): no Soon rows, no coming line.
    await expect(page.locator('#pnav-mega .mx-row[data-soon]')).toHaveCount(0)
    await expect(page.locator('#pnav-mega .mx-coming')).toHaveCount(0)

    for (const article of LEARN_ARTICLES) {
      const row = page.locator(`#pnav-mega a.mx-row[href="/learn/${article.slug}"]`)
      await expect(row, `${article.slug} is not offered in the Learn menu`).toBeVisible()
      await expect(row).not.toHaveAttribute('data-soon', /.*/)
      // The row carries the guide's own page title (navLabel is the short form).
      await expect(row).toHaveText(article.title)
    }
  })

  // The guide rows carry the page's own long title in a two-column list, so a title wraps onto a second line
  // instead of an ellipsis. The panel is one frame (min(1040px, screen - 32px)).
  for (const width of [1440, 1280, 1100]) {
    test(`Learn menu at ${width}: guide titles wrap whole (at most two lines) and the read time on the stage is not clipped`, async ({ page }) => {
      watch(page, 'a desktop reader opening the Learn menu')
      await page.setViewportSize({ width, height: 900 })
      await go(page, MENU_ROUTE)
      await openWithPointer(page, 'Learn')
      const m = await page.evaluate(() => {
        const index = document.querySelector('#pnav-mega .mx-index').getBoundingClientRect()
        return [...document.querySelectorAll('#pnav-mega a.mx-row[data-row-id^="learn-"]')].map((a) => {
          const nm = a.querySelector('.mx-nm')
          const lh = parseFloat(getComputedStyle(nm).lineHeight) || parseFloat(getComputedStyle(a).fontSize) * 1.3
          return {
            href: a.getAttribute('href'),
            lines: Math.round(nm.getBoundingClientRect().height / lh),
            titleCut: nm.scrollWidth > nm.clientWidth + 1 || nm.scrollHeight > nm.clientHeight + 1,
            ellipsis: getComputedStyle(nm).textOverflow === 'ellipsis',
            past: a.getBoundingClientRect().right > index.right + 1,
          }
        })
      })
      expect(m.length, 'no guide rows were found').toBe(LEARN_ARTICLES.length)
      for (const r of m) {
        expect(r.lines, `${r.href} title runs over two lines`).toBeLessThanOrEqual(2)
        expect(r.titleCut, `${r.href} title is clipped`).toBe(false)
        expect(r.ellipsis, `${r.href} title ends in an ellipsis`).toBe(false)
        expect(r.past, `${r.href} runs past the index`).toBe(false)
      }
      await page.locator('#pnav-mega a.mx-row[data-row-id^="learn-"]').first().hover()
      const mins = page.locator('#pnav-mega .mx-st-mins')
      await expect(mins).toHaveText(/^\d+ min read$/)
      const cut = await mins.evaluate((el) => el.scrollWidth > el.clientWidth + 1 || el.getBoundingClientRect().right > document.querySelector('#pnav-mega').getBoundingClientRect().right)
      expect(cut, 'the read time is clipped').toBe(false)
    })
  }

  // A row is a name (and a tag): the sentence about it lives on the stage, so nothing in the index can fall
  // through to landing-page copy.
  test('no row carries a description, in any menu; the stage carries it instead', async ({ page }) => {
    watch(page, 'a scanner reading the menu')
    await go(page, MENU_ROUTE)
    for (const name of TRIGGERS) {
      await openWithPointer(page, name)
      const rows = await page.locator('#pnav-mega .mx-row').evaluateAll((els) => els.map((el) => ({ text: el.textContent.trim(), label: el.querySelector('.mx-nm').textContent.trim() })))
      expect(rows.length).toBeGreaterThan(3)
      for (const r of rows) expect(r.text.replace(r.label, '').trim(), `${r.label} carries more than its name`).toMatch(/^(Beta|Soon)?$/)
      await expect(page.locator('#pnav-mega .pnav-tool-desc')).toHaveCount(0)
      await page.locator('#pnav-mega .mx-row').first().hover()
      await expect(page.locator('#pnav-mega .mx-st-desc')).not.toHaveText('')
      await page.keyboard.press('Escape')
    }
  })

  test('every row is one line and at least 44px tall', async ({ page }) => {
    watch(page, 'a scanner reading the menu')
    await go(page, MENU_ROUTE)
    await openWithPointer(page, 'Create')
    const heights = await page.evaluate(() => [...new Set([...document.querySelectorAll('#pnav-mega .mx-row')]
      .map((r) => Math.round(r.getBoundingClientRect().height)))])
    expect(heights).toEqual([44])
    const wrapped = await page.evaluate(() => [...document.querySelectorAll('#pnav-mega .mx-nm')]
      .filter((l) => l.getClientRects().length > 1).map((l) => l.textContent))
    expect(wrapped).toEqual([])
  })
})

// ── Layout: the stage answers the row, and every row has its own glyph ─────
test.describe('layout: the stage answers the row, and every row has its own glyph', () => {
  const stageName = (page) => page.locator('#pnav-mega .mx-st-name')
  const readout = (page) => page.locator('#pnav-mega #pnav-readout')

  test('hovering a row says what it is for, and the stage keeps the tool so the pointer can reach Open', async ({ page }) => {
    watch(page, 'a visitor pointing at one tool')
    await go(page, MENU_ROUTE)
    await openWithPointer(page, 'Create')
    const note = await page.locator('#pnav-mega .mx-foot .mx-note').innerText()
    const row = page.locator('#pnav-mega .mx-row').nth(1)
    const label = (await row.locator('.mx-nm').innerText()).trim()
    await expect(stageName(page), 'at rest the stage is not about any one tool').toHaveCount(0)
    await row.hover()
    await expect(stageName(page), 'the stage did not answer the pointer').toHaveText(label)
    await expect(readout(page)).not.toHaveText('')
    // The row is described by the sentence on the stage.
    await expect(row).toHaveAttribute('aria-describedby', 'pnav-readout')
    // Travel from the row to the stage, inside the menu so it does not close: the stage keeps the tool, so
    // Open and the star are there to be reached.
    await page.locator('#pnav-mega .mx-stage .mx-btn').hover()
    await expect(stageName(page), 'the stage dropped the tool when the pointer left the row').toHaveText(label)
    await expect(page.locator('#pnav-mega .mx-stage .mx-btn')).toHaveText(`Open ${label}`)
    // The foot's line does not follow the pointer.
    expect(await page.locator('#pnav-mega .mx-foot .mx-note').innerText()).toBe(note)
  })

  test('keyboard focus on a row says the same at once, and focus leaving it ends its moment', async ({ page }) => {
    watch(page, 'a keyboard user moving through the tools')
    await go(page, MENU_ROUTE)
    await openWithPointer(page, 'Create')
    const row = page.locator('#pnav-mega .mx-row').nth(2)
    const label = (await row.locator('.mx-nm').innerText()).trim()
    await expect(row).not.toHaveAttribute('data-live', /.*/)
    await row.focus()
    await expect(stageName(page), 'focus did not reach the stage').toHaveText(label)
    await expect(row, 'a focused row plays its moment').toHaveAttribute('data-live', '')
    await expect(row).toHaveAttribute('aria-describedby', 'pnav-readout')
    // Focus moves on to a foot link: the row's moment ends, the stage keeps the tool.
    await page.locator('#pnav-mega .mx-foot a').first().focus()
    await expect(row, 'the moment kept playing after focus left').not.toHaveAttribute('data-live', /.*/)
    await expect(stageName(page)).toHaveText(label)
  })

  // The old test counted live and beta tools in Create's foot. Create's foot now names a consequence instead
  // ("Star a tool here and it joins your dashboard pins.", SPEC.md:111); the count line moved to the phone
  // sheet's head ("13 tools and one in beta", SPEC.md:94), which the phone tests below check. Discover's and
  // Learn's foot counts are checked in v3-mega.spec.js.

  test('no two rows in one menu share a glyph', async ({ page }) => {
    watch(page, 'a scanner telling the rows apart by icon')
    await go(page, MENU_ROUTE)
    // Learn's guides share the one guide glyph by design (SPEC.md:88: Guides and Design Principles share a moment), so only Create and Discover are checked.
    for (const name of ['Create', 'Discover']) {
      await openWithPointer(page, name)
      const glyphs = await page.locator('#pnav-mega .mx-row .mx-gl svg').evaluateAll((els) => els.map((el) => el.innerHTML))
      if (name === 'Create') expect(glyphs.length, 'Create drew no glyphs').toBeGreaterThan(8)
      const seen = new Set()
      const dupes = glyphs.filter((g) => (seen.has(g) ? true : (seen.add(g), false)))
      expect(dupes.length, `${name} has rows that share a glyph`).toBe(0)
      await page.keyboard.press('Escape')
    }
  })

  test('Create\'s view-all goes to /tools', async ({ page }) => {
    watch(page, 'a visitor wanting the whole tool list')
    await go(page, MENU_ROUTE)
    await openWithPointer(page, 'Create')
    const link = page.locator('#pnav-mega .mx-foot a', { hasText: 'View all tools' })
    await expect(link).toHaveAttribute('href', '/tools')
    await link.click()
    await expect.poll(() => new URL(page.url()).pathname).toBe('/tools')
  })

  // The old "at 768 the brand-kit sentence wraps in full" test is deleted: the brand-kit promo pane is a foot
  // link now (SPEC.md:32), a single line with no sentence to wrap, and below 900px the sheet replaces the panel
  // (SPEC.md:93). Its intent, nothing cut off at tablet width, is the 768 drawer check in 262-mega-menu-polish.
})

test.describe('layout: the phone sheet is three segments over one list of 52px rows', () => {
  test.use({ viewport: { width: 390, height: 844 } })

  async function openSheet(page) {
    await go(page, '/create/palette')
    await hydrated(page, '.pnav-tabs .pnav-tab--menu')
    await page.locator('nav.pnav-tabs').getByRole('button', { name: 'Menu', exact: true }).click()
    await expect(page.locator('.pnav-sheet .pnav-acc-trigger')).toHaveCount(3)
  }
  const segs = (page) => page.locator('.pnav-sheet .pnav-acc-trigger')
  const tops = (page) => segs(page).evaluateAll((els) => els.map((el) => {
    const r = el.getBoundingClientRect()
    return { top: Math.round(r.top * 10) / 10, height: Math.round(r.height * 10) / 10 }
  }))

  test('the segments are 44px or taller and share one top, on every tab', async ({ page }) => {
    watch(page, 'a phone visitor switching between tabs')
    await openSheet(page)
    await expect(page.locator('.pnav-sheet .mx-sh-row').first()).toBeVisible()
    await page.waitForTimeout(300)
    const first = await tops(page)
    for (const s of first) expect(s.height, 'a segment is under the 44px target').toBeGreaterThanOrEqual(44)
    expect(new Set(first.map((s) => s.top)).size, 'the segments do not share one top').toBe(1)
    for (const name of ['Discover', 'Learn', 'Create']) {
      await segs(page).filter({ hasText: barLabel(name) }).click()
      await expect(segs(page).filter({ hasText: barLabel(name) })).toHaveAttribute('aria-pressed', 'true')
      expect(await tops(page), `the segments moved when ${name} opened`).toEqual(first)
    }
  })

  test('the open segment does nothing when pressed, and the others are buttons in tab order', async ({ page }) => {
    watch(page, 'a keyboard user on the phone sheet')
    await openSheet(page)
    const create = segs(page).filter({ hasText: 'Tools' })
    await expect(create).toHaveAttribute('aria-pressed', 'true')
    await create.click()
    await expect(create, 'pressing the open segment closed it').toHaveAttribute('aria-pressed', 'true')
    await expect(page.locator('.pnav-sheet .pnav-acc-panel')).toHaveCount(1)
    for (let i = 0; i < 3; i += 1) expect(await segs(page).nth(i).evaluate((el) => el.tagName + el.tabIndex)).toBe('BUTTON0')
    await segs(page).filter({ hasText: 'Discover' }).focus()
    await page.keyboard.press('Enter')
    await expect(segs(page).filter({ hasText: 'Discover' })).toHaveAttribute('aria-pressed', 'true')
    await expect(create).toHaveAttribute('aria-pressed', 'false')
  })

  // The old 2-column grid of 56px rows, with an odd last tool spanning both columns, is gone by design: the
  // sheet's families are one column of 52px rows (SPEC.md:94), and 7 or more full rows show at 390x844
  // (SPEC.md acceptance 1a).
  test('each family is a column of 52px rows, and seven or more rows show in full at 390x844', async ({ page }) => {
    watch(page, 'a phone visitor scanning the Create tools')
    await openSheet(page)
    await expect(page.locator('.pnav-sheet .mx-sh-row').first()).toBeVisible()
    await page.waitForTimeout(300)
    const fams = await page.locator('.pnav-sheet .mx-sh-fam').evaluateAll((els) => els.map((fam) => ({
      label: fam.querySelector('h3').textContent,
      rows: [...fam.querySelectorAll('.mx-sh-row')].map((row) => { const r = row.getBoundingClientRect(); return { h: Math.round(r.height * 10) / 10, w: Math.round(r.width) } }),
      width: Math.round(fam.getBoundingClientRect().width),
    })))
    expect(fams.length).toBeGreaterThan(3)
    for (const fam of fams) {
      for (const r of fam.rows) {
        expect(r.h, `${fam.label} has a row that is not 52px`).toBeGreaterThanOrEqual(51.5)
        expect(r.w, `${fam.label}: a row does not take the whole column`).toBeGreaterThanOrEqual(fam.width - 1)
      }
    }
    const full = await page.evaluate(() => {
      const scroller = document.querySelector('.pnav-sheet .mx-sheet-scroll').getBoundingClientRect()
      return [...document.querySelectorAll('.pnav-sheet .mx-sh-row')].filter((r) => { const b = r.getBoundingClientRect(); return b.top >= scroller.top - 0.5 && b.bottom <= scroller.bottom + 0.5 }).length
    })
    expect(full, 'full rows visible without scrolling').toBeGreaterThanOrEqual(7)
  })

  // The old test looked for a 44px "Open Discover" / "Read the guides" pill in each tab. The sheet has no promo
  // pill (SPEC.md:94: head, segments, pins, families, then a foot of short links), so what is checked is what
  // takes its place: the pins row, and the foot's links, all 44px targets that go to the right place.
  test('each tab carries a row of 44px pins and a foot of 44px links that go where they say', async ({ page }) => {
    watch(page, 'a phone visitor wanting the next step on each tab')
    await openSheet(page)
    const cases = [
      ['Create', ['All tools', 'Build a brand kit']],
      ['Discover', ['All discover tools']],
      ['Learn', ['All guides']],
    ]
    const hrefs = { Create: '/tools', Discover: '/discover', Learn: '/learn' }
    for (const [tab, labels] of cases) {
      await segs(page).filter({ hasText: barLabel(tab) }).click()
      await expect(segs(page).filter({ hasText: barLabel(tab) })).toHaveAttribute('aria-pressed', 'true')
      // Signed out the pins row is "Three to try first": the same three tools on every tab.
      await expect(page.locator('.pnav-sheet .mx-sh-lab')).toHaveText('Three to try first')
      const pins = await page.locator('.pnav-sheet .mx-sh-pins a').evaluateAll((els) => els.map((el) => ({ text: el.textContent.trim(), h: el.getBoundingClientRect().height })))
      expect(pins.map((p) => p.text)).toEqual(['Palette', 'Contrast Checker', 'File Converter'])
      for (const p of pins) expect(p.h, `${p.text} pin is under 44px`).toBeGreaterThanOrEqual(43.5)
      const foot = page.locator('.pnav-sheet .mx-sh-foot a, .pnav-sheet .mx-sh-foot button')
      await expect(foot).toHaveText(labels)
      for (const link of await foot.all()) expect((await link.boundingBox()).height, `${tab} foot link under 44px`).toBeGreaterThanOrEqual(43.5)
      await expect(page.locator('.pnav-sheet .mx-sh-foot a').first()).toHaveAttribute('href', hrefs[tab])
    }
  })

  test('the head says what the tab holds, counted from the data', async ({ page }) => {
    watch(page, 'a phone visitor deciding which tab to open')
    await openSheet(page)
    const head = page.locator('.pnav-sheet .mx-sh-head')
    await expect(head.locator('h2')).toHaveText('Tools')
    await expect(head.locator('.mx-cnt')).toHaveText(/^\d+ tools and \w+ in beta$/)
    await segs(page).filter({ hasText: 'Discover' }).click()
    await expect(head.locator('.mx-cnt')).toHaveText(/^\d+ libraries, free to browse$/)
    await segs(page).filter({ hasText: 'Learn' }).click()
    await expect(head.locator('.mx-cnt')).toHaveText(`${LEARN_ARTICLES.length} guides, more on the way`)
  })

  test('no text in the sheet is set in the mono face, and its family labels and tags follow the roles', async ({ page }) => {
    watch(page, 'a phone visitor reading every tab')
    await openSheet(page)
    const faces = await fontFaces(page)
    for (const name of ['Create', 'Discover', 'Learn']) {
      await segs(page).filter({ hasText: barLabel(name) }).click()
      await expect(segs(page).filter({ hasText: barLabel(name) })).toHaveAttribute('aria-pressed', 'true')
      // The sheet's stills are pictures of output, aria-hidden, and may set a value that stands alone in mono.
      expect(await monoText(page, '.pnav-sheet', '.mx-chip'), `mono text in the ${name} tab`).toEqual([])
      const heads = await page.locator('.pnav-sheet .mx-sh-fam h3').evaluateAll((els) => els.map((el) => {
        const cs = getComputedStyle(el)
        return { text: el.textContent, size: cs.fontSize, weight: cs.fontWeight, family: cs.fontFamily, transform: cs.textTransform, spacing: cs.letterSpacing }
      }))
      expect(heads.length).toBeGreaterThan(0)
      for (const h of heads) {
        expect(h.size, `${h.text} is not 13px`).toBe('13px')
        expect(h.weight, `${h.text} is not weight 600`).toBe('600')
        expect(h.family).toBe(faces.sans)
        expect(h.transform).toBe('none')
        expect(['normal', '0px']).toContain(h.spacing)
      }
      const tags = await page.locator('.pnav-sheet .mx-tag').evaluateAll((els) => els.map((el) => {
        const cs = getComputedStyle(el)
        return { text: el.textContent, family: cs.fontFamily, transform: cs.textTransform, spacing: cs.letterSpacing }
      }))
      for (const t of tags) {
        expect(t.family, `${t.text} tag is mono`).toBe(faces.sans)
        expect(t.transform).toBe('none')
        expect(parseFloat(t.spacing) || 0, 'a tag is tracked out').toBeLessThanOrEqual(0)
      }
    }
    // The Appearance label sits under the rows, in every tab.
    const appearance = await page.locator('.pnav-sheet .pnav-sheet-theme .pnav-pop-head').evaluate((el) => {
      const cs = getComputedStyle(el)
      return { size: cs.fontSize, weight: cs.fontWeight, family: cs.fontFamily, transform: cs.textTransform, spacing: cs.letterSpacing }
    })
    expect(appearance.size).toBe('13px')
    expect(appearance.weight).toBe('500')
    expect(appearance.family).toBe(faces.sans)
    expect(appearance.transform).toBe('none')
    expect(['normal', '0px']).toContain(appearance.spacing)
  })
})
