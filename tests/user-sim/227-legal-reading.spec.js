// Reading the legal pages (/terms, /privacy) and the shared contents marker.
//
// What a reader needs, checked at 390 (touch), 768 and 1440 in both themes:
//   - at 768px and wider the contents is an open vertical list under the title,
//     at 767px and narrower a "Contents" disclosure that starts closed;
//   - choosing a contents link lands the clause heading below the fixed nav and
//     leaves focus on that heading;
//   - the open list is 15px links, 8px apart, with no scroll-spy marker;
//   - nothing scrolls sideways at 320 and 390;
//   - printing hides the contents, nav and footer and spells out external links;
//   - contents, date and table-label text meets 4.5:1 in light and dark;
//   - (the Learn guide no longer has a rail marker: V3 replaced it with an in-hero contents list, so only the legal contents use the hook.)
import { test, expect } from './base.js'
import { go, watch, restAfterMove, restingScrollY } from './helpers.js'

const ROUTES = ['/terms', '/privacy']

// How far below the nav's bottom edge a landed heading may sit: the clause's
// scroll margin and top padding (measured about 65px), with room to spare. The jump
// tests run with smooth scrolling on, so they cover the real reader's path.
// A heading further down than this was not scrolled to the top.
const LAND_SLACK = 110

const VIEWS = {
  phone: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true },
  tablet: { viewport: { width: 768, height: 1024 } },
  desktop: { viewport: { width: 1440, height: 900 } },
}

/** A page in its own context, with the theme seeded before first paint. */
async function open(browser, route, { view = 'desktop', theme = 'light', viewport } = {}) {
  const ctx = await browser.newContext({
    ...VIEWS[view],
    ...(viewport ? { viewport } : {}),
    colorScheme: theme,
  })
  await ctx.addInitScript((t) => {
    try { localStorage.setItem('vs-t', t) } catch { /* private mode */ }
  }, theme)
  const page = await ctx.newPage()
  watch(page, 'a reader opening a legal page')
  await go(page, route)
  await expect(page.locator('.lgl .lgl-sec').first()).toBeVisible()
  return { ctx, page }
}

/** The clause ids on the page, in order. */
const clauseIds = (page) => page.evaluate(() => [...document.querySelectorAll('.lgl .lgl-sec')].map((s) => s.id))

/** Scroll until a section sits on its reading line, then wait for rest. */
async function scrollToLine(page, id) {
  const from = await page.evaluate(() => scrollY)
  await page.evaluate((id) => {
    const el = document.getElementById(id)
    const margin = parseFloat(getComputedStyle(el).scrollMarginTop) || 0
    window.scrollTo({ top: scrollY + el.getBoundingClientRect().top - margin, behavior: 'instant' })
  }, id)
  await restAfterMove(page, from, `section ${id}`)
}

/** A clause near the middle that has enough page below it to reach the reading line (the last few cannot). */
const reachableClause = (page) => page.evaluate(() => {
  const secs = [...document.querySelectorAll('.lgl .lgl-sec')]
  const room = (el) => {
    const margin = parseFloat(getComputedStyle(el).scrollMarginTop) || 0
    const want = scrollY + el.getBoundingClientRect().top - margin
    return document.documentElement.scrollHeight - innerHeight - want
  }
  const ok = secs.filter((el, i) => i >= 1 && room(el) >= 4)
  return ok[Math.min(2, ok.length - 1)].id
})

/** Where a clause heading is against the bottom of the fixed nav. */
const headingVsNav = (page, id) => page.evaluate((id) => {
  const h = document.getElementById(id).querySelector('h2')
  return { top: h.getBoundingClientRect().top, navBottom: document.querySelector('.pnav').getBoundingClientRect().bottom }
}, id)

/** Wait for a contents jump to arrive (the page smooth-scrolls there), then for the scroll to rest. */
async function landed(page, id) {
  await expect.poll(async () => {
    const { top, navBottom } = await headingVsNav(page, id)
    return top < navBottom + LAND_SLACK
  }, { message: `the jump to ${id} never brought its heading to the top`, timeout: 8000 }).toBe(true)
  await restingScrollY(page, `the page after a jump to ${id}`)
}

