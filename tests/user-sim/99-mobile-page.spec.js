// /mobile, the "On mobile" page, and the nav that reaches it.
//
// What this file holds, each seen red against the defect it names (the
// mutation is on the test):
//
//   · the page renders as a PAGE (one h1, one main, three captioned phone
//     screens whose pictures load, the closing call and the home-style footer)
//     rather than the Suspense fallback or the 404 shell;
//   · a visitor on the sales page reaches it through the nav, and the nav then
//     says where they are (aria-current + the ink colour);
//   · no horizontal overflow from 320 to 1920 in both themes: the phone strip
//     bleeds to the viewport edge on purpose, which is how a page grows a
//     sideways scroll;
//   · at 767 and under the phones are a scroll-snap strip with Previous and
//     Next buttons that follow it, and above it they are three phones in a row;
//   · under reduced motion the menu does not animate and leaves at once.
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'

// The phone's Menu tab (the bottom bar) opens the sheet; the header's own menu button is hidden under 768.
const menuTab = (page) => page.locator('nav.pnav-tabs').getByRole('button', { name: 'You', exact: true })
const PERSONA = 'a visitor checking whether the toolkit works on their phone'

async function ctxAt(browser, width, opts = {}) {
  const ctx = await browser.newContext({
    viewport: { width, height: width < 700 ? 844 : 900 },
    ...(width < 700 ? { isMobile: true, hasTouch: true, deviceScaleFactor: 2 } : {}),
    ...opts,
  })
  if (opts.theme) {
    await ctx.addInitScript((t) => { try { localStorage.setItem('vs-t', t) } catch { /* private mode */ } }, opts.theme)
  }
  return { ctx, page: await ctx.newPage() }
}

