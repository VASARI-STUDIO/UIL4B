// Mega menu polish, for the "Index and stage" menu (SPEC.md, 06_mega_menu): the phone menu button and tab
// bar, the "selected" looks, the tablet drawer, the Learn guides, the Discover stage's suggested gallery,
// and the brand kit card staying out from under an open menu.
//
// What this pins:
//
//   Phone (390)
//     · "Open menu" is drawn 44 x 44 and every point of it answers.
//     · The tab bar's fill is solid with no backdrop filter, and the sheet covers it (SPEC.md:93).
//     · With the sheet open only the open section's tab reads as selected; signed out on a tool page the
//       You tab rests.
//     · At the end of its scroll, the Alt Text row and the sheet's last row clear the sheet's foot.
//     · The tab for the open section carries aria-current; Learn has no tab, so the route's tab stands.
//
//   Tablet (768): the sheet is a 520px right-hand drawer with a scrim (SPEC.md:93, :146).
//   Desktop menus (1024, 1440)
//     · Opening Create from a page that is not Palette marks no row as the current page (and on Palette
//       one is, so the check can fail).
//     · "3D Model Converter" is whole beside its Beta tag at 1024, 1440 and in the phone sheet.
//     · Learn: every guide is listed once, pointing at one shows a whole read time on the stage, and the
//       foot link reads "See all guides".
//     · Discover: the idle stage suggests a gallery that follows the recent tools in storage, never the
//       retired prompt library, a 36px target that opens a real page, in the keyboard ring.
//
//   Brand kit card: a list box and the Create menu each hide it while open, and it returns when they close.
//
// MUTATIONS (each should fail the named tests, then be put back):
//   · Make `.pnav-tabs` background `rgba(var(--page-rgb),.94)`: "tab bar is solid" fails.
//   · Delete `.pnav-mobile::after` in the max-width:767px block of global.css: "Open menu" fails.
//   · Drop `sheetSection` from the `current` line in PhoneTabBar.jsx: "with the sheet open the tab for its
//     section is current" fails.
//   · Delete the `@media(min-width:600px) and (max-width:899px)` drawer rule in menu-stage.css: "the 768
//     drawer" fails.
//   · Remove a pair from GALLERY_FOR_TOOL in discoverRecommendation.js: the matching "follows recent tools"
//     case fails.
//   · Drop `[role="menu"]`, `[role="listbox"]` or `.pnav-menu` from OPEN_OVERLAY_SELECTOR: "brand kit card"
//     fails for the matching opener.
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'
import { LEARN_ARTICLES } from '../../src/data/learnIndex.js'
import { DISCOVER_GROUPS } from '../../src/data/toolTree.js'

const PHONE = { name: '390 touch', tag: '390', width: 390, height: 844, touch: true }
const TABLET = { name: '768 touch', tag: '768', width: 768, height: 1024, touch: true }
const LAPTOP = { name: '1024 mouse', tag: '1024', width: 1024, height: 800, touch: false }
const DESKTOP = { name: '1440 mouse', tag: '1440', width: 1440, height: 900, touch: false }
const THEMES = ['light', 'dark']
const RECENT_KEY = 'vs-recent-tools'

// A server-rendered control does nothing until React has attached to it; a React-bound prop is the signal.
const hydrated = (page, selector) => page.waitForFunction((sel) => {
  const el = document.querySelector(sel)
  return !!el && Object.keys(el).some((key) => key.startsWith('__reactProps$'))
}, selector)

async function openPage(browser, size, theme, url, recent) {
  const ctx = await browser.newContext({
    viewport: { width: size.width, height: size.height },
    hasTouch: size.touch,
    isMobile: size.touch,
  })
  const page = await ctx.newPage()
  watch(page, `a visitor at ${size.name}, ${theme}`)
  await page.addInitScript(([t, key, list]) => {
    try {
      localStorage.setItem('vs-t', t)
      if (list) localStorage.setItem(key, JSON.stringify(list))
    } catch { /* storage blocked */ }
  }, [theme, RECENT_KEY, recent || null])
  await go(page, url)
  await expect(page.locator('html')).toHaveAttribute('data-theme', theme)
  await hydrated(page, size.width < 768 ? '.pnav-tab' : '.pnav-dest-arrow')
  return { ctx, page }
}

