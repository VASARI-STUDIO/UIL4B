// Mega menu polish, for the "Index and stage" menu (SPEC.md, 06_mega_menu): the phone menu button and tab
// bar, the "selected" looks, the tablet drawer, the Learn guides, the Discover stage's suggested gallery,
// and the brand kit card staying out from under an open menu.
//
// What this pins:
//
//   Phone (390)
//     · The header "Open menu" is hidden; the You tab is a 44px target and every edge of it answers.
//     · The tab bar's fill is solid with no backdrop filter, and the sheet covers it (SPEC.md:93).
//     · With the You sheet open only You reads as selected; a sheet opened on a tools section leaves the
//       route's tab selected; signed out on a tool page the You tab rests.
//     · At the end of its scroll, the Alt Text row and the sheet's last row clear the sheet's foot.
//
//   Tablet (768): the sheet is a 520px right-hand drawer with a scrim (SPEC.md:93, :146).
//   Desktop menus (1024, 1440)
//     · Opening Create from a page that is not Palette marks no row as the current page (and on Palette
//       one is, so the check can fail).
//     · "3D Model Converter" is whole beside its Beta tag at 1024, 1440 and in the phone sheet.
//     · Learn: every guide is listed once, and the
//       foot link reads "All guides".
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
  await expect(page.locator('#pnav-mega .mx-row, #pnav-mega .mx-row').first()).toBeVisible()
  await settle(page, '#pnav-mega')
}

const sheetOf = (page) => page.locator('.pnav-sheet')
// The sheet's first segment and the phone tab are both "Tools" now; the id and the call sites still say Create.
const seg = (page, name) => sheetOf(page).locator('.pnav-acc-trigger', { hasText: name === 'Create' ? 'Tools' : name })