test.describe('/mobile renders as its own page', () => {
  test('one h1, one main, three captioned phone screens, the marketing chrome', async ({ page }) => {
    watch(page, PERSONA)
    await go(page, '/mobile')
    // Mutation: route /mobile to nothing in App.jsx → the 404 page's h1 fails this.
    await expect(page.locator('h1')).toHaveCount(1)
    await expect(page.locator('h1')).toHaveAccessibleName('The same tools on a phone.')
    await expect(page.locator('main')).toHaveCount(1)
    await expect(page.locator('.mk-lead')).toContainText('Every tool works on a phone.')
    await expect(page.locator('.mk-fig figcaption')).toHaveText([
      /^Palette, full controls/,
      /^Icon Library, recolour and export/,
      /^Projects and your plan/,
    ])
    // One header (PillNav), and the retired marketing bar is gone.
    await expect(page.locator('nav.pnav')).toHaveCount(1)
    await expect(page.locator('.spnav')).toHaveCount(0)
    await expect(page.locator('footer.sp-footer')).toHaveCount(1)
    await expect(page.getByRole('contentinfo')).toHaveCount(1)
    await expect(page).toHaveTitle('On mobile | UI L4B')
  })

  test('each phone has a picture that loads', async ({ page }) => {
    await go(page, '/mobile')
    const figs = page.locator('.mk-fig')
    await expect(figs).toHaveCount(3)
    for (let i = 0; i < 3; i += 1) {
      await figs.nth(i).scrollIntoViewIfNeeded()
      const first = figs.nth(i).locator('img:visible').first()
      // Mutation: point a capture at a path that is not in public/mobile-screens → naturalWidth stays 0.
      await expect.poll(() => first.evaluate((img) => img.complete && img.naturalWidth), { message: `phone ${i + 1}'s picture did not load` }).toBeGreaterThan(0)
    }
  })

  const ALTS = [
    'Palette on a phone, with colour rows and adjust sliders',
    'The Icon Library on a phone, with search and the recolour row',
    'The workspace on a phone, with a project card showing its palette, type scale and font pair',
  ]
  const shownImages = (page, i) => page.locator('.mk-fig').nth(i).locator('img').evaluateAll((imgs) => imgs
    .filter((img) => getComputedStyle(img).display !== 'none')
    .map((img) => ({ src: img.getAttribute('src'), alt: img.getAttribute('alt') })))

  for (const theme of ['light', 'dark']) {
    test(`${theme} theme: each phone draws its ${theme} capture once`, async ({ browser }) => {
      const { ctx, page } = await ctxAt(browser, 1440, { theme })
      await go(page, '/mobile')
      expect(await page.evaluate(() => document.documentElement.getAttribute('data-theme'))).toBe(theme)
      for (let i = 0; i < 3; i += 1) {
        const shown = await shownImages(page, i)
        // The workspace is a dark surface in both themes, so its one capture is the dark one.
        // Mutation: point the light entry for projects at another file in SpectrumMobile.jsx → this fails in light.
        const want = i === 2 ? '/mobile-screens/projects-dark.webp' : `/mobile-screens/${['palette', 'icons'][i]}-${theme}.webp`
        expect(shown.map((s) => s.src), `phone ${i + 1} should draw one ${theme} picture`).toEqual([want])
      }
      await ctx.close()
    })

    test(`${theme} theme: the picture each phone draws has its screen reader description`, async ({ browser }) => {
      const { ctx, page } = await ctxAt(browser, 1440, { theme })
      await go(page, '/mobile')
      for (let i = 0; i < 3; i += 1) {
        const shown = await shownImages(page, i)
        expect(shown[0].alt, `phone ${i + 1}'s drawn picture needs its description`).toBe(ALTS[i])
      }
      await ctx.close()
    })

    test(`${theme} theme: the capture on show loads eagerly and the other waits`, async ({ browser }) => {
      const { ctx, page } = await ctxAt(browser, 1440, { theme })
      await go(page, '/mobile')
      for (let i = 0; i < 3; i += 1) {
        const loading = await page.locator('.mk-fig').nth(i).locator('img').evaluateAll((imgs) => imgs.map((img) => ({
          shown: getComputedStyle(img).display !== 'none',
          loading: img.getAttribute('loading'),
        })))
        // Mutation: make both captures eager (or both lazy) in SpectrumMobile.jsx → this fails.
        expect(loading.filter((l) => l.shown).map((l) => l.loading), `phone ${i + 1}'s capture on show`).toEqual(['eager'])
        // The workspace phone has the one capture, so nothing is hidden or waiting.
        expect(loading.filter((l) => !l.shown).map((l) => l.loading), `phone ${i + 1}'s hidden capture`).toEqual(i === 2 ? [] : ['lazy'])
      }
      await ctx.close()
    })
  }

  test('the heading outline goes h1 → footer h2s, and nothing skips a level', async ({ page }) => {
    await go(page, '/mobile')
    const levels = await page.evaluate(() => [...document.querySelectorAll('h1,h2,h3,h4,h5,h6')]
      .filter((h) => h.getClientRects().length)
      .map((h) => Number(h.tagName[1])))
    expect(levels[0]).toBe(1)
    for (let i = 1; i < levels.length; i++) {
      expect(levels[i] - levels[i - 1], `heading ${i} jumps from h${levels[i - 1]} to h${levels[i]}`).toBeLessThanOrEqual(1)
    }
  })
})

test.describe('the nav reaches /mobile and says where you are', () => {
  // /mobile belongs to none of the header's destinations, so none of them is current.
  test('at 900 the header marks no destination on /mobile', async ({ browser }) => {
    const { ctx, page } = await ctxAt(browser, 900)
    watch(page, PERSONA)
    await go(page, '/mobile')
    await expect(page.locator('h1')).toHaveAccessibleName('The same tools on a phone.')
    await expect(page.locator('nav.pnav .pnav-dest-link')).toHaveCount(5)
    await expect(page.locator('nav.pnav .pnav-dest-link[aria-current]')).toHaveCount(0)
    await ctx.close()
  })

  test('the phone sheet opens on /mobile and holds the destinations as tabs', async ({ browser }) => {
    const { ctx, page } = await ctxAt(browser, 390)
    watch(page, PERSONA)
    await go(page, '/mobile')
    await expect(page.locator('.pnav-dests')).toBeHidden()
    // The menus open from Tools; the You tab opens the account.
    await page.locator('nav.pnav-tabs').getByRole('link', { name: 'Tools', exact: true }).click()
    const sheet = page.locator('.pnav-sheet')
    await expect(sheet).toBeVisible()
    await expect(sheet.locator('.pnav-acc-trigger')).toHaveText(['Tools', 'Discover', 'Learn'])
    await expect(sheet.getByText('Open the toolkit'), 'the sheet carries a call to action again').toHaveCount(0)
    await ctx.close()
  })

  test('Tools from /mobile opens the /tools page', async ({ page }) => {
    await go(page, '/mobile')
    await page.locator('nav.pnav .pnav-dest-link', { hasText: 'Tools' }).click()
    // Mutation: point Tools at '#try' on every page -> the URL stays /mobile.
    await expect(page).toHaveURL(/\/tools$/)
    await expect(page.locator('nav.pnav [aria-current]')).toHaveText('Tools')
  })

  test('Plans is its own screen, /plans, and the page and closing calls to action enter the app', async ({ page }) => {
    await go(page, '/mobile')
    await expect(page.locator('nav.pnav .pnav-dest-link', { hasText: 'Plans' })).toHaveAttribute('href', '/plans')
    // "Open the toolkit" enters the app with no gate, in the intro and the closing call; the bar has none.
    await expect(page.locator('nav.pnav', { hasText: 'Open the toolkit' })).toHaveCount(0)
    const hrefs = await page.locator('.mk-intro a.mk-pill, .hm-close-cta').evaluateAll((els) => els.map((a) => a.getAttribute('href')))
    // Mutation: change toolkitTo in SpectrumMobile.jsx -> one of these is not /projects.
    expect(hrefs).toEqual(['/projects', '/projects'])
  })

  test('the sheet closes on Escape, unmounts, and focus returns to the Menu tab', async ({ page }) => {
    await go(page, '/mobile')
    await page.setViewportSize({ width: 390, height: 844 })
    await menuTab(page).click()
    await expect(page.locator('.pnav-sheet')).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(page.locator('.pnav-sheet')).toHaveCount(0)
    await expect(menuTab(page)).toBeFocused()
  })
})

