// Nav touch behaviour and labels (menus and nav soft redesign, slice 3).
//
// What this pins, at 390 (touch), 768 (touch) and 1440 (mouse):
//   · Hover styles apply only where a pointer can hover. A pointer over the phone
//     tab or a marketing quiet link leaves it as it was on a touch screen; on a
//     mouse the same move still lights it (the control).
//   · The marketing quiet links (Tools / Plans / On mobile) are drawn 44px tall at
//     every width and for every pointer, so a finger needs no extra hit area and a
//     mouse gets none: the boxes are the same on touch and with a mouse.
//   · The Admin dashboard row in the account popover has a shield icon, sized and
//     aligned like its sibling rows, for the admin only.
//   · The app's menus name /plans "Pricing" and its settings row reads "Account and
//     settings". The marketing footer names it "Plans", as the marketing bar does.
//   · The marketing footer's Privacy / Terms / Credits links: the home page keeps
//     them in the LEGAL column at every width; every other marketing page shows
//     them once, in the baseline row up to 760px and as the LEGAL column from
//     761px. Both sets sit in the page from the first render, so crossing the line
//     moves nothing.
//
// The drawn quiet links are 44px tall and set in the UI sans: sentence case, 14px,
// weight 400, normal tracking.
import { test, expect } from './base.js'
import { go, signIn, watch } from './helpers.js'

const PHONE = { name: '390 touch', width: 390, height: 844, touch: true }
const TABLET = { name: '768 touch', width: 768, height: 1024, touch: true }
const DESKTOP = { name: '1440', width: 1440, height: 900, touch: false }

async function open(browser, size, persona) {
  const ctx = await browser.newContext({
    viewport: { width: size.width, height: size.height },
    hasTouch: size.touch,
    isMobile: size.touch,
  })
  const page = await ctx.newPage()
  watch(page, `${persona} at ${size.name}`)
  return { ctx, page }
}

const centre = async (loc) => {
  const b = await loc.boundingBox()
  return { x: b.x + b.width / 2, y: b.y + b.height / 2 }
}
const canHover = (page) => page.evaluate(() => matchMedia('(hover: hover)').matches)
const colour = (loc) => loc.evaluate((el) => getComputedStyle(el).color)
// Ink and fill of a destination: both sit on the .pnav-dest group, which the link inherits from.
const look = (loc) => loc.evaluate((el) => ({ ink: getComputedStyle(el).color, fill: getComputedStyle(el.closest('.pnav-dest')).backgroundColor }))