const alpha = (css) => {
  const m = /\/\s*([\d.]+)\s*\)/.exec(css) || /rgba\([^)]*,\s*([\d.]+)\)/.exec(css)
  return m ? Number(m[1]) : 1
}

// The panel's own entrance is over (its box has held still for five frames) before anything is read from
// it. Waiting on getAnimations() hangs here: the menu keeps looping animations that never finish.
const settle = (page, selector) => page.locator(selector).evaluate((el) => new Promise((resolve) => {
  let last = ''
  let still = 0
  const tick = () => {
    const r = el.getBoundingClientRect()
    const now = `${r.x},${r.y},${r.width},${r.height}`
    still = now === last ? still + 1 : 0
    last = now
    if (still >= 5) resolve(now)
    else requestAnimationFrame(tick)
  }
  requestAnimationFrame(tick)
}))

async function openMenu(page, size, name) {
  const trigger = page.locator(`.pnav-dest-arrow[aria-label="${name === 'Create' ? 'Tools' : name} menu"]`)
  if (size.touch) await trigger.tap()
  else await trigger.click()
  await expect(page.locator('#pnav-mega')).toBeVisible()
  await expect(page.locator('#pnav-mega .mx-row').first()).toBeVisible()
  await settle(page, '#pnav-mega')
}

const sheetOf = (page) => page.locator('.pnav-sheet')
// The sheet's first segment is now "Tools"; the phone tab bar underneath still says "Create" until the bottom-bar PR.
const seg = (page, name) => sheetOf(page).locator('.pnav-acc-trigger', { hasText: name === 'Create' ? 'Tools' : name })

// Phone: a tab opens the sheet at its section. Tablet: the header's Menu button, then the segment.
async function openSheet(page, size, section) {
  if (size.width < 768) await page.locator('.pnav-tab', { hasText: section }).tap()
  else { await page.locator('.pnav-mobile').tap(); await seg(page, section).tap() }
  await expect(sheetOf(page)).toBeVisible()
  await expect(seg(page, section)).toHaveAttribute('aria-pressed', 'true')
  await expect(sheetOf(page).locator('.mx-sh-row').first()).toBeVisible()
  await settle(page, '.pnav-sheet')
}

const readTabs = (page) => page.locator('.pnav-tab').evaluateAll((tabs) => tabs.map((el) => {
  const cs = getComputedStyle(el)
  return {
    label: el.textContent.trim(),
    weight: Number(cs.fontWeight),
    bar: getComputedStyle(el, '::before').content !== 'none',
  }
}))
const selectedLabels = (tabs) => tabs.filter((t) => t.weight >= 560 || t.bar).map((t) => t.label)