for (const route of ROUTES) {
  test.describe(`${route} contents`, () => {
    // 767 is the last phone width; 768 is the first with the open list.
    for (const [label, viewport] of [['390', { width: 390, height: 844 }], ['767', { width: 767, height: 900 }]]) {
      test(`at ${label} wide the contents is a closed "Contents" disclosure that opens to a vertical list`, async ({ browser }) => {
        const { ctx, page } = await open(browser, route, { view: 'phone', viewport })
        const nav = page.getByRole('navigation', { name: 'On this page' })
        const ids = await clauseIds(page)
        // Closed: the disclosure label is what a reader sees, the links are not.
        await expect(page.locator('.pv-toc-sum')).toHaveText('Contents')
        await expect(page.locator('.pv-toc-m')).not.toHaveAttribute('open', '')
        await expect(nav.getByRole('link').first()).toBeHidden()
        await page.locator('.pv-toc-sum').click()
        const links = nav.getByRole('link')
        await expect(links).toHaveCount(ids.length)
        const boxes = await links.evaluateAll((as) => as.map((a) => a.getBoundingClientRect().toJSON()))
        const vw = await page.evaluate(() => innerWidth)
        for (let i = 0; i < boxes.length; i++) {
          expect(boxes[i].right, `link ${i} stays inside the viewport`).toBeLessThanOrEqual(vw)
          expect(boxes[i].height, `link ${i} is a 44px touch row`).toBeGreaterThanOrEqual(43.5)
          if (i) expect(boxes[i].top, `link ${i} sits below link ${i - 1}`).toBeGreaterThanOrEqual(boxes[i - 1].bottom - 1)
        }
        expect(await nav.locator('ol').evaluate((ol) => getComputedStyle(ol).overflowX)).not.toBe('auto')
        await ctx.close()
      })
    }

    for (const view of ['tablet', 'desktop']) {
      test(`at ${view} width the contents is an open list of 15px links, 8px apart, with no disclosure`, async ({ browser }) => {
        const { ctx, page } = await open(browser, route, { view })
        await expect(page.locator('.pv-toc-m')).toHaveCount(0)
        const nav = page.getByRole('navigation', { name: 'On this page' })
        const links = nav.getByRole('link')
        const ids = await clauseIds(page)
        await expect(links).toHaveCount(ids.length)
        await expect(links.first()).toBeVisible()
        const rows = await links.evaluateAll((as) => as.map((a) => ({ ...a.getBoundingClientRect().toJSON(), size: getComputedStyle(a).fontSize })))
        for (const [i, r] of rows.entries()) {
          expect(r.size, `link ${i} is 15px`).toBe('15px')
          // The list runs in two columns: within one column, rows may wrap and the gap between them is 8px of margin.
          if (i && Math.abs(r.left - rows[i - 1].left) < 2) expect(r.top - rows[i - 1].bottom, `link ${i} is 8px below link ${i - 1}`).toBeGreaterThanOrEqual(7.5)
        }
        const beside = view === 'desktop'
        expect(new Set(rows.map((r) => Math.round(r.left))).size, 'the contents runs in two columns under the title, one beside the text').toBe(beside ? 1 : 2)
        const at = await page.evaluate(() => {
          const box = (sel) => document.querySelector(sel).getBoundingClientRect().toJSON()
          return { h1: box('.lgl-head h1'), toc: box('.pv-toc'), sec: box('.lgl-sec') }
        })
        expect(at.h1.top).toBeLessThan(at.toc.top)
        if (!beside) expect(at.toc.top).toBeLessThan(at.sec.top)
        else {
          expect(at.sec.left, 'the text sits beside the contents').toBeGreaterThan(at.toc.right + 40)
          expect(at.sec.right, 'and the page uses its right half').toBeGreaterThan(1000)
          await page.locator('.lgl-sec').nth(4).scrollIntoViewIfNeeded()
          await page.mouse.wheel(0, 600)
          await expect.poll(() => page.evaluate(() => document.querySelector('.pv-toc-link').getBoundingClientRect().top), 'the contents follows you down').toBeGreaterThan(60)
          await expect(links.first()).toBeInViewport()
        }
        await ctx.close()
      })
    }

    for (const view of ['phone']) {
      test(`at ${view} width a contents link lands the heading under the nav and focuses it`, async ({ browser }) => {
        const { ctx, page } = await open(browser, route, { view })
        const target = await reachableClause(page)
        await page.locator('.pv-toc-sum').click()
        await page.locator(`.pv-toc-m a[href="#${target}"]`).click()
        await landed(page, target)
        await expect(page.locator('.pv-toc-m')).not.toHaveAttribute('open', '')
        await expect.poll(() => page.evaluate(() => document.activeElement?.tagName)).toBe('H2')
        expect(await page.evaluate(() => document.activeElement.closest('.lgl-sec').id)).toBe(target)
        const { top, navBottom } = await headingVsNav(page, target)
        expect(top, 'the heading is below the fixed nav, not behind it').toBeGreaterThanOrEqual(navBottom)
        expect(top, 'and near the top of the window').toBeLessThan(navBottom + LAND_SLACK)
        await ctx.close()
      })
    }

    test('at 1440 a contents link lands the heading under the nav and focuses it', async ({ browser }) => {
      const { ctx, page } = await open(browser, route)
      const target = await reachableClause(page)
      await page.locator(`.pv-toc a[href="#${target}"]`).click()
      await landed(page, target)
      const { top, navBottom } = await headingVsNav(page, target)
      expect(top).toBeGreaterThanOrEqual(navBottom)
      expect(top).toBeLessThan(navBottom + LAND_SLACK)
      await expect.poll(() => page.evaluate(() => document.activeElement?.tagName)).toBe('H2')
      expect(await page.evaluate(() => document.activeElement.closest('.lgl-sec').id)).toBe(target)
      await ctx.close()
    })

    test('the contents sets no scroll-spy marker at any width', async ({ browser }) => {
      for (const view of ['phone', 'desktop']) {
        const { ctx, page } = await open(browser, route, { view })
        const ids = await clauseIds(page)
        await scrollToLine(page, ids[2])
        await expect(page.locator('.lgl [aria-current="location"]')).toHaveCount(0)
        await ctx.close()
      }
    })

    for (const width of [320, 390]) {
      test(`nothing scrolls sideways at ${width} wide, contents closed and open`, async ({ browser }) => {
        const { ctx, page } = await open(browser, route, { view: 'phone', viewport: { width, height: 800 } })
        const over = () => page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
        expect(await over()).toBeLessThanOrEqual(0)
        await page.locator('.pv-toc-sum').click()
        expect(await over()).toBeLessThanOrEqual(0)
        await ctx.close()
      })
    }

    for (const theme of ['light', 'dark']) {
      test(`in ${theme} theme print hides the contents, nav and footer and prints external addresses`, async ({ browser }) => {
        const { ctx, page } = await open(browser, route, { theme })
        await page.emulateMedia({ media: 'print' })
        const displays = (sel) => page.locator(sel).evaluateAll((els) => els.map((e) => getComputedStyle(e).display))
        expect(await displays('.lgl-toc-col')).toEqual(['none'])
        expect(await displays('.pnav')).toEqual(['none'])
        const footers = await displays('.app-footer, .sp-footer, footer')
        expect(footers.length, 'a footer exists to be hidden').toBeGreaterThan(0)
        expect(footers.every((d) => d === 'none')).toBe(true)
        const ink = await page.locator('.lgl-p').first().evaluate((el) => getComputedStyle(el).color)
        const [r, g, b] = ink.match(/[\d.]+/g).map(Number)
        expect(Math.max(r, g, b), `body text prints dark (${ink}) in ${theme} theme`).toBeLessThan(110)
        const ext = page.locator('.lgl a.lgl-a[href^="http"]').first()
        if (route === '/privacy') {
          const href = await ext.getAttribute('href')
          const after = await ext.evaluate((a) => getComputedStyle(a, '::after').content)
          expect(after).toContain(href)
        } else {
          // Terms links only to a mailto address, which must not get the suffix.
          await expect(ext).toHaveCount(0)
        }
        await ctx.close()
      })
    }
  })
}