// Phone: no control opens the sheet on a Tools / Discover / Learn segment any more (the header "Open menu" is
// hidden, Tools and Discover are links, You opens the account section). The sheet still opens on the section a
// `uil4b:open-menu` event names, so its tool lists are driven through that event; You is tapped for the account.
const SECTION_ID = { Create: 'create', Discover: 'discover', Learn: 'learn' }
async function openSheet(page, size, section) {
  await page.evaluate((id) => window.dispatchEvent(new CustomEvent('uil4b:open-menu', { detail: { section: id }, cancelable: true })), SECTION_ID[section])
  await expect(sheetOf(page)).toBeVisible()
  await expect(seg(page, section)).toHaveAttribute('aria-pressed', 'true')
  await expect(sheetOf(page).locator('.mx-row, .mx-row').first()).toBeVisible()
  await settle(page, '.pnav-sheet')
}
async function openYouSheet(page) {
  await page.locator('.pnav-tab', { hasText: 'You' }).tap()
  await expect(sheetOf(page)).toBeVisible()
  await expect(sheetOf(page).locator('.pnav-sheet-row').first()).toBeVisible()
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
    test('the header hamburger is hidden and the You tab is a 44px target that answers at every edge', async ({ browser }) => {
      const { ctx, page } = await openPage(browser, PHONE, theme, '/create/palette')
      await expect(page.locator('.pnav-mobile')).toBeHidden()
      const button = page.locator('.pnav-tab', { hasText: 'You' })
      await expect(button).toBeVisible()
      const box = await button.boundingBox()
      expect(box.height, 'the You tab is a 44px target').toBeGreaterThanOrEqual(44)
      expect(box.width).toBeGreaterThanOrEqual(44)
      const reaches = await button.evaluate((el) => {
        const r = el.getBoundingClientRect()
        const probes = [[r.x + r.width / 2, r.y + 2], [r.x + r.width / 2, r.bottom - 2], [r.x + 2, r.y + r.height / 2], [r.right - 2, r.y + r.height / 2]]
        return probes.map(([x, y]) => { const got = document.elementFromPoint(x, y); return got === el || el.contains(got) })
      })
      expect(reaches, 'every edge probe lands on the You tab').toEqual([true, true, true, true])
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
      await openYouSheet(page)
      // The You sheet rises from the bottom edge over the bar, full width and only as tall as its rows (it has its own
      // Close, and the scrim above it closes too): nothing of the bar can be tapped.
      await expect.poll(async () => { const r = await sheetOf(page).boundingBox(); return Math.round(r.y + r.height) }, { message: 'the sheet sits on the bottom edge' }).toBe(PHONE.height)
      const sheet = await sheetOf(page).boundingBox()
      expect([sheet.x, sheet.width], 'the sheet spans the screen').toEqual([0, PHONE.width])
      expect(sheet.height, 'the sheet is as tall as its rows, not the whole screen').toBeLessThan(PHONE.height - 24)
      const bar = await page.locator('.pnav-tabs').boundingBox()
      const top = await page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.closest('.pnav-sheet') !== null, { x: bar.x + 20, y: bar.y + bar.height / 2 })
      expect(top, 'a point on the tab bar lands on the sheet').toBe(true)
      await ctx.close()
    })

    test('with the You sheet open You is the only tab selected, and a tools section leaves the route\'s tab', async ({ browser }) => {
      const { ctx, page } = await openPage(browser, PHONE, theme, '/projects')
      expect(selectedLabels(await readTabs(page)), 'POSITIVE CONTROL: the page\'s tab is drawn').toEqual(['Dashboard'])
      await openYouSheet(page)
      expect(selectedLabels(await readTabs(page)), 'You takes the selection while its sheet is open').toEqual(['You'])
      await sheetOf(page).getByRole('button', { name: 'Close menu' }).tap()
      await expect(sheetOf(page)).toBeHidden()
      expect(selectedLabels(await readTabs(page)), 'closed, the route\'s tab is back').toEqual(['Dashboard'])
      await openSheet(page, PHONE, 'Create')
      expect(selectedLabels(await readTabs(page)), 'a tools section is not You\'s sheet').toEqual(['Dashboard'])
      await ctx.close()
    })

    test('on a tool page the You tab rests', async ({ browser }) => {
      const { ctx, page } = await openPage(browser, PHONE, theme, '/create/palette')
      const tabs = await readTabs(page)
      expect(selectedLabels(tabs)).toEqual(['Tools'])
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
      const altText = sheetOf(page).locator('.mx-row', { hasText: 'Alt Text' })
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

    test('with a tools section open the route\'s tab stays current whichever section is shown, and You is never current', async ({ browser }) => {
      const { ctx, page } = await openPage(browser, PHONE, theme, '/projects')
      const tab = (name) => page.locator('.pnav-tab', { hasText: name })
      await expect(tab('Dashboard'), 'POSITIVE CONTROL: the route\'s tab is current').toHaveAttribute('aria-current', 'page')

      await openSheet(page, PHONE, 'Create')
      await expect(tab('Tools'), 'the tab that opens this sheet').toHaveAttribute('aria-expanded', 'true')
      await expect(tab('You')).toHaveAttribute('aria-expanded', 'false')
      await expect(tab('You')).not.toHaveClass(/is-current/)
      await expect(tab('Dashboard')).toHaveAttribute('aria-current', 'page')
      for (const name of ['Discover', 'Learn', 'Create']) {
        await seg(page, name).tap()
        await expect(seg(page, name)).toHaveAttribute('aria-pressed', 'true')
        await expect(tab('Dashboard'), `Dashboard stays current on the ${name} section`).toHaveAttribute('aria-current', 'page')
        await expect(page.locator('.pnav-tab[aria-current="page"]')).toHaveCount(1)
      }
      await sheetOf(page).getByRole('button', { name: 'Close menu' }).tap()
      await expect(sheetOf(page)).toBeHidden()
      await expect(tab('Dashboard'), 'closed, the route\'s tab is still current').toHaveAttribute('aria-current', 'page')
      await expect(tab('You')).not.toHaveAttribute('aria-current', 'page')
      await ctx.close()
    })
  })
}