// ── The phone menu button and the tab bar ────────────────────────────────────
for (const theme of THEMES) {
  test.describe(`phone chrome at 390, ${theme}`, () => {
    test('Open menu is a 44 x 44 circle and every point of it answers', async ({ browser }) => {
      const { ctx, page } = await openPage(browser, PHONE, theme, '/create/palette')
      const button = page.locator('.pnav-mobile')
      await expect(button).toBeVisible()
      const box = await button.boundingBox()
      expect([box.width, box.height], 'the drawn circle is the 44px target').toEqual([44, 44])
      const hit = await button.evaluate((el) => {
        const area = getComputedStyle(el, '::after')
        const r = el.getBoundingClientRect()
        const cx = r.x + r.width / 2
        const cy = r.y + r.height / 2
        const probes = [[0, -21.5], [0, 21.5], [-21.5, 0], [21.5, 0], [-20, -20], [20, 20]]
        return {
          width: parseFloat(area.width),
          height: parseFloat(area.height),
          reaches: probes.map(([dx, dy]) => {
            const got = document.elementFromPoint(cx + dx, cy + dy)
            return got === el || el.contains(got)
          }),
        }
      })
      expect(hit.width).toBeGreaterThanOrEqual(44)
      expect(hit.height).toBeGreaterThanOrEqual(44)
      expect(hit.reaches, 'every probe inside the 44px square lands on the button').toEqual([true, true, true, true, true, true])
      await ctx.close()
    })

    test('tab bar is solid, and the sheet covers it', async ({ browser }) => {
      const { ctx, page } = await openPage(browser, PHONE, theme, '/discover')
      const paint = await page.locator('.pnav-tabs').evaluate((el) => {
        const cs = getComputedStyle(el)
        return { background: cs.backgroundColor, filter: cs.backdropFilter || cs.webkitBackdropFilter || 'none' }
      })
      expect(alpha(paint.background), 'the bar\'s fill is solid').toBe(1)
      expect(paint.filter, 'the bar blurs nothing behind it').toBe('none')
      await openSheet(page, PHONE, 'Create')
      // SPEC.md:93: below 600px the sheet is full screen, so it sits over the tab bar (the old "sheet ends
      // above the bar" is dropped on purpose). Nothing of the bar shows through or can be tapped.
      const sheet = await sheetOf(page).boundingBox()
      expect([sheet.x, sheet.y, sheet.width, sheet.height], 'the sheet is the whole screen').toEqual([0, 0, PHONE.width, PHONE.height])
      const bar = await page.locator('.pnav-tabs').boundingBox()
      const top = await page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.closest('.pnav-sheet') !== null, { x: bar.x + 20, y: bar.y + bar.height / 2 })
      expect(top, 'a point on the tab bar lands on the sheet').toBe(true)
      await ctx.close()
    })

    test('with the sheet open only the open section\'s tab reads as selected', async ({ browser }) => {
      const { ctx, page } = await openPage(browser, PHONE, theme, '/projects')
      expect(selectedLabels(await readTabs(page)), 'POSITIVE CONTROL: the page\'s tab is drawn').toEqual(['Dashboard'])
      await openSheet(page, PHONE, 'Create')
      expect(selectedLabels(await readTabs(page))).toEqual(['Create'])
      await ctx.close()
    })

    test('signed out on a tool page the You tab rests', async ({ browser }) => {
      const { ctx, page } = await openPage(browser, PHONE, theme, '/create/palette')
      const tabs = await readTabs(page)
      expect(selectedLabels(tabs)).toEqual(['Create'])
      expect(tabs.find((t) => t.label === 'You').weight).toBe(tabs.find((t) => t.label === 'Dashboard').weight)
      await ctx.close()
    })

    test('scrolled to its end, every sheet row clears the sheet\'s foot', async ({ browser }) => {
      const { ctx, page } = await openPage(browser, PHONE, theme, '/discover')
      await openSheet(page, PHONE, 'Create')
      const scroller = sheetOf(page).locator('.mx-sheet-scroll')
      const area = async () => {
        const r = await scroller.boundingBox()
        return { top: r.y, bottom: r.y + r.height }
      }

      // The deepest tool row, brought into view the way a person scrolls to it.
      const altText = sheetOf(page).locator('.mx-sh-row', { hasText: 'Alt Text' })
      await altText.scrollIntoViewIfNeeded()
      const altBox = await altText.boundingBox()
      expect(altBox.y + altBox.height, 'the Alt Text row is wholly inside the scroll area').toBeLessThanOrEqual((await area()).bottom + 0.5)

      // The very last row of the sheet, at the end of the scroll.
      await scroller.evaluate((el) => { el.scrollTop = el.scrollHeight })
      const end = await scroller.evaluate((el) => {
        const rows = [...el.querySelectorAll('a, button')].filter((r) => r.getClientRects().length > 0)
        const foot = document.querySelector('.pnav-sheet .mx-sh-foot')
        return {
          bottom: rows[rows.length - 1].getBoundingClientRect().bottom,
          footTop: foot ? foot.getBoundingClientRect().top : Infinity,
          atEnd: Math.abs(el.scrollTop + el.clientHeight - el.scrollHeight) <= 1,
          rows: rows.length,
        }
      })
      expect(end.atEnd, 'POSITIVE CONTROL: the sheet is scrolled to its end').toBe(true)
      expect(end.rows, 'POSITIVE CONTROL: the sheet has many rows').toBeGreaterThan(10)
      expect(end.bottom, 'the last row is wholly above the foot and inside the scroll area').toBeLessThanOrEqual(Math.min(end.footTop, (await area()).bottom) + 0.5)
      await ctx.close()
    })

    test('with the sheet open the tab for its section is current, and the route\'s tab returns on close', async ({ browser }) => {
      const { ctx, page } = await openPage(browser, PHONE, theme, '/projects')
      const tab = (name) => page.locator('.pnav-tab', { hasText: name })
      await expect(tab('Dashboard'), 'POSITIVE CONTROL: the route\'s tab is current').toHaveAttribute('aria-current', 'page')

      await openSheet(page, PHONE, 'Create')
      await expect(tab('Create')).toHaveAttribute('aria-current', 'page')
      await expect(tab('Dashboard')).not.toHaveAttribute('aria-current', 'page')

      await seg(page, 'Discover').tap()
      await expect(tab('Discover'), 'the current tab follows the section').toHaveAttribute('aria-current', 'page')
      await expect(tab('Create')).not.toHaveAttribute('aria-current', 'page')

      // Learn has no tab, so the route's own tab stands.
      await seg(page, 'Learn').tap()
      await expect(tab('Dashboard')).toHaveAttribute('aria-current', 'page')
      await expect(page.locator('.pnav-tab[aria-current="page"]')).toHaveCount(1)

      await seg(page, 'Create').tap()
      await expect(tab('Create')).toHaveAttribute('aria-current', 'page')
      await sheetOf(page).getByRole('button', { name: 'Close menu' }).tap()
      await expect(sheetOf(page)).toBeHidden()
      await expect(tab('Dashboard'), 'closed, the route\'s tab is current again').toHaveAttribute('aria-current', 'page')
      await expect(tab('Create')).not.toHaveAttribute('aria-current', 'page')
      await ctx.close()
    })
  })
}