// ── 3a: hover only where a pointer can hover ─────────────────────────────────
test.describe('hover styles', () => {
  test('390 touch: a pointer over a phone tab does not ink it like the current tab', async ({ browser }) => {
    const { ctx, page } = await open(browser, PHONE, 'a phone visitor')
    await go(page, '/discover')
    expect(await canHover(page), 'POSITIVE CONTROL: this context can hover').toBe(false)
    const tab = page.locator('.pnav-tab:not(.is-current):not([aria-expanded="true"])').first()
    await expect(tab).toBeVisible()
    const rest = await colour(tab)
    const current = await colour(page.locator('.pnav-tab.is-current').first())
    // V3 (v3-shell.css): the resting tab is the solid --v3-t56 and the current one --v3-ink, so the two differ
    // in colour, not alpha. A hover that latched would turn the resting tab to the ink.
    expect(rest, `the resting tab should not wear the current tab's ink (rest ${rest}, current ${current})`).not.toBe(current)
    const { x, y } = await centre(tab)
    await page.mouse.move(x, y)
    await page.waitForTimeout(250)
    expect(await tab.evaluate((el) => el.matches(':hover')), 'the pointer is not over the tab, so this proves nothing').toBe(true)
    expect(await colour(tab), 'a hover latched the tab to the current ink').toBe(rest)
    await ctx.close()
  })

  test('390 with a mouse: the same move does ink the tab (control)', async ({ browser }) => {
    const { ctx, page } = await open(browser, { ...PHONE, name: '390 mouse', touch: false }, 'a narrow desktop window')
    await go(page, '/discover')
    expect(await canHover(page)).toBe(true)
    const tab = page.locator('.pnav-tab:not(.is-current):not([aria-expanded="true"])').first()
    await expect(tab).toBeVisible()
    const rest = await colour(tab)
    const { x, y } = await centre(tab)
    await page.mouse.move(x, y)
    await expect.poll(() => colour(tab), { message: `a hover no longer inks the tab (rest ${rest})` }).not.toBe(rest)
    await ctx.close()
  })

  // The destination group rests at --t1 on no fill and goes to --t0 on --bg-2 on a hover that a pointer can make.
  // Home has no active destination, so nothing here is filled for another reason.
  test('768 touch: a pointer over a destination link leaves it at rest', async ({ browser }) => {
    const { ctx, page } = await open(browser, TABLET, 'a tablet visitor')
    await go(page, '/')
    expect(await canHover(page), 'POSITIVE CONTROL: this context can hover').toBe(false)
    const link = page.locator('.pnav-dest-link', { hasText: 'Tools' })
    await expect(link).toBeVisible()
    // The group fades its colour in on load; read "at rest" only once that has finished,
    // or the baseline is a frame from the middle of the fade (flaked 1 run in 6).
    const settled = () => link.evaluate((el) => el.closest('.pnav-dest').getAnimations().filter((a) => a.playState === 'running').length)
    await expect.poll(settled, { message: 'the nav colour fade never finished' }).toBe(0)
    const rest = await look(link)
    const { x, y } = await centre(link)
    await page.mouse.move(x, y)
    await expect.poll(settled).toBe(0)
    expect(await link.evaluate((el) => el.matches(':hover')), 'the pointer is not over the link, so this proves nothing').toBe(true)
    expect(await look(link), 'a hover latched the hover look').toEqual(rest)
    await ctx.close()
  })

  test('1440 mouse: hovering a destination link inks it and fills its pill (control)', async ({ browser }) => {
    const { ctx, page } = await open(browser, DESKTOP, 'a desktop visitor')
    await go(page, '/')
    const link = page.locator('.pnav-dest-link', { hasText: 'Tools' })
    await expect(link).toBeVisible()
    const rest = await look(link)
    await link.hover()
    await expect.poll(() => look(link), { message: 'a hover no longer lights the link' }).not.toEqual(rest)
    await ctx.close()
  })
})

// ── 3b: the quiet links' size ────────────────────────────────────────────────
// The one header's destination links (a 44px pill each). Learn and Plans fold into More under 1100.
const WIDE_LINKS = ['Tools', 'Discover', 'Learn', 'Plans', 'Dashboard']
const NARROW_LINKS = ['Tools', 'Discover', 'More', 'Dashboard']

const quietBoxes = (page) => page.locator('.pnav-dest-link').evaluateAll((els) => els.map((el) => {
  const r = el.getBoundingClientRect()
  return { text: el.textContent.trim(), x: r.x, y: r.y, w: r.width, h: r.height }
}))

// Which quiet link, if any, owns the point.
const ownerAt = (page, x, y) => page.evaluate(
  ([px, py]) => document.elementFromPoint(px, py)?.closest('.pnav-dest-link')?.textContent.trim() ?? null,
  [x, y],
)