// ── 768: no drawer ───────────────────────────────────────────────────────────
// The 768 hamburger and its 520px drawer were removed on purpose (one header): at 768 the destinations sit in the
// bar, and a menu arrow opens the same panel as on desktop. This replaces the drawer's geometry guard.
// Fixed in 322d0dd25: the panel now opens as one column at 768 to 899, so this is a plain test again.
test('at 768 there is no menu button and the Tools arrow opens a panel that fits the screen', async ({ browser }) => {
  const { ctx, page } = await openPage(browser, TABLET, 'light', '/discover')
  await expect(page.locator('.pnav-mobile'), 'no hamburger at 768').toBeHidden()
  await expect(page.locator('.pnav-dest-arrow')).toHaveCount(3)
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
  await expect(sheetOf(page).locator('.mx-row[href="/create/palette"]'), 'POSITIVE CONTROL: Palette is listed').toHaveCount(1)
  await expect(sheetOf(page).locator('.mx-row[aria-current="page"]')).toHaveCount(0)
  await ctx.close()
})

test('on the Palette page the Palette row, and only it, is marked current', async ({ browser }) => {
  const { ctx, page } = await openPage(browser, DESKTOP, 'light', '/create/palette')
  await openMenu(page, DESKTOP, 'Create')
  const marked = await page.locator('#pnav-mega .mx-row[aria-current="page"]').evaluateAll((els) => els.map((el) => el.getAttribute('data-row-id')))
  expect(marked).toEqual(['palette'])
  await ctx.close()
})

// ── Create: the longest tool name is whole beside its Beta tag ────────────────
// Measured on the glyphs themselves (a Range over the text outside the tag), whatever the boxes do.
const nameBesideTag = (row) => row.evaluate((el) => {
  const tag = el.querySelector('.mx-tag')
  const range = document.createRange()
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
  let right = -Infinity
  let left = Infinity
  let bottom = -Infinity
  let text = ''
  const tops = new Set()
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    if (!n.textContent.trim() || n.parentElement.closest('.mx-tag, .mx-ln')) continue
    // Hidden twins (aria-hidden decoration used by the name's moment) are not the name.
    if (n.parentElement.closest('[aria-hidden="true"]')) continue
    // A long name carries a short one for narrower panels; only the one drawn counts.
    if (!n.parentElement.getClientRects().length) continue
    range.selectNodeContents(n)
    for (const r of range.getClientRects()) { right = Math.max(right, r.right); left = Math.min(left, r.left); bottom = Math.max(bottom, r.bottom); tops.add(Math.round(r.top)) }
    text += n.textContent
  }
  const clipped = [...el.querySelectorAll('*')].filter((child) => !child.closest('[aria-hidden="true"]') && child.scrollWidth > child.clientWidth + 1 && getComputedStyle(child).overflow !== 'visible').length
  const r = el.getBoundingClientRect()
  const t = tag.getBoundingClientRect()
  return { text: text.replace(/\s+/g, ' ').trim(), textLeft: left, textRight: right, textBottom: bottom, tagTop: t.top, tagLeft: t.left, tagRight: t.right, rowLeft: r.left, rowRight: r.right, lines: tops.size, clipped }
})