test.describe('the back gesture and the sheet', () => {
  test('back closes the open sheet and stays on the page', async ({ page }) => {
    await go(page, '/')
    await go(page, '/mobile')
    await page.setViewportSize({ width: 390, height: 844 })
    await menuTab(page).click()
    await expect(page.locator('.pnav-sheet')).toBeVisible()
    // Mutation: drop the sheet's close-on-back -> back leaves /mobile with the sheet open.
    await page.goBack()
    await expect(page.locator('.pnav-sheet')).toHaveCount(0)
    await expect(page).toHaveURL(/\/mobile$/)
  })

  test('closing the sheet another way leaves no dead step for back to press', async ({ page }) => {
    await go(page, '/')
    await go(page, '/mobile')
    await page.setViewportSize({ width: 390, height: 844 })
    await menuTab(page).click()
    await expect(page.locator('.pnav-sheet')).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(page.locator('.pnav-sheet')).toHaveCount(0)
    // Mutation: skip history.back() in the close cleanup -> the first back
    // press pops the sheet's orphaned entry and the visitor stays on /mobile.
    await page.goBack()
    await expect(page).toHaveURL(/127\.0\.0\.1:\d+\/$/)
  })

  // MUTATION: give the Tools tab the plain link handler in PhoneTabBar: it leaves the page.
  // Drop the key from .mx-sheet-scroll in PillNav: Discover opens part-way down.
  test('the Tools tab opens the sheet of tools, each section starts at its top, and All tools goes to /tools', async ({ page }) => {
    await go(page, '/mobile')
    // Short enough that the tools have to scroll: at 664 they all fit.
    await page.setViewportSize({ width: 390, height: 500 })
    const tab = page.locator('nav.pnav-tabs').getByRole('link', { name: 'Tools', exact: true })
    await tab.click()
    const sheet = page.locator('.mx-sheet:not([data-closing])')
    await expect(sheet.locator('.mx-tool')).toHaveCount(14)
    await expect(page).toHaveURL(/\/mobile$/)
    const scroll = page.locator('.mx-sheet-scroll')
    await scroll.evaluate((el) => { el.scrollTop = el.scrollHeight })
    expect(await scroll.evaluate((el) => el.scrollTop)).toBeGreaterThan(40)
    await sheet.getByRole('button', { name: 'Discover', exact: true }).click()
    expect(await scroll.evaluate((el) => el.scrollTop)).toBe(0)
    await page.keyboard.press('Escape')
    await expect(sheet).toHaveCount(0)
    await expect(tab).toBeFocused()
    await tab.click()
    await page.locator('.mx-sheet').getByRole('link', { name: 'All tools', exact: true }).click()
    await expect(page).toHaveURL(/\/tools$/)
  })

  test('a row in the You sheet closes it and opens its page', async ({ page }) => {
    await go(page, '/mobile')
    await page.setViewportSize({ width: 390, height: 844 })
    await menuTab(page).click()
    await expect(page.locator('.pnav-sheet')).toBeVisible()
    await page.locator('.pnav-sheet a[href="/learn"]').click()
    await expect(page.locator('.pnav-sheet')).toHaveCount(0)
    await expect(page).toHaveURL(/\/learn$/)
  })
})