test.describe('quiet links', () => {
  test('768 touch: each link is a 44px tall target and its box is the one a mouse sees', async ({ browser }) => {
    const touch = await open(browser, TABLET, 'a tablet visitor')
    await go(touch.page, '/')
    expect(await touch.page.evaluate(() => matchMedia('(pointer: coarse)').matches), 'POSITIVE CONTROL: not a coarse pointer').toBe(true)
    const mouse = await open(browser, { ...TABLET, name: '768 mouse', touch: false }, 'a tablet-width desktop window')
    await go(mouse.page, '/')
    expect(await mouse.page.evaluate(() => matchMedia('(pointer: coarse)').matches)).toBe(false)

    const drawn = await quietBoxes(touch.page)
    const base = await quietBoxes(mouse.page)
    expect(drawn.map((b) => b.text)).toEqual(NARROW_LINKS)
    drawn.forEach((b, i) => {
      expect(b.h, `${b.text} is not drawn 44px tall`).toBe(44)
      // The same layout for a finger and a mouse: every edge matches.
      for (const k of ['x', 'y', 'w', 'h']) expect(b[k], `${b.text} ${k} moved on touch`).toBeCloseTo(base[i][k], 2)
    })
    // Neighbouring links never share a point.
    drawn.slice(1).forEach((b, i) => expect(b.x, `${b.text} overlaps ${drawn[i].text}`).toBeGreaterThanOrEqual(drawn[i].x + drawn[i].w))

    for (const b of drawn) {
      const cx = b.x + b.w / 2
      const cy = b.y + b.h / 2
      expect(await ownerAt(touch.page, cx, cy - 21), `a tap 21px above ${b.text} misses it`).toBe(b.text)
      expect(await ownerAt(touch.page, cx, cy + 21), `a tap 21px below ${b.text} misses it`).toBe(b.text)
    }
    await touch.ctx.close()
    await mouse.ctx.close()
  })

  test('1440 mouse: the links are the same 44px target, and no taller', async ({ browser }) => {
    const { ctx, page } = await open(browser, DESKTOP, 'a desktop visitor')
    await go(page, '/')
    const boxes = await quietBoxes(page)
    expect(boxes.map((b) => b.text)).toEqual(WIDE_LINKS)
    for (const b of boxes) {
      const cx = b.x + b.w / 2
      const cy = b.y + b.h / 2
      expect(b.h).toBe(44)
      expect(await ownerAt(page, cx, cy + 21), `${b.text} does not reach its own 44px`).toBe(b.text)
      expect(await ownerAt(page, cx, cy + 25), `${b.text} reaches past its 44px under a mouse`).toBeNull()
    }
    await ctx.close()
  })

  test('1440 mouse: the links are set in the UI sans, sentence case, not mono capitals', async ({ browser }) => {
    const { ctx, page } = await open(browser, DESKTOP, 'a desktop visitor')
    await go(page, '/')
    const sans = await page.evaluate(() => {
      const probe = document.createElement('span')
      probe.style.fontFamily = 'var(--font)'
      document.body.appendChild(probe)
      const family = getComputedStyle(probe).fontFamily
      probe.remove()
      return family
    })
    const styles = await page.locator('.pnav-dest-link').evaluateAll((els) => els.map((el) => {
      const cs = getComputedStyle(el)
      return { text: el.textContent.trim(), family: cs.fontFamily, size: parseFloat(cs.fontSize), weight: Number(cs.fontWeight), tracking: cs.letterSpacing, transform: cs.textTransform }
    }))
    expect(styles.map((s) => s.text)).toEqual(WIDE_LINKS)
    for (const s of styles) {
      expect(s.family, `${s.text} is not in the UI sans`).toBe(sans)
      expect(s.size, `${s.text} is under the 13px floor`).toBeGreaterThanOrEqual(13)
      expect(s.weight, `${s.text} is heavier than 600`).toBeLessThanOrEqual(600)
      expect(s.tracking, `${s.text} is tracked`).toBe('normal')
      expect(s.transform, `${s.text} is uppercased`).toBe('none')
    }
    await ctx.close()
  })

  test('390 touch: the links are not drawn (the Menu tab carries them)', async ({ browser }) => {
    const { ctx, page } = await open(browser, PHONE, 'a phone visitor')
    await go(page, '/')
    await expect(page.locator('.pnav-dest-link').first()).toBeHidden()
    await ctx.close()
  })
})