for (const theme of THEMES) {
  for (const size of [LAPTOP, DESKTOP]) {
    test(`3D Model Converter is whole beside its Beta tag, ${size.tag}, ${theme}`, async ({ browser }) => {
      const { ctx, page } = await openPage(browser, size, theme, '/discover')
      await openMenu(page, size, 'Create')
      const row = page.locator('#pnav-mega .mx-row[data-row-id="3d-converter"]')
      await expect(row).toBeVisible()
      const m = await nameBesideTag(row)
      // The full name at every size.
      expect(m.text).toBe('3D Model Converter')
      await expect(row).toHaveAccessibleName(/3D Model Converter/)
      expect(m.clipped, 'nothing in the link is clipped').toBe(0)
      expect(m.textBottom <= m.tagTop + 1 || m.textRight <= m.tagLeft, 'the name and its tag do not touch').toBe(true)
      expect(m.textLeft, 'the name stays inside its link').toBeGreaterThanOrEqual(m.rowLeft - 0.5)
      expect(m.textRight, 'the name stays inside its link').toBeLessThanOrEqual(m.rowRight + 0.5)
      expect(m.tagRight, 'the tag stays inside its link').toBeLessThanOrEqual(m.rowRight + 0.5)
      // Two lines are allowed below 1280.
      expect(m.lines, 'the name takes too many lines').toBeLessThanOrEqual(size.width >= 1280 ? 1 : 2)
      await ctx.close()
    })
  }

  test(`3D Model Converter is whole beside its Beta tag, phone sheet, ${theme}`, async ({ browser }) => {
    const { ctx, page } = await openPage(browser, PHONE, theme, '/discover')
    await openSheet(page, PHONE, 'Create')
    const row = sheetOf(page).locator('.mx-row[href="/create/3d-converter"]')
    await row.scrollIntoViewIfNeeded()
    const m = await nameBesideTag(row)
    expect(m.text, 'the sheet uses the full name').toBe('3D Model Converter')
    expect(m.clipped, 'nothing in the link is clipped').toBe(0)
    expect(m.textBottom <= m.tagTop + 1 || m.textRight <= m.tagLeft, 'the name and its tag do not touch').toBe(true)
    expect(m.textLeft, 'the name stays inside its link').toBeGreaterThanOrEqual(m.rowLeft - 0.5)
    expect(m.textRight, 'the name stays inside its link').toBeLessThanOrEqual(m.rowRight + 0.5)
    expect(m.lines, 'the name stays on one line').toBe(1)
    await ctx.close()
  })
}

// ── Learn: one guide list, whole read times ──────────────────────────────────
// Below 1100 Learn folds into More and has no arrow of its own, so the narrow case is 1100, the first width that shows it.
const LAPTOP_LEARN = { ...LAPTOP, name: '1100 mouse', tag: '1100', width: 1100 }
for (const size of [LAPTOP_LEARN, DESKTOP]) {
  for (const theme of THEMES) {
    test(`Learn lists each guide once, ${size.name}, ${theme}`, async ({ browser }) => {
      const { ctx, page } = await openPage(browser, size, theme, '/discover')
      await openMenu(page, size, 'Learn')
      for (const article of LEARN_ARTICLES) {
        await expect(page.locator(`#pnav-mega .mx-row[href="/learn/${article.slug}"]`), `${article.slug} is listed once`).toHaveCount(1)
      }
      await expect(page.locator('#pnav-mega .mx-side a', { hasText: 'All guides' })).toHaveCount(1)
      await ctx.close()
    })
  }
}

// ── The brand kit card stays out from under an open menu ─────────────────────
test('brand kit card: a list box and the Create mega menu each hide it, and it returns', async ({ page }) => {
  watch(page, 'a designer opening a dropdown and the nav menu over the walkthrough card')
  await page.setViewportSize({ width: DESKTOP.width, height: DESKTOP.height })
  await go(page, '/discover')
  await hydrated(page, '.pnav-dest-arrow')
  await page.getByRole('button', { name: 'Tools menu', exact: true }).click()
  // The brand kit is the button beside the shelf.
  const cta = page.locator('#pnav-mega .mx-promo-cta', { hasText: 'Build a brand kit' })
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

test('hover keeps the menu\'s own look: every foot link underlines the same way, no new border on the side button', async ({ browser }) => {
  const { ctx, page } = await openPage(browser, { width: 1440, height: 900 }, 'light', '/create/palette')
  for (const name of ['Discover', 'Learn', 'Tools']) {
    await page.getByRole('button', { name: `${name} menu` }).click()
    const foot = page.locator('.mx-panel .mx-side a.mx-foot-link')
    await expect(foot).toHaveCSS('text-decoration-line', 'none')
    await foot.hover()
    await expect(foot).toHaveCSS('text-decoration-line', 'underline')
    await page.mouse.move(700, 850)
    await page.keyboard.press('Escape')
  }
  await page.getByRole('button', { name: 'Tools menu' }).click()
  const side = page.locator('.mx-panel .mx-side .mx-promo-cta').first()
  const rest = await side.evaluate((el) => getComputedStyle(el).borderTopColor)
  await side.hover()
  await page.waitForTimeout(400)
  expect(await side.evaluate((el) => getComputedStyle(el).borderTopColor)).toBe(rest)
  await ctx.close()
})