test.describe('the footers', () => {
  test('/mobile keeps the home-style footer: Tools, Explore, Support and Legal, no Project column, no Cookies', async ({ page }) => {
    await go(page, '/mobile')
    const footer = page.locator('footer.sp-footer')
    // Mutation: drop `home` or render the Project column on the homepage style → the headings change.
    await expect(footer.locator('.sp-footer-col-h')).toHaveText(['Tools', 'Product', 'Learn', 'Support', 'Legal'])
    await expect(footer.locator('.sp-footer-col').first().locator('a')).toHaveText(['All tools', 'Colour', 'Type', 'Assets', 'Imagery'])
    await expect(footer.getByRole('link', { name: 'Cookies' }), 'there is no cookies page to link').toHaveCount(0)
    await expect(footer.locator('.sp-footer-copy')).toHaveText(/^© \d{4} UI L4B\.$/)
    await expect(footer.locator('.app-footer-note')).toHaveCount(1)
    await expect(footer.locator('.sp-footer-attrib')).toHaveAttribute('href', 'https://dylan-coleman.com/')
  })

  test('a page on the plain footer (/sitemap) keeps the Project column, and its anchors are real sales-page sections', async ({ page }) => {
    await go(page, '/sitemap')
    const footer = page.locator('footer.sp-footer')
    await expect(footer.locator('.sp-footer-col-h')).toHaveText(['Tools', 'Project', 'Product', 'Learn', 'Support', 'Legal'])
    await expect(footer.locator('.sp-footer-copy')).toHaveText(/^© \d{4} UI L4B\.$/)
    // Off the sales page the PROJECT links carry the page with them…
    const project = await footer.locator('.sp-footer-col').nth(1).locator('a')
      .evaluateAll((els) => els.map((a) => a.getAttribute('href')))
    expect(project).toEqual(['/home#bookmarks', '/home#try', '/home#exports', '/home#examples'])
    // …and on it, they are sections that exist.
    await go(page, '/')
    for (const id of ['bookmarks', 'try', 'exports', 'examples']) {
      await expect(page.locator(`#${id}`), `#${id} is not on the sales page`).toHaveCount(1)
    }
  })
})

test.describe('/mobile at every width', () => {
  for (const theme of ['light', 'dark']) {
    for (const w of [320, 360, 375, 390, 414, 430, 768, 1024, 1280, 1440, 1920]) {
      test(`no horizontal overflow at ${w}px (${theme})`, async ({ browser }) => {
        const { ctx, page } = await ctxAt(browser, w, { theme })
        await go(page, '/mobile')
        // POSITIVE CONTROL: the strip that bleeds to the edge is on the page.
        await expect(page.locator('.mk-phones .mk-fig')).toHaveCount(3)
        expect(await page.evaluate(() => document.documentElement.getAttribute('data-theme'))).toBe(theme)
        const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
        // Mutation: drop the strip's negative-margin/padding pair balance
        // (margin-right only) → the page scrolls sideways at every phone width.
        expect(over, `${w}px ${theme}: the page scrolls sideways by ${over}px`).toBeLessThanOrEqual(0)
        const bar = await page.locator('nav.pnav').boundingBox()
        // One row: the 56px band (--nav-h) at every width.
        expect(bar.height, `${w}px: the bar wrapped or changed band`).toBe(56)
        await ctx.close()
      })
    }
  }
})