// ── 3c / 3d: the Admin row and the labels ────────────────────────────────────
test.describe('account menu rows', () => {
  for (const size of [TABLET, DESKTOP]) {
    test(`an admin's Admin dashboard row has a shield icon laid out like its siblings, at ${size.name}`, async ({ browser }) => {
      const { ctx, page } = await open(browser, size, 'the founder')
      await signIn(page, { admin: true, projects: 1 })
      await go(page, '/discover')
      const trigger = page.locator('.pnav-avatar-btn')
      if (size.touch) await trigger.tap()
      else await trigger.click()
      const pop = page.locator('#pnav-account-pop')
      await expect(pop).toBeVisible()
      // Measure at rest: a popover mid-entrance is scaled and offset.
      await page.evaluate(() => Promise.all(document.getAnimations()
        .filter((a) => a.effect?.getComputedTiming().endTime !== Infinity)
        .map((a) => a.finished.catch(() => {}))))
      const admin = pop.getByRole('link', { name: 'Admin dashboard', exact: true })
      const settings = pop.getByRole('link', { name: 'Account and settings', exact: true })
      await expect(admin).toHaveAttribute('href', '/admin')
      const icon = admin.locator('svg')
      await expect(icon, 'the Admin dashboard row has no icon').toHaveCount(1)
      await expect(icon).toHaveAttribute('aria-hidden', 'true')
      await expect(icon).toHaveAttribute('width', '16')
      const ib = await icon.boundingBox()
      const sb = await settings.locator('svg').boundingBox()
      expect(ib.width, 'the icon is not the size of the other rows\' icons').toBeCloseTo(sb.width, 1)
      expect(ib.height).toBeCloseTo(sb.height, 1)
      expect(ib.x, 'the icon does not line up with the other rows\' icons').toBeCloseTo(sb.x, 1)
      const ab = await admin.boundingBox()
      const gb = await settings.boundingBox()
      expect(ab.height, 'the icon changed the row height').toBeCloseTo(gb.height, 1)
      // The label's text starts where the other rows' text does.
      const at = await admin.locator('span').boundingBox()
      const st = await settings.locator('span').boundingBox()
      expect(at.x).toBeCloseTo(st.x, 1)
      await ctx.close()
    })
  }

  test('a member who is not the admin sees no Admin dashboard row', async ({ browser }) => {
    const { ctx, page } = await open(browser, DESKTOP, 'a free member')
    await signIn(page, { projects: 1 })
    await go(page, '/discover')
    await page.locator('.pnav-avatar-btn').click()
    await expect(page.locator('#pnav-account-pop')).toBeVisible()
    await expect(page.getByRole('link', { name: 'Admin dashboard' })).toHaveCount(0)
    await ctx.close()
  })

  test('1440: the popover says "Account and settings" (signed in); signed out the header says "Plans"', async ({ browser }) => {
    const member = await open(browser, DESKTOP, 'a free member')
    await signIn(member.page, { projects: 1 })
    await go(member.page, '/discover')
    await member.page.locator('.pnav-avatar-btn').click()
    const pop = member.page.locator('#pnav-account-pop')
    await expect(pop.getByRole('link', { name: 'Account and settings', exact: true })).toHaveAttribute('href', '/settings')
    await expect(pop).not.toContainText('Account & settings')
    await member.ctx.close()

    // Signed out there is no account popover (Log in opens the dialog), and the header names /plans "Plans", never "Pricing".
    const visitor = await open(browser, DESKTOP, 'a signed-out visitor')
    await go(visitor.page, '/discover')
    await expect(visitor.page.locator('.pnav').getByRole('link', { name: 'Plans', exact: true })).toHaveAttribute('href', '/plans')
    await expect(visitor.page.locator('.pnav').getByText('Pricing')).toHaveCount(0)
    await expect(visitor.page.locator('#pnav-account-pop')).toHaveCount(0)
    await visitor.ctx.close()
  })

  test('390: the phone sheet says "Plans" (signed out) and "Account and settings" (signed in)', async ({ browser }) => {
    const visitor = await open(browser, PHONE, 'a signed-out visitor')
    await go(visitor.page, '/create/palette')
    await visitor.page.locator('nav.pnav-tabs').getByRole('button', { name: 'You', exact: true }).tap()
    const sheet = visitor.page.locator('.pnav-sheet')
    await expect(sheet).toBeVisible()
    await expect(sheet.getByRole('link', { name: 'Plans', exact: true })).toHaveAttribute('href', '/plans')
    await expect(sheet).not.toContainText('Pricing & plans')
    await visitor.ctx.close()

    const member = await open(browser, PHONE, 'a free member')
    await signIn(member.page, { projects: 1 })
    await go(member.page, '/create/palette')
    await member.page.locator('nav.pnav-tabs').getByRole('button', { name: 'You', exact: true }).tap()
    const memberSheet = member.page.locator('.pnav-sheet')
    await expect(memberSheet.getByRole('link', { name: 'Account and settings', exact: true })).toHaveAttribute('href', '/settings')
    await expect(memberSheet).not.toContainText('Account & settings')
    await member.ctx.close()
  })
})