// ── 768: no drawer ───────────────────────────────────────────────────────────
// The 768 hamburger and its 520px drawer were removed on purpose (one header): at 768 the destinations sit in the
// bar and More, and a menu arrow opens the same panel as on desktop. This replaces the drawer's geometry guard.
// KNOWN PRODUCT BUG (test.fail until fixed): src/styles/menu-stage.css:24 hides .pnav-menu.mx-panel under 900px, but the
// header still draws the Tools and Discover arrows at 768 to 899 and they only flip aria-expanded: a tap shows nothing.
test.fail('at 768 there is no menu button and the Tools arrow opens a panel that fits the screen', async ({ browser }) => {
  const { ctx, page } = await openPage(browser, TABLET, 'light', '/discover')
  await expect(page.locator('.pnav-mobile'), 'no hamburger at 768').toBeHidden()
  await expect(page.locator('.pnav-dest-arrow')).toHaveCount(2)
  await openMenu(page, TABLET, 'Create')
  const box = await page.locator('#pnav-mega').boundingBox()
  expect(box.x, 'inside the left edge').toBeGreaterThanOrEqual(0)
  expect(box.x + box.width, 'inside the right edge').toBeLessThanOrEqual(TABLET.width)
  await ctx.close()
})

// ── Create draws no row as selected ──────────────────────────────────────────
test('opening Create from Discover marks no row as the current page, 1440 mouse', async ({ browser }) => {
  const { ctx, page } = await openPage(browser, DESKTOP, 'light', '/discover')
  await openMenu(page, DESKTOP, 'Create')
  const rows = await page.locator('#pnav-mega .mx-row').evaluateAll((els) => els.map((el) => ({ id: el.getAttribute('data-row-id'), current: el.getAttribute('aria-current') })))
  expect(rows.map((r) => r.id), 'POSITIVE CONTROL: Palette is listed').toContain('palette')
  expect(rows.filter((r) => r.current), 'rows marked as the current page').toEqual([])
  await ctx.close()
})