// Contrast is read from the page's own computed colours; the ground is found by walking up.
const measure = (page, selector, pseudo) => page.evaluate(({ selector, pseudo }) => {
  const lum = ([r, g, b]) => {
    const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4) }
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b)
  }
  const parse = (c) => {
    const n = (c.match(/[\d.]+/g) || []).map(Number)
    if (n.length < 3) return []
    return /^color\(srgb/.test(c) ? [n[0] * 255, n[1] * 255, n[2] * 255, n[3]] : n.slice(0, 4)
  }
  const bgOf = (el) => {
    for (let n = el; n; n = n.parentElement) {
      const c = parse(getComputedStyle(n).backgroundColor)
      if (c.length >= 3 && (c[3] === undefined || c[3] > 0.95)) return c.slice(0, 3)
    }
    return [255, 255, 255]
  }
  const out = []
  for (const el of document.querySelectorAll(selector)) {
    if (!el.getClientRects().length) continue
    const raw = parse(getComputedStyle(el, pseudo || null).color)
    const bg = bgOf(el)
    const a = raw[3] === undefined ? 1 : raw[3]
    const fg = [0, 1, 2].map((i) => raw[i] * a + bg[i] * (1 - a))
    const L1 = lum(fg)
    const L2 = lum(bg)
    out.push({ text: (el.textContent || '').trim().slice(0, 20), ratio: (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05) })
  }
  return out
}, { selector, pseudo })