// ── 3d: the footers' name for /plans ─────────────────────────────────────────
// One footer, so every page calls /plans "Plans", as the marketing bar does.
for (const size of [PHONE, TABLET, DESKTOP]) {
  test.describe(`footers at ${size.name}`, () => {
    test('the marketing footer links /plans as Plans, and no link is called Pricing', async ({ browser }) => {
      const { ctx, page } = await open(browser, size, 'a visitor at the foot of the front page')
      await go(page, '/')
      const footer = page.locator('footer.sp-footer')
      await footer.scrollIntoViewIfNeeded()
      await expect(footer.locator('a[href="/plans"]')).toHaveText('Plans')
      await expect(footer.getByRole('link', { name: 'Pricing', exact: true })).toHaveCount(0)
      await ctx.close()
    })

    test('the footer on a reading page links /plans as Plans too, and no link is called Pricing', async ({ browser }) => {
      const { ctx, page } = await open(browser, size, 'a visitor at the foot of a reading page')
      await go(page, '/privacy')
      const footer = page.locator('footer.sp-footer')
      await footer.scrollIntoViewIfNeeded()
      await expect(footer.locator('a[href="/plans"]')).toHaveText('Plans')
      await expect(footer.getByRole('link', { name: 'Pricing', exact: true })).toHaveCount(0)
      await ctx.close()
    })
  })
}

// ── 3e: the legal links, once at every width ─────────────────────────────────
const LEGAL = [['Privacy', '/privacy'], ['Terms', '/terms'], ['Credits', '/credits']]
// Groups: Tools, Project, Explore and Support, plus Legal once it is a column.
const WIDTHS = [
  { width: 390, inColumn: false, groups: 4 },
  { width: 760, inColumn: false, groups: 4 },
  { width: 761, inColumn: true, groups: 5 },
  { width: 768, inColumn: true, groups: 5 },
  { width: 1440, inColumn: true, groups: 5 },
]

// The home-style footer (the front page, /tools and /mobile) keeps the LEGAL column at every width and has no baseline row of them.
const HOME_FOOTER_ROUTES = [['/', 'front page'], ['/tools', '/tools'], ['/mobile', '/mobile']]
for (const [route, label] of HOME_FOOTER_ROUTES) {
  for (const w of WIDTHS) {
    if (route === '/' && w.width < 768) continue // its phone footer folds: the test below
    const touch = w.width <= 768
    test(`${label} at ${w.width}: Privacy, Terms and Credits are shown once, in the LEGAL column`, async ({ browser }) => {
      const { ctx, page } = await open(browser, { name: String(w.width), width: w.width, height: 900, touch }, 'a visitor reading the footer')
      await go(page, route)
      const footer = page.locator('footer.sp-footer')
      await footer.scrollIntoViewIfNeeded()
      for (const [name, href] of LEGAL) {
        await expect(footer.locator(`a[href="${href}"]`), `${name} should be in the page once`).toHaveCount(1)
        await expect(footer.locator(`.sp-footer-col--legal a[href="${href}"]`), `${name} should sit in the LEGAL column`).toBeVisible()
      }
      await expect(footer.locator('.sp-footer-legal-links'), 'the baseline row of legal links is back on the page').toHaveCount(0)
      await expect(footer.getByRole('navigation', { name: 'Legal' })).toHaveCount(0)
      await expect(footer.locator('.sp-footer-col--legal .sp-footer-col-h')).toHaveText('Legal')
      await ctx.close()
    })
  }
}

for (const width of [390, 767]) {
  test(`front page at ${width}: Privacy, Terms and Credits are in the page once, under Support and legal`, async ({ browser }) => {
    const { ctx, page } = await open(browser, { name: String(width), width, height: 900, touch: true }, 'a visitor reading the footer')
    await go(page, '/')
    const footer = page.locator('footer.sp-footer')
    await footer.scrollIntoViewIfNeeded()
    await footer.locator('summary', { hasText: 'Support and legal' }).tap()
    for (const [name, href] of LEGAL) {
      await expect(footer.locator(`a[href="${href}"]`), `${name} should be in the page once`).toHaveCount(1)
      await expect(footer.locator(`a[href="${href}"]`)).toBeVisible()
    }
    await ctx.close()
  })
}