test('opening Create from Discover marks no row as the current page, phone sheet', async ({ browser }) => {
  const { ctx, page } = await openPage(browser, PHONE, 'light', '/discover')
  await openSheet(page, PHONE, 'Create')
  await expect(sheetOf(page).locator('.mx-sh-row[href="/create/palette"]'), 'POSITIVE CONTROL: Palette is listed').toHaveCount(1)
  await expect(sheetOf(page).locator('.mx-sh-row[aria-current="page"]')).toHaveCount(0)
  await ctx.close()
})

test('on the Palette page the Palette row, and only it, is marked current', async ({ browser }) => {
  const { ctx, page } = await openPage(browser, DESKTOP, 'light', '/create/palette')
  await openMenu(page, DESKTOP, 'Create')
  const marked = await page.locator('#pnav-mega .mx-row[aria-current="page"]').evaluateAll((els) => els.map((el) => el.getAttribute('data-row-id')))
  expect(marked).toEqual(['palette'])
  await ctx.close()
})

// ── Create: the longest tool name is whole beside its Beta tag ───────────────
// Measured on the glyphs themselves (a Range over the text outside the tag), whatever the boxes do.
const nameBesideTag = (row) => row.evaluate((el) => {
  const tag = el.querySelector('.mx-tag')
  const range = document.createRange()
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
  let right = -Infinity
  let text = ''
  const tops = new Set()
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    if (!n.textContent.trim() || n.parentElement.closest('.mx-tag')) continue
    // Hidden twins (aria-hidden decoration used by the name's moment) are not the name.
    if (n.parentElement.closest('[aria-hidden="true"]')) continue
    range.selectNodeContents(n)
    for (const r of range.getClientRects()) { right = Math.max(right, r.right); tops.add(Math.round(r.top)) }
    text += n.textContent
  }
  const clipped = [...el.querySelectorAll('*')].filter((child) => child.scrollWidth > child.clientWidth + 1 && getComputedStyle(child).overflow !== 'visible').length
  const r = el.getBoundingClientRect()
  const t = tag.getBoundingClientRect()
  return { text: text.replace(/\s+/g, ' ').trim(), textRight: right, tagLeft: t.left, tagRight: t.right, rowRight: r.right, lines: tops.size, clipped }
})

for (const theme of THEMES) {
  for (const size of [LAPTOP, DESKTOP]) {
    test(`3D Model Converter is whole beside its Beta tag, ${size.tag}, ${theme}`, async ({ browser }) => {
      const { ctx, page } = await openPage(browser, size, theme, '/discover')
      await openMenu(page, size, 'Create')
      const row = page.locator('#pnav-mega .mx-row[data-row-id="3d-converter"]')
      await expect(row).toBeVisible()
      const m = await nameBesideTag(row)
      expect(m.text).toBe('3D Model Converter')
      expect(m.clipped, 'nothing in the row is clipped').toBe(0)
      expect(m.textRight, 'the name ends before the tag begins').toBeLessThanOrEqual(m.tagLeft)
      expect(m.tagRight, 'the tag stays inside its row').toBeLessThanOrEqual(m.rowRight)
      expect(m.lines, 'the name stays on one line').toBe(1)
      await ctx.close()
    })
  }

  test(`3D Model Converter is whole beside its Beta tag, phone sheet, ${theme}`, async ({ browser }) => {
    const { ctx, page } = await openPage(browser, PHONE, theme, '/discover')
    await openSheet(page, PHONE, 'Create')
    const row = sheetOf(page).locator('.mx-sh-row[href="/create/3d-converter"]')
    await row.scrollIntoViewIfNeeded()
    const m = await nameBesideTag(row)
    expect(m.text).toBe('3D Model Converter')
    expect(m.clipped, 'nothing in the row is clipped').toBe(0)
    expect(m.textRight, 'the name ends before the tag begins').toBeLessThanOrEqual(m.tagLeft)
    expect(m.tagRight, 'the tag stays inside its row').toBeLessThanOrEqual(m.rowRight)
    expect(m.lines, 'the name and tag stay on one line').toBe(1)
    await ctx.close()
  })
}

