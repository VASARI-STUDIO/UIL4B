// The mega menu shows the product, and says where to start.
//
// Tools is a shelf of pictures, one per tool, with the brand-kit button and "All tools" beside it; Discover
// and Learn are an index of rows with a promo column and a foot. This file guards what a person can rely on:
// every tool has its own picture which moves when pointed at, every published guide is listed, unfinished
// entries promise nothing, and the keyboard contract holds.
//
// THE KEYBOARD CONTRACT IS THE POINT OF THIS FILE, not a footnote: fifteen behaviours were verified by hand
// once and only three were ever committed as assertions, so any refactor of the panel could take the other
// twelve without a test going red. They are written down here against the markup that ships now.
//
// MUTATIONS (each should fail the named test, then be put back):
//   - Take the brand-kit button out of the keyboard ring (drop its `data-pnav-menuitem` in nav/MenuIndex.jsx):
//     "the full keyboard contract" fails.
//   - Stop ToolArt setting `data-on`: "a tool picture moves while its link is pointed at" fails.
//   - Give `.mx-tool` a fixed height under 44px: "every tool link is at least 44px tall" fails.
import { test, expect } from './base.js'
import { watch, go, signIn } from './helpers.js'
import { isHeldRoute } from '../../src/data/legacyRoutes.js'
import { LEARN_ARTICLES } from '../../src/data/learnIndex.js'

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

  test('the Discover menu shows the libraries and Community as pictures, with one way to them all', async ({ page }) => {
    watch(page, 'a designer scanning for something worth a tab')
    await go(page, MENU_ROUTE)
    await openWithPointer(page, 'Discover')

    await expect(page.locator('#pnav-mega .mx-tool .mx-nm')).toHaveText(['Palette Library', 'Gradient Library', 'Font Gallery', 'Icon Library', ...(isHeldRoute('/discover/buttons') ? [] : ['Button Library']), 'Community'])
    const all = page.locator('#pnav-mega a[href="/discover"]')
    await expect(all).toHaveCount(1)
    await expect(all).toHaveText('All libraries')
  })

  // Learn is BUILT: every guide is listed under its own page title, and the read time follows from the
  // article's measured word count, never typed.
  test('the Learn menu lists every published guide', async ({ page }) => {
    watch(page, 'a visitor checking whether the guides exist yet')
    await go(page, MENU_ROUTE)
    await openWithPointer(page, 'Learn')

    for (const a of LEARN_ARTICLES) {
      const row = page.locator(`#pnav-mega a.mx-row[href="/learn/${a.slug}"]`)
      await expect(row, `${a.slug} is not offered in the Learn menu`).toHaveText(a.title)
    }
    await expect(page.locator('#pnav-mega a.mx-row[data-row-id^="learn-"]')).toHaveCount(LEARN_ARTICLES.length)
    const all = page.locator('#pnav-mega a[href="/learn"]')
    await expect(all).toHaveCount(1)
    await expect(all).toHaveText('All guides')
    // A guide has nothing to show before it is read, so its row is its name.
    await expect(page.locator('#pnav-mega').locator('svg:not(.mx-arr), img')).toHaveCount(0)
  })

  test('the Create menu launches the guided path from its side', async ({ page }) => {
    watch(page, 'a new visitor asking which tool to open first')
    await go(page, MENU_ROUTE)
    await openWithPointer(page, 'Create')
    // The outline pill beside the shelf starts the walkthrough.
    const cta = page.locator('#pnav-mega .mx-side').getByRole('button', { name: "Build a brand kit" })
    await expect(cta).toBeVisible()
    await cta.click()
    await expect.poll(() => new URL(page.url()).pathname).toBe('/create/palette')
    await expect(page.getByRole('region', { name: 'Brand kit walkthrough' })).toBeVisible()
  })

  // Family labels are quiet captions in the body face: one colour, no rule, sentence case, untracked, never
  // mono. (Tools: 13px/500, untracked.)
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
    // Signed out, so a family made only of soon tools is not drawn.
    expect(labels.map((l) => l.text)).toEqual(['Colour', 'Icons', 'Typography', 'Media', 'AI'])
    expect(new Set(labels.map((l) => l.color)).size).toBe(1)
    for (const l of labels) {
      expect(l.size, `${l.text} is not 13px`).toBe('13px')
      expect(l.weight, `${l.text} is not weight 500`).toBe('500')
      expect(l.family, `${l.text} is not in the body face`).toBe(faces.sans)
      expect(l.family, `${l.text} is in the mono face`).not.toBe(faces.mono)
      expect(l.transform).toBe('none')
      expect(['normal', '0px'], `${l.text} is tracked`).toContain(l.spacing)
      expect(['none', 'normal']).toContain(l.rule)
    }
  })

  // Mono stays only for a value that stands alone, and the index and the resting stage show none. What the stage
  // draws as output (a hex, a gradient's CSS, scale steps) is the one place left out.
  test('no text in any desktop menu is set in the mono face, and the tags are sentence case', async ({ page }) => {
    watch(page, 'a visitor reading all three menus')
    await go(page, MENU_ROUTE)
    for (const name of TRIGGERS) {
      await page.keyboard.press('Escape')
      await openWithPointer(page, name)
      expect(await monoText(page, '.pnav-menu'), `mono text in the ${name} menu`).toEqual([])
      const tags = await page.locator('.pnav-menu .mx-tag').evaluateAll((els) => els.map((el) => {
        const cs = getComputedStyle(el)
        return { text: el.textContent, size: cs.fontSize, transform: cs.textTransform, spacing: cs.letterSpacing, rowSpacing: getComputedStyle(el.closest('.mx-row, .mx-tool')).letterSpacing }
      }))
      if (name === 'Create') expect(tags.map((t) => t.text), 'the 3D Model Converter carries its Beta tag').toContain('Beta')
      for (const t of tags) {
        const size = '13px'
        expect(t.size, `${t.text} tag is not ${size}`).toBe(size)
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
    // names are the contract: the brand-kit button and view-all are the panel's two exits.
    const names = items.join(' | ')
    expect(names, 'the guided path fell out of the keyboard ring').toMatch(/Build a brand kit|Resume:/)
    expect(names, 'the view-all fell out of the keyboard ring').toContain('All tools')
    // The ring opens on the first TOOL (a keyboard user must not Tab into a 1040px panel at its far right and
    // walk back left, WCAG 2.4.3) and ends on All tools, after the brand-kit button.
    expect(items[0]).toContain('Palette')
    expect(items[items.length - 1]).toBe('All tools')
    // The trigger handler focuses inside requestAnimationFrame twice over, so every assertion that follows a
    // trigger key has to settle rather than read the first frame. Arrow keys WITHIN the panel move focus
    // synchronously and are asserted directly.
    await expect.poll(() => focusedText(page)).toBe(items[0])


    // 5 · Left and Right step along the shelf, and wrap off both ends.
    await page.keyboard.press('ArrowRight')
    expect(await focusedText(page)).toBe(items[1])
    await page.keyboard.press('ArrowLeft')
    expect(await focusedText(page)).toBe(items[0])
    await page.keyboard.press('ArrowLeft')
    expect(await focusedText(page)).toBe(items[items.length - 1])
    await page.keyboard.press('ArrowRight')
    expect(await focusedText(page)).toBe(items[0])

    // 6 · Down goes to the next row, to the picture nearest under the one left; Up comes back; Up from the
    // first row returns to the Tools button.
    const under = await page.evaluate(() => {
      const from = document.activeElement.getBoundingClientRect()
      const mid = (r) => r.left + r.width / 2
      const below = [...document.querySelectorAll('#pnav-mega [data-pnav-menuitem]')]
        .map((el) => ({ el, r: el.getBoundingClientRect() }))
        .filter(({ r }) => r.width > 0 && r.top >= from.bottom - 6)
      const edge = Math.min(...below.map(({ r }) => r.top))
      const near = below.filter(({ r }) => r.top - edge < 12)
        .sort((a, b) => Math.abs(mid(a.r) - mid(from)) - Math.abs(mid(b.r) - mid(from)))[0]
      return near ? near.el.getAttribute('aria-label') : null
    })
    expect(under, 'the shelf has no second row to move to').not.toBeNull()
    await page.keyboard.press('ArrowDown')
    expect(await focusedText(page)).toBe(under)
    expect(under, 'Down stepped along the row instead of changing row').not.toBe(items[1])
    await page.keyboard.press('ArrowUp')
    expect(await focusedText(page)).toBe(items[0])
    await page.keyboard.press('ArrowUp')
    await expect(create).toBeFocused()
    await create.press('ArrowDown')
    await expect.poll(() => focusedText(page)).toBe(items[0])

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
    await expect.poll(() => page.evaluate(() => document.activeElement.closest('[data-row-id]')?.getAttribute('data-row-id') || null)).not.toBeNull()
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

  test('the panel holds up in dark theme', async ({ page }) => {
    watch(page, 'a designer who works at night')
    await enterDark(page)
    await openWithPointer(page, 'Create')

    // The panel hangs from the bar with no top edge, keeps its 1px border on the other sides in dark, and now also carries the large shadow token.
    const frame = await page.locator('#pnav-mega').evaluate((el) => { const cs = getComputedStyle(el); return { shadow: cs.boxShadow, border: cs.borderLeftWidth, top: cs.borderTopWidth } })
    expect(frame.border).toBe('1px')
    expect(frame.top).toBe('0px')
    expect(frame.shadow, 'the panel lifts off the page in dark').not.toBe('none')

    // The panel carries the border alone in dark, and its button keeps its words.
    await expect(page.locator('#pnav-mega .mx-promo-cta')).toHaveText('Build a brand kit')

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
        // panel scrolls, stays inside the screen, and its last part (the foot, or Tools' side links) can be
        // brought into view.
        expect(box.y + box.height,
          `${name} at ${size.width}x${size.height} runs past the bottom`).toBeLessThanOrEqual(size.height + 1)
        const foot = panel.locator('.mx-side')
        await expect(foot).toBeVisible()
        await foot.scrollIntoViewIfNeeded()
        const footBox = await foot.boundingBox()
        expect(footBox.y + footBox.height, `${name} at ${size.width}x${size.height}: the foot cannot be reached`).toBeLessThanOrEqual(size.height + 1)

        // NOTHING MAY CLIP: -webkit-line-clamp and ellipsis render overflow as a tidy dot dot dot that looks
        // deliberate in a screenshot. Measured: no ellipsis, and no name or promo text wider than its box.
        const clipped = await panel.evaluate((el) => [...el.querySelectorAll('.mx-side *, .mx-nm, .mx-tag')]
          .filter((d) => (getComputedStyle(d).textOverflow === 'ellipsis' && !d.closest('.pnav-prev')) || (d.children.length === 0 && d.scrollWidth > d.clientWidth + 1))
          .map((d) => d.textContent))
        expect(clipped, `${name} at ${size.width}x${size.height} clipped promo text`).toEqual([])

        // A row or tool link is at least 44px; a title that wraps grows it.
        expect(await panel.locator('.mx-row, .mx-tool').count(), `${name} drew no links`).toBeGreaterThan(3)
        const short = await panel.evaluate((el) => [...el.querySelectorAll('.mx-row, .mx-tool, .mx-soon')]
          .filter((r) => r.getBoundingClientRect().height < 43.5)
          .map((r) => r.textContent.trim()))
        expect(short,
          `${name} at ${size.width}x${size.height} has a row under 44px`,
        ).toEqual([])
        // And no row runs out of the index into the stage.
        const spill = await panel.evaluate((el) => {
          const index = el.querySelector('.mx-names, .mx-shelf').getBoundingClientRect()
          return [...el.querySelectorAll('.mx-row, .mx-tool')].filter((r) => r.getBoundingClientRect().right > index.right + 1).map((r) => r.textContent.trim())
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
    test(`Learn menu at ${width}: guide titles stay on one line, unclipped, inside the columns`, async ({ page }) => {
      watch(page, 'a desktop reader opening the Learn menu')
      await page.setViewportSize({ width, height: 900 })
      await go(page, MENU_ROUTE)
      await openWithPointer(page, 'Learn')
      const m = await page.evaluate(() => {
        const index = document.querySelector('#pnav-mega .mx-names').getBoundingClientRect()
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
        expect(r.lines, `${r.href} title wraps`).toBeLessThanOrEqual(1)
        expect(r.titleCut, `${r.href} title is clipped`).toBe(false)
        expect(r.ellipsis, `${r.href} title ends in an ellipsis`).toBe(false)
        expect(r.past, `${r.href} runs past the index`).toBe(false)
      }
    })
  }

  // A row is a name (and a tag): so nothing in the index can fall
  // through to landing-page copy.
  test('no row carries a description, in any menu', async ({ page }) => {
    watch(page, 'a scanner reading the menu')
    await go(page, MENU_ROUTE)
    for (const name of TRIGGERS) {
      await openWithPointer(page, name)
      const rows = await page.locator('#pnav-mega .mx-row, #pnav-mega .mx-tool').evaluateAll((els) => els.map((el) => ({ text: el.textContent.trim(), label: el.querySelector('.mx-nm').textContent.trim() })))
      expect(rows.length).toBeGreaterThan(3)
      for (const r of rows) expect(r.text.replace(r.label, '').trim(), `${r.label} carries more than its name`).toMatch(/^(Beta|Soon)?$/)
      await expect(page.locator('#pnav-mega .pnav-tool-desc')).toHaveCount(0)
      await page.keyboard.press('Escape')
    }
  })

  test('every tool link is at least 44px tall, and its name is one line from 1280', async ({ page }) => {
    watch(page, 'a scanner reading the menu')
    for (const width of [1280, 1440]) {
      await page.setViewportSize({ width, height: 900 })
      await go(page, MENU_ROUTE)
      await openWithPointer(page, 'Create')
      const links = await page.locator('#pnav-mega .mx-tool').evaluateAll((els) => els.map((el) => {
        const nm = el.querySelector('.mx-nm')
        return { name: nm.textContent, h: el.getBoundingClientRect().height, lines: Math.round(nm.getBoundingClientRect().height / parseFloat(getComputedStyle(nm).lineHeight)) }
      }))
      expect(links.length).toBeGreaterThan(8)
      for (const l of links) {
        expect(l.h, `${l.name} at ${width} is under 44px`).toBeGreaterThanOrEqual(43.5)
        expect(l.lines, `${l.name} at ${width} wraps`).toBe(1)
      }
      await page.keyboard.press('Escape')
    }
  })
})

// ── Pictures and glyphs: each entry is told apart by sight ─────
test.describe('layout: every tool and library has its own picture', () => {

  for (const [name, least] of [['Create', 9], ['Discover', isHeldRoute('/discover/buttons') ? 5 : 6]]) test(`every ${name} entry has its own picture, and the picture loads`, async ({ page }) => {
    watch(page, 'a scanner telling the tools apart by picture')
    await go(page, MENU_ROUTE)
    await openWithPointer(page, name)
    const tools = page.locator('#pnav-mega .mx-tool')
    expect(await tools.count()).toBeGreaterThanOrEqual(least)
    await expect.poll(() => tools.evaluateAll((els) => els.filter((el) => !(el.querySelector('.tool-art img')?.naturalWidth > 0)).map((el) => el.dataset.rowId)),
      { message: 'tools whose picture did not load' }).toEqual([])
    const art = await tools.evaluateAll((els) => els.map((el) => ({ id: el.dataset.rowId, art: el.querySelector('.tool-art').dataset.art, src: el.querySelector('.tool-art img').getAttribute('src') })))
    for (const a of art) expect(a.art, `${a.id} shows another tool's picture`).toBe(a.id === 'icon-library' ? 'icons' : a.id)
    expect(new Set(art.map((a) => a.src)).size, 'two tools share a picture').toBe(art.length)
  })

  for (const reducedMotion of ['no-preference', 'reduce']) {
    test(`a tool picture moves while its link is pointed at, and rests after (motion: ${reducedMotion})`, async ({ page }) => {
      watch(page, 'a visitor running the pointer along the shelf')
      await page.emulateMedia({ reducedMotion })
      await go(page, MENU_ROUTE)
      await openWithPointer(page, 'Create')
      const link = page.locator('#pnav-mega .mx-tool[data-row-id="palette"]')
      const art = link.locator('.tool-art')
      await expect(art).not.toHaveAttribute('data-on', /.*/)
      await link.hover()
      await expect(art).toHaveAttribute('data-strip', 'true')
      await expect(art).toHaveAttribute('data-on', 'true')
      const duration = await art.locator('i').evaluate((el) => getComputedStyle(el).transitionDuration)
      const property = await art.locator('i').evaluate((el) => getComputedStyle(el).transitionProperty)
      if (reducedMotion === 'reduce') expect(property, 'the strip still animates with motion off').toBe('none')
      else {
        expect(property).toBe('background-position')
        expect(parseFloat(duration)).toBeGreaterThan(0)
      }
      await page.mouse.move(1, 899)
      await expect(art).not.toHaveAttribute('data-on', /.*/)
    })
  }

  test('Create\'s view-all goes to /tools', async ({ page }) => {
    watch(page, 'a visitor wanting the whole tool list')
    await go(page, MENU_ROUTE)
    await openWithPointer(page, 'Create')
    const link = page.locator('#pnav-mega .mx-side a.mx-foot-link', { hasText: 'All tools' })
    await expect(link).toHaveAttribute('href', '/tools')
    await link.click()
    await expect.poll(() => new URL(page.url()).pathname).toBe('/tools')
  })

  // The old "at 768 the brand-kit sentence wraps in full" test is deleted: the brand-kit promo pane is a foot
  // link now (SPEC.md:32), a single line with no sentence to wrap, and below 900px the sheet replaces the panel
  // (SPEC.md:93). Its intent, nothing cut off at tablet width, is the 768 drawer check in 262-mega-menu-polish.
})

test.describe('layout: the phone sheet, opened on a section, is three segments over one list', () => {
  test.use({ viewport: { width: 390, height: 844 } })

  // The bottom bar's Tools tab opens the sheet on Tools. Here it is opened by the header's
  // `uil4b:open-menu` event instead, which reaches every section.
  async function openSheet(page) {
    await go(page, '/create/palette')
    await hydrated(page, '.pnav-tabs .pnav-tab--menu')
    await expect(page.getByRole('button', { name: 'Open menu', exact: true })).toBeHidden()
    await page.evaluate(() => window.dispatchEvent(new CustomEvent('uil4b:open-menu', { detail: { section: 'create' }, cancelable: true })))
    await expect(page.locator('.pnav-sheet .pnav-acc-trigger')).toHaveCount(3)
    await expect(page.locator('.pnav-sheet .pnav-acc-trigger').filter({ hasText: 'Tools' })).toHaveAttribute('aria-pressed', 'true')
  }
  const segs = (page) => page.locator('.pnav-sheet .pnav-acc-trigger')
  const tops = (page) => segs(page).evaluateAll((els) => els.map((el) => {
    const r = el.getBoundingClientRect()
    return { top: Math.round(r.top * 10) / 10, height: Math.round(r.height * 10) / 10 }
  }))

  test('the segments are 44px or taller and share one top, on every tab', async ({ page }) => {
    watch(page, 'a phone visitor switching between tabs')
    await openSheet(page)
    await expect(page.locator('.pnav-sheet .mx-tool').first()).toBeVisible()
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

  test('Tools is a shelf five across with short names, and seven or more tools show in full at 390x844', async ({ page }) => {
    watch(page, 'a phone visitor scanning the Create tools')
    await openSheet(page)
    await expect(page.locator('.pnav-sheet .mx-tool').first()).toBeVisible()
    await page.waitForTimeout(300)
    await expect(page.locator('.pnav-sheet .mx-shelf h3')).toHaveText(['Colour', 'Typography', 'Icons', 'Media', 'AI'])
    const m = await page.evaluate(() => {
      const scroller = document.querySelector('.pnav-sheet .mx-sheet-scroll').getBoundingClientRect()
      const tools = [...document.querySelectorAll('.pnav-sheet .mx-tool')].map((el) => ({ el, b: el.getBoundingClientRect() }))
      return {
        names: Object.fromEntries(tools.map(({ el }) => [el.dataset.rowId, el.querySelector('.mx-nm').textContent])),
        short: tools.filter(({ b }) => b.height < 43.5 || b.width < 43.5).map(({ el }) => el.dataset.rowId),
        across: Math.max(...tools.map(({ b }) => tools.filter((o) => Math.abs(o.b.top - b.top) < 2).length)),
        out: tools.filter(({ b }) => b.left < scroller.left - 0.5 || b.right > scroller.right + 0.5).map(({ el }) => el.dataset.rowId),
        full: tools.filter(({ b }) => b.top >= scroller.top - 0.5 && b.bottom <= scroller.bottom + 0.5).length,
      }
    })
    expect(m.names).toMatchObject({ contrast: 'Contrast', semantic: 'Semantic', 'font-gallery': 'Font Gallery', emoji: 'Emoji Library', 'file-converter': 'Converter', ratio: 'Aspect', '3d-converter': '3D Model' })
    expect(m.short, 'tools under 44px').toEqual([])
    expect(m.across, 'the shelf is not five across').toBe(5)
    expect(m.out, 'tools past the sheet edge').toEqual([])
    expect(m.full, 'full tools visible without scrolling').toBeGreaterThanOrEqual(7)
  })

  test('Discover is a picture for each library and Community, two across, and Learn is a column of 44px names', async ({ page }) => {
    watch(page, 'a phone visitor scanning the other two tabs')
    await openSheet(page)
    await segs(page).filter({ hasText: 'Discover' }).click()
    const libs = page.locator('.pnav-sheet .mx-tool')
    await expect(libs).toHaveCount(isHeldRoute('/discover/buttons') ? 5 : 6)
    const tops = await libs.evaluateAll((els) => els.map((el) => Math.round(el.getBoundingClientRect().top)))
    expect(tops.filter((t) => t === tops[0]).length, 'two across').toBe(2)
    expect(new Set(tops).size, 'three rows').toBe(3)

    await segs(page).filter({ hasText: 'Learn' }).click()
    const names = await page.locator('.pnav-sheet .mx-names').evaluate((list) => [...list.querySelectorAll('.mx-row')].map((row) => {
      const r = row.getBoundingClientRect()
      return { text: row.textContent, h: r.height, short: r.width < list.getBoundingClientRect().width - 1 }
    }))
    expect(names.length).toBeGreaterThan(LEARN_ARTICLES.length)
    for (const n of names) {
      expect(n.h, `${n.text} is under 44px`).toBeGreaterThanOrEqual(43.5)
      expect(n.short, `${n.text} does not take the whole column`).toBe(false)
    }
  })

  // The old test looked for a 44px "Open Discover" / "Read the guides" pill in each tab. The sheet has no promo
  // pill (SPEC.md:94: head, segments, pins, families, then a foot of short links), so what is checked is what
  // takes its place: the pins row, and the foot's links, all 44px targets that go to the right place.
  test('each tab repeats no tool above its list and has a foot of 44px links that go where they say', async ({ page }) => {
    watch(page, 'a phone visitor wanting the next step on each tab')
    await openSheet(page)
    const cases = [
      ['Create', ['Build a brand kit', 'All tools']],
      ['Discover', ['All libraries']],
      ['Learn', ['All guides']],
    ]
    const hrefs = { Create: '/tools', Discover: '/discover', Learn: '/learn' }
    for (const [tab, labels] of cases) {
      await segs(page).filter({ hasText: barLabel(tab) }).click()
      await expect(segs(page).filter({ hasText: barLabel(tab) })).toHaveAttribute('aria-pressed', 'true')
      // Signed out there is nothing pinned, so no row repeats tools the list already holds.
      await expect(page.locator('.pnav-sheet .mx-sh-lab, .pnav-sheet .mx-sh-pins')).toHaveCount(0)
      const foot = page.locator('.pnav-sheet .mx-sh-foot a, .pnav-sheet .mx-sh-foot button')
      await expect(foot).toHaveText([...labels, 'Start for free'])
      for (const link of await foot.all()) expect((await link.boundingBox()).height, `${tab} foot link under 44px`).toBeGreaterThanOrEqual(43.5)
      await expect(page.locator('.pnav-sheet .mx-sh-foot a').first()).toHaveAttribute('href', hrefs[tab])
    }
  })

  test('on a very short screen, where the tab bar is off the glass, the sheet still leads to the account', async ({ page }) => {
    watch(page, 'a phone on its side')
    await page.setViewportSize({ width: 740, height: 360 })
    await go(page, '/create/palette')
    await page.getByRole('button', { name: 'Open menu', exact: true }).click()
    const row = page.locator('.pnav-sheet .pnav-sheet-toyou')
    await row.scrollIntoViewIfNeeded()
    expect((await row.boundingBox()).height).toBeGreaterThanOrEqual(43.5)
    await row.click()
    await expect(page.getByRole('dialog', { name: 'Your account' })).toBeVisible()
    await expect(page.locator('.pnav-sheet .pnav-sheet-theme')).toBeVisible()
    expect(await page.evaluate(() => !!document.activeElement.closest('.pnav-sheet')), 'focus stays in the sheet').toBe(true)
  })

  test('the tabs sit beside Close and name the open menu once', async ({ page }) => {
    watch(page, 'a phone visitor deciding which tab to open')
    await openSheet(page)
    const head = page.locator('.pnav-sheet .mx-sh-head')
    for (const name of ['Discover', 'Learn', 'Tools']) {
      await head.locator('.pnav-acc-trigger').filter({ hasText: name }).click()
      await expect(page.getByRole('dialog', { name, exact: true })).toBeVisible()
      await expect(head.locator('.pnav-acc-trigger[aria-pressed="true"]')).toHaveText(name)
    }
    // The dialog's title is for screen readers; the pressed pill stays inside its track.
    expect((await head.locator('h2').boundingBox()).width).toBeLessThanOrEqual(1)
    const [track, close] = await Promise.all(['.pnav-acc-tabs', '.mx-close'].map((q) => head.locator(q).boundingBox()))
    expect(await head.locator('.pnav-acc-trigger[aria-pressed="true"]').evaluate((el) => getComputedStyle(el, '::before').inset)).toBe('3px')
    expect(Math.abs((track.y + track.height / 2) - (close.y + close.height / 2)), 'the tabs and Close share a line').toBeLessThanOrEqual(1)
  })

  test('no text in the sheet is set in the mono face, and its family labels and tags follow the roles', async ({ page }) => {
    watch(page, 'a phone visitor reading every tab')
    await openSheet(page)
    const faces = await fontFaces(page)
    for (const name of ['Create', 'Discover', 'Learn']) {
      await segs(page).filter({ hasText: barLabel(name) }).click()
      await expect(segs(page).filter({ hasText: barLabel(name) })).toHaveAttribute('aria-pressed', 'true')
      expect(await monoText(page, '.pnav-sheet'), `mono text in the ${name} tab`).toEqual([])
      const heads = await page.locator('.pnav-sheet .mx-fam h3').evaluateAll((els) => els.map((el) => {
        const cs = getComputedStyle(el)
        return { text: el.textContent, size: cs.fontSize, weight: cs.fontWeight, family: cs.fontFamily, transform: cs.textTransform, spacing: cs.letterSpacing }
      }))
      if (name !== 'Discover') expect(heads.length).toBeGreaterThan(0)
      for (const h of heads) {
        expect(h.size, `${h.text} is not 13px`).toBe('13px')
        expect(h.weight, `${h.text} is not weight 500`).toBe('500')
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
    // The section menus hold their own items only; the Theme label lives in You.
    await expect(page.locator('.pnav-sheet .pnav-sheet-theme, .pnav-sheet .pnav-sheet-acct')).toHaveCount(0)
    await page.locator('.pnav-sheet .mx-close').click()
    await page.locator('nav.pnav-tabs').getByRole('button', { name: 'You', exact: true }).click()
    const appearance = await page.locator('.pnav-sheet .pnav-sheet-theme .pnav-pop-head').evaluate((el) => {
      const cs = getComputedStyle(el)
      return { size: cs.fontSize, weight: cs.fontWeight, family: cs.fontFamily, transform: cs.textTransform, spacing: cs.letterSpacing }
    })
    expect(appearance.size).toBe('13px')
    expect(appearance.weight).toBe('600')
    expect(appearance.family).toBe(faces.sans)
    expect(appearance.transform).toBe('none')
    expect(['normal', '0px']).toContain(appearance.spacing)
  })
})