test.describe('the phone row', () => {
  test('at 390 it is a scroll-snap strip that settles on a phone', async ({ browser }) => {
    const { ctx, page } = await ctxAt(browser, 390, { reducedMotion: 'reduce' })
    await go(page, '/mobile')
    const row = page.locator('.mk-phones')
    const shape = await row.evaluate((el) => ({
      snap: getComputedStyle(el).scrollSnapType,
      scrolls: el.scrollWidth > el.clientWidth,
      focusable: el.tabIndex === 0,
    }))
    // Mutation: remove `scroll-snap-type:x mandatory` → snap is 'none'.
    expect(shape.snap).toBe('x mandatory')
    expect(shape.scrolls, 'the strip has nothing to scroll to').toBe(true)
    expect(shape.focusable, 'a keyboard cannot reach the strip').toBe(true)
    // Nudge it a little way and let it settle: mandatory snapping has to bring
    // a phone's left edge to the strip's padded start, not leave it where it was left.
    await row.evaluate((el) => el.scrollBy({ left: 70, behavior: 'instant' }))
    await expect.poll(async () => row.evaluate((el) => {
      const start = el.getBoundingClientRect().left + parseFloat(getComputedStyle(el).scrollPaddingLeft)
      return Math.min(...[...el.querySelectorAll('.mk-fig')].map((f) => Math.abs(f.getBoundingClientRect().left - start)))
    }), { message: 'the strip did not settle on a phone' }).toBeLessThan(3)
    await ctx.close()
  })

  test('at 390 Next and Previous move the strip one phone and the "N of 3" line follows', async ({ browser }) => {
    const { ctx, page } = await ctxAt(browser, 390, { reducedMotion: 'reduce' })
    await go(page, '/mobile')
    const pos = page.locator('.mk-pos')
    const next = page.getByRole('button', { name: 'Next screen' })
    const prev = page.getByRole('button', { name: 'Previous screen' })
    await expect(pos).toHaveText('1 of 3')
    await expect(prev).toHaveAttribute('aria-disabled', 'true')
    await expect(next).not.toHaveAttribute('aria-disabled', 'true')
    // Mutation: make step() return 0 in SpectrumMobile.jsx → the line stays on "1 of 3".
    await next.click()
    await expect(pos).toHaveText('2 of 3')
    await next.click()
    await expect(pos).toHaveText('3 of 3')
    await expect(next).toHaveAttribute('aria-disabled', 'true')
    await prev.click()
    await expect(pos).toHaveText('2 of 3')
    await ctx.close()
  })

  test('at 1440 the three phones stand in one row, with no strip controls', async ({ page }) => {
    await go(page, '/mobile')
    const tops = await page.locator('.mk-frame').evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().top)))
    expect(tops).toHaveLength(3)
    expect(new Set(tops).size, 'the phones are not in one row').toBe(1)
    expect(await page.locator('.mk-phones').evaluate((el) => getComputedStyle(el).scrollSnapType)).toBe('none')
    await expect(page.locator('.mk-bar')).toBeHidden()
  })
})