async function expectReadable(page, selectors, pseudo) {
  for (const sel of selectors) {
    const rows = await measure(page, sel, pseudo)
    expect(rows.length, `${sel} was measured`).toBeGreaterThan(0)
    for (const r of rows) expect(r.ratio, `${sel} "${r.text}"`).toBeGreaterThanOrEqual(4.5)
  }
}

for (const theme of ['light', 'dark']) {
  test.describe(`${theme} theme contrast on the legal pages`, () => {
    test('contents links, date and table labels read at 4.5:1 at 1440', async ({ browser }) => {
      const { ctx, page } = await open(browser, '/privacy', { theme })
      await expectReadable(page, ['.pv-toc .pv-toc-link', '.lgl-updated', '.storage-table th', '.storage-table .storage-pii'])
      await ctx.close()
    })

    test('contents disclosure, rows and the stacked-table labels read at 4.5:1 at 390', async ({ browser }) => {
      const { ctx, page } = await open(browser, '/privacy', { view: 'phone', theme })
      await page.locator('.pv-toc-sum').click()
      await expectReadable(page, ['.pv-toc-sum', '.pv-toc-m .pv-toc-link', '.lgl-updated'])
      await expectReadable(page, ['.storage-table td[data-label]'], '::before')
      await ctx.close()
    })
  })
}

test('the date and table labels are set in the sans, not mono capitals', async ({ browser }) => {
  const { ctx, page } = await open(browser, '/privacy')
  for (const sel of ['.lgl-updated', '.storage-table th', '.storage-table .storage-pii']) {
    const s = await page.locator(sel).first().evaluate((el) => {
      const cs = getComputedStyle(el)
      return { family: cs.fontFamily, transform: cs.textTransform }
    })
    expect(s.family, sel).not.toMatch(/mono/i)
    expect(s.transform, sel).toBe('none')
  }
  await ctx.close()
})


test('at 1440 the reading text keeps a comfortable line and the tables fill the column', async ({ browser }) => {
  const { ctx, page } = await open(browser, '/privacy')
  const m = await page.evaluate(() => {
    const box = (sel) => document.querySelector(sel).getBoundingClientRect()
    return { text: box('.lgl .lgl-sec .lgl-p').width, table: box('.lgl .lgl-doc table').right, page: box('.lgl').right }
  })
  expect(m.text).toBeLessThanOrEqual(620)
  expect(Math.abs(m.table - m.page), 'the table ends on the page edge').toBeLessThanOrEqual(2)
  await ctx.close()
})