// Every marketing page that keeps the plain footer (here /sitemap) carries both sets and lets CSS choose.
for (const w of WIDTHS) {
  const touch = w.width <= 768
  test(`/sitemap at ${w.width}: Privacy, Terms and Credits are shown once, in the ${w.inColumn ? 'LEGAL column' : 'baseline row'}`, async ({ browser }) => {
    const { ctx, page } = await open(browser, { name: String(w.width), width: w.width, height: 900, touch }, 'a visitor reading the footer')
    await go(page, '/sitemap')
    const footer = page.locator('footer.sp-footer')
    await footer.scrollIntoViewIfNeeded()
    const keep = w.inColumn ? '.sp-footer-col--legal' : '.sp-footer-legal-links'
    const drop = w.inColumn ? '.sp-footer-legal-links' : '.sp-footer-col--legal'
    for (const [name, href] of LEGAL) {
      // Both are in the page, which is what lets CSS choose without a re-render.
      await expect(footer.locator(`a[href="${href}"]`), `${name} should be in the page twice`).toHaveCount(2)
      // For a person, and for a screen reader, it is there once.
      await expect(footer.getByRole('link', { name, exact: true }), `${name} should be reachable once`).toHaveCount(1)
      await expect(footer.locator(`${keep} a[href="${href}"]`)).toBeVisible()
      await expect(footer.locator(`${drop} a[href="${href}"]`)).toBeHidden()
    }
    await expect(footer.getByRole('navigation', { name: 'Legal' })).toHaveCount(w.inColumn ? 0 : 1)
    const groups = await footer.locator('.sp-footer-col').evaluateAll((cols) => cols.filter((c) => c.getClientRects().length > 0).length)
    expect(groups, `${w.width}px should draw ${w.groups} link groups`).toBe(w.groups)
    if (w.inColumn) await expect(footer.locator('.sp-footer-col--legal .sp-footer-col-h')).toHaveText('Legal')
    await ctx.close()
  })
}

// Nothing in the footer's link markup changes after it first appears, at either
// side of the 760/761 line, and its height is the same once it has settled.
for (const width of [760, 761]) {
  test(`/sitemap at ${width}: the footer's links and height do not change after it first appears`, async ({ browser }) => {
    const { ctx, page } = await open(browser, { name: String(width), width, height: 900, touch: false }, 'a visitor loading the page')
    await page.addInitScript(() => {
      const state = { first: null, linkChanges: 0 }
      window.__footerWatch = state
      new MutationObserver((records) => {
        const f = document.querySelector('footer.sp-footer')
        if (!f || !f.querySelector('a[href="/privacy"]')) return
        if (!state.first) {
          state.first = { links: f.querySelectorAll('a[href="/privacy"]').length, height: f.getBoundingClientRect().height }
          return
        }
        for (const r of records) {
          for (const n of [...r.addedNodes, ...r.removedNodes]) {
            if (n.nodeType === 1 && (n.matches?.('a, li, nav, .sp-footer-col') || n.querySelector?.('a'))) state.linkChanges++
          }
        }
      }).observe(document, { childList: true, subtree: true })
    })
    await go(page, '/sitemap')
    await page.locator('footer.sp-footer').scrollIntoViewIfNeeded()
    await page.waitForTimeout(800)
    const seen = await page.evaluate(() => {
      const f = document.querySelector('footer.sp-footer')
      return { ...window.__footerWatch, links: f.querySelectorAll('a[href="/privacy"]').length, height: f.getBoundingClientRect().height }
    })
    expect(seen.first, 'the footer was never seen to appear').not.toBeNull()
    expect(seen.first.links, 'the footer did not start with both legal sets').toBe(2)
    expect(seen.links).toBe(2)
    expect(seen.linkChanges, 'footer links were added or removed after the first render').toBe(0)
    expect(seen.height, 'the footer changed height after it first appeared').toBeCloseTo(seen.first.height, 0)
    await ctx.close()
  })
}