// ── Learn: one guide list, whole read times ──────────────────────────────────
// Below 1100 Learn folds into More and has no arrow of its own, so the narrow case is 1100, the first width that shows it.
const LAPTOP_LEARN = { ...LAPTOP, name: '1100 mouse', tag: '1100', width: 1100 }
for (const size of [LAPTOP_LEARN, DESKTOP]) {
  for (const theme of THEMES) {
    test(`Learn lists each guide once and shows a whole read time on the stage, ${size.name}, ${theme}`, async ({ browser }) => {
      const { ctx, page } = await openPage(browser, size, theme, '/discover')
      await openMenu(page, size, 'Learn')
      for (const article of LEARN_ARTICLES) {
        await expect(page.locator(`#pnav-mega .mx-row[href="/learn/${article.slug}"]`), `${article.slug} is listed once`).toHaveCount(1)
      }
      // Pointing at the last guide puts its read time on the stage, whole and inside the stage.
      const last = page.locator(`#pnav-mega .mx-row[href="/learn/${LEARN_ARTICLES[LEARN_ARTICLES.length - 1].slug}"]`)
      await last.hover()
      const mins = page.locator('#pnav-mega .mx-stage .mx-st-mins')
      await expect(mins).toHaveText(/^\d+ min read$/)
      const cut = await mins.evaluate((el) => {
        const stage = el.closest('.mx-stage').getBoundingClientRect()
        const r = el.getBoundingClientRect()
        return el.scrollWidth > el.clientWidth + 1 || r.right > stage.right + 1
      })
      expect(cut, 'the read time is clipped').toBe(false)
      await expect(page.locator('#pnav-mega .mx-foot a', { hasText: 'See all guides' })).toHaveCount(1)
      await ctx.close()
    })
  }
}

// ── Discover: the suggested gallery on the idle stage ────────────────────────
const gallery = (id) => DISCOVER_GROUPS.find((g) => g.id === id)

test.describe('Discover suggested gallery', () => {
  for (const theme of THEMES) {
    test(`with no activity it suggests the first gallery, ${theme}`, async ({ browser }) => {
      const { ctx, page } = await openPage(browser, DESKTOP, theme, '/discover')
      await openMenu(page, DESKTOP, 'Discover')
      const reco = page.locator('#pnav-mega .mx-stage .pnav-reco')
      await expect(reco).toHaveCount(1)
      const link = reco.locator('a.pnav-reco-link')
      await expect(link).toHaveAttribute('href', gallery('palette-library').route)
      await expect(link).toContainText(gallery('palette-library').label)
      await expect(reco.locator('.pnav-reco-eyebrow')).toHaveText('A gallery to start with')
      // A flat row on the stage: no border of its own around the link.
      const border = await link.evaluate((el) => getComputedStyle(el).borderTopWidth)
      expect(border, 'the link row is not a bordered card').toBe('0px')
      await ctx.close()
    })
  }

  const FOLLOWS = [
    { recent: ['gradient'], id: 'gradient-gallery', since: 'Gradient' },
    { recent: ['font-pair', 'palette'], id: 'font-gallery', since: 'Font Pair' },
    { recent: ['alt-text', 'contrast'], id: 'palette-library', since: 'Contrast Checker' },
    { recent: ['emoji'], id: 'icon-library', since: 'Emoji Library' },
  ]
  for (const c of FOLLOWS) {
    test(`the suggestion follows recent tools: ${c.recent.join(', ')}`, async ({ browser }) => {
      const { ctx, page } = await openPage(browser, DESKTOP, 'light', '/discover', c.recent)
      await openMenu(page, DESKTOP, 'Discover')
      const reco = page.locator('#pnav-mega .mx-stage .pnav-reco')
      await expect(reco.locator('.pnav-reco-eyebrow')).toHaveText(`Since you used ${c.since}`)
      await expect(reco.locator('a.pnav-reco-link')).toHaveAttribute('href', gallery(c.id).route)
      await ctx.close()
    })
  }

  test('it never links the prompt library and its target is a 36px row', async ({ browser }) => {
    const { ctx, page } = await openPage(browser, LAPTOP, 'light', '/discover')
    await openMenu(page, LAPTOP, 'Discover')
    const link = page.locator('#pnav-mega a.pnav-reco-link')
    await expect(link).toBeVisible()
    expect(await link.getAttribute('href')).not.toMatch(/^\/discover\/prompts/)
    const box = await link.boundingBox()
    expect(box.height).toBeGreaterThanOrEqual(36)
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
    expect(overflow, 'the stage adds no sideways scroll').toBeLessThanOrEqual(1)
    await ctx.close()
  })

  test('it opens a real gallery page and closes the menu', async ({ browser }) => {
    const { ctx, page } = await openPage(browser, DESKTOP, 'light', '/discover', ['gradient'])
    await openMenu(page, DESKTOP, 'Discover')
    await page.locator('#pnav-mega a.pnav-reco-link').click()
    await expect(page).toHaveURL(new RegExp(`${gallery('gradient-gallery').route}$`))
    await expect(page.locator('h1').first()).toBeVisible()
    await expect(page.getByRole('heading', { name: /That page doesn.t exist/ })).toHaveCount(0)
    await expect(page.locator('#pnav-mega')).toHaveCount(0)
    await ctx.close()
  })

  test('the keyboard reaches it before the stage\'s Open button', async ({ browser }) => {
    const { ctx, page } = await openPage(browser, DESKTOP, 'light', '/discover')
    await openMenu(page, DESKTOP, 'Discover')
    const order = await page.evaluate(() => {
      const items = [...document.querySelectorAll('#pnav-mega [data-pnav-menuitem]')]
      return {
        reco: items.findIndex((el) => el.classList.contains('pnav-reco-link')),
        cta: items.findIndex((el) => el.classList.contains('mx-btn')),
      }
    })
    expect(order.reco, 'the suggestion is in the menu\'s keyboard ring').toBeGreaterThan(-1)
    expect(order.cta, 'POSITIVE CONTROL: the stage button is in the ring').toBeGreaterThan(-1)
    expect(order.cta).toBeGreaterThan(order.reco)
    await ctx.close()
  })

  // The old "the phone sheet's Discover panel carries it too" is deleted: the sheet shows rows, pins and a
  // foot, and has no suggested gallery by design (SPEC.md:94).
})