test.describe('the closing band and footer, light and dark', () => {
  // The light page ends light: the closing band and the home-style footer take the page ground and ink,
  // the wash is dimmed, the dark theme's screen-blend core is gone and the horizon band is halved.
  const read = (page) => page.evaluate(() => {
    const parse = (c) => c.match(/[\d.]+/g).map(Number)
    const lum = ([r, g, b]) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4 }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b) }
    const ratio = (a, b) => { const x = lum(a); const y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05) }
    const cs = (sel) => getComputedStyle(document.querySelector(sel))
    const bg = parse(cs('.sp-footer--home').backgroundColor)
    const text = ['.sp-footer-say', '.sp-footer-col-h', '.sp-footer-copy', '.sp-footer-place', '.sp-footer-col a'].map((sel) => [sel, ratio(parse(cs(sel).color), bg)])
    const band = ['.hm-close h2', '.hm-close p'].map((sel) => [sel, ratio(parse(cs(sel).color), parse(cs('.hm-close').backgroundColor))])
    return {
      closeBg: cs('.hm-close').backgroundColor, footBg: cs('.sp-footer--home').backgroundColor,
      ink: cs('.sp-footer--home').color, horizon: [cs('.sp-footer-horizon').opacity, cs('.sp-footer-horizon').height],
      core: cs('.sp-footer-core').display, text, band,
    }
  })

  for (const w of [1440, 390]) {
    test(`light theme at ${w}px: the closing band and the footer are on the light ground, and their text reads`, async ({ browser }) => {
      const { ctx, page } = await ctxAt(browser, w, { theme: 'light' })
      await go(page, '/mobile')
      const got = await read(page)
      // Mutation: delete the "Light theme: /tools and /mobile" block in home-footer.css -> both grounds are still the dark rgb(6, 6, 7).
      expect(got.closeBg).toBe('rgb(245, 245, 242)')
      expect(got.footBg).toBe('rgb(245, 245, 242)')
      expect(got.ink).toBe('rgb(18, 20, 24)')
      expect(got.core, 'the screen-blend core only works on dark').toBe('none')
      expect(got.horizon[0]).toBe('0.3')
      expect(got.horizon[1], 'the horizon band is halved').toBe(w >= 768 ? '340px' : '190px')
      for (const [what, r] of [...got.text, ...got.band]) expect(r, `${what} at ${w}px is ${r.toFixed(2)}:1`).toBeGreaterThanOrEqual(4.5)
      await ctx.close()
    })

    test(`dark theme at ${w}px: the closing band and the footer keep the dark ground`, async ({ browser }) => {
      const { ctx, page } = await ctxAt(browser, w, { theme: 'dark' })
      await go(page, '/mobile')
      const got = await read(page)
      expect(got.closeBg).toBe('rgb(6, 6, 7)')
      expect(got.footBg).toBe('rgb(6, 6, 7)')
      expect(got.core).toBe('block')
      expect(Number(got.horizon[0])).toBeGreaterThanOrEqual(0.5)
      for (const [what, r] of [...got.text, ...got.band]) expect(r, `${what} at ${w}px is ${r.toFixed(2)}:1`).toBeGreaterThanOrEqual(4.5)
      await ctx.close()
    })
  }

  for (const w of [390, 320]) {
    test(`at ${w}px the closing heading and line start at the content edge`, async ({ browser }) => {
      const { ctx, page } = await ctxAt(browser, w)
      await go(page, '/mobile')
      const xs = await page.evaluate(() => ['.hm-close h2', '.hm-close p', '.hm-close-cta'].map((s) => Math.round(document.querySelector(s).getBoundingClientRect().left)))
      // Mutation: delete `.mkt .hm-close h2 { margin: 0 }` in v3-marketing.css -> the heading is indented 14px.
      expect(xs, 'h2, line and button share one left edge').toEqual([16, 16, 16])
      await ctx.close()
    })
  }

  test('at 390 the footer keeps its groups in two stacks, with Legal under Support', async ({ browser }) => {
    const { ctx, page } = await ctxAt(browser, 390)
    await go(page, '/mobile')
    const [tools, , , support, legal] = await page.locator('footer .sp-footer-col-h').evaluateAll((els) => els.map((e) => { const r = e.getBoundingClientRect(); return { x: Math.round(r.left), y: Math.round(r.top) } }))
    // Mutation: delete `columns: 2` on .sp-footer-links in home-footer.css -> everything stacks in one column.
    expect(legal.x, 'Legal shares a column with Support').toBe(support.x)
    expect(legal.y, 'Legal sits under Support').toBeGreaterThan(support.y)
    expect(support.x, 'Support is in the second column').toBeGreaterThan(tools.x)
    await ctx.close()
  })

  test('at 390 the first phone and its caption start at the content edge', async ({ browser }) => {
    const { ctx, page } = await ctxAt(browser, 390, { reducedMotion: 'reduce' })
    await go(page, '/mobile')
    const xs = await page.evaluate(() => {
      const fig = document.querySelector('.mk-phones .mk-fig')
      return [fig, fig.querySelector('.mk-frame'), fig.querySelector('figcaption')].map((e) => Math.round(e.getBoundingClientRect().left))
    })
    // Mutation: delete `.mkt .mk-fig { justify-items: stretch }` in v3-marketing.css -> the caption centres inside the figure (x=56).
    expect(xs[0]).toBe(16)
    expect(xs[2], 'the caption starts where the phone does').toBe(16)
    await ctx.close()
  })
})

test.describe('reduced motion', () => {
  test('the sheet does not animate and leaves at once', async ({ browser }) => {
    const { ctx, page } = await ctxAt(browser, 390, { reducedMotion: 'reduce' })
    await go(page, '/mobile')
    await menuTab(page).click()
    await expect(page.locator('.pnav-sheet')).toBeVisible()
    // Reduced motion swaps the slide for a 120ms fade (menu-stage.css, mx-stage-in): the only
    // animation the sheet may run is that one, never the slide.
    const running = await page.evaluate(() => (document.getAnimations?.() || [])
      .filter((a) => a.playState === 'running' && a.effect?.target?.matches?.('.pnav-sheet'))
      .map((a) => a.animationName).filter(Boolean))
    expect(running.filter((n) => n !== 'mx-stage-in'), 'the sheet still slides under reduced motion').toEqual([])
    await page.keyboard.press('Escape')
    await expect(page.locator('.pnav-sheet')).toHaveCount(0)
    await ctx.close()
  })
})