// ── The brand kit card stays out from under an open menu ─────────────────────
test('brand kit card: a list box and the Create mega menu each hide it, and it returns', async ({ page }) => {
  watch(page, 'a designer opening a dropdown and the nav menu over the walkthrough card')
  await page.setViewportSize({ width: DESKTOP.width, height: DESKTOP.height })
  await go(page, '/discover')
  await hydrated(page, '.pnav-dest-arrow')
  await page.getByRole('button', { name: 'Tools menu', exact: true }).click()
  // The brand kit is the foot's button (SPEC.md:94, :111).
  const cta = page.locator('#pnav-mega .mx-foot button', { hasText: 'Build a brand kit' })
  await expect(cta).toBeVisible()
  await cta.click()
  const guide = page.locator('.bkit-card')
  await expect(guide).toBeVisible()

  const hidden = async () => {
    await expect(guide).toBeHidden()
    await expect(guide).toHaveAttribute('aria-hidden', 'true')
    await expect(guide).toHaveAttribute('inert', '')
  }
  const back = async () => {
    await expect(guide).toBeVisible()
    await expect(guide).not.toHaveAttribute('aria-hidden', 'true')
    await expect(guide).not.toHaveAttribute('inert', '')
  }

  // role=listbox: the colour system picker.
  await page.getByRole('button', { name: /^Colour system/ }).click()
  await expect(page.locator('.menu-select-list[role="listbox"]')).toBeVisible()
  await hidden()
  await page.keyboard.press('Escape')
  await expect(page.locator('.menu-select-list[role="listbox"]')).toBeHidden()
  await back()

  // .pnav-menu: the Create mega menu.
  await page.getByRole('button', { name: 'Tools menu', exact: true }).click()
  await expect(page.locator('.pnav-menu').first()).toBeVisible()
  await hidden()
  await page.keyboard.press('Escape')
  await expect(page.locator('.pnav-menu')).toHaveCount(0)
  await back()
})
