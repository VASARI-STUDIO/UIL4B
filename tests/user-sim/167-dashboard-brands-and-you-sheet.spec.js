// The dashboard stage band and Brands section, the Tools menu promo, and the phone bar with its You sheet.
//
// What this pins:
//   · /projects at 1440: the stage band is 248px or taller and does not change height when the pointed-at tool
//     changes; no tool picture or scene is drawn; nothing taller than 80px is an empty box.
//   · Each brand row has its name as a link and exactly one pill, which names the next step or says Export.
//   · The Tools menu promo is UI L4B's own palette as four 44px bands, every text at 12px or more, in neither
//     of the old teal/charcoal colours, with an outline call to action.
//   · At 390 the bar reads Tools, Discover, Dashboard, You on every route. You opens the sheet, signed in or out,
//     with a "Learn and help" group (Learn, Plans, Help centre, Send feedback); Sign out is the last row; You is
//     current only while its sheet is open, and no tab is current on /learn or /plans.
//
// MUTATION (make the change, the named test goes red, put it back):
//   ToolsLauncher.jsx: render <ToolPreview> inside .dc-stage          -> "the stage band ..."
//   BrandsBlock.jsx Row: add a second .dc-btn2                        -> "each brand row has one pill"
//   KitSwatches.jsx: drop a colour from KIT_COLOURS                   -> "the Tools menu promo ..."
//   PillNav.jsx: move the sign-out group above "Learn and help"        -> "Sign out is the last row"
//   PhoneTabBar.jsx: label the fourth tab Menu                         -> "the bar reads ..."
import { test, expect } from './base.js'
import { go, watch, signIn, expectRendered } from './helpers.js'
import { complete, half, blank, ago, MINUTE } from './fixtures/dashboard-projects.js'

const STEP_LABELS = /^(Set the palette|Set the type scale|Pick a font pair|Set status colours|Export)$/
const THEMES = ['light', 'dark']

async function openDashboard(page, size, theme) {
  await page.addInitScript((t) => { try { localStorage.setItem('vs-t', t) } catch { /* blocked store */ } }, theme)
  await page.setViewportSize(size)
  await signIn(page, { plan: 'free', projects: [complete('p-done', 'Violet Lime', ago(10 * MINUTE)), half()] })
  await go(page, '/projects')
  await expectRendered(page, '/projects')
}

test.describe('/projects: the stage band and the Brands section', () => {
  test('the stage band is 248px or taller, does not change with the tool, and draws no picture', async ({ page }) => {
    watch(page, 'a designer pointing at three tools in turn')
    await openDashboard(page, { width: 1440, height: 900 }, 'light')
    const stage = page.locator('.dc-stage')
    const heights = []
    const ids = await page.locator('.dc-launch li.dc-it[data-id]').evaluateAll((els) => els.map((el) => el.dataset.id).slice(0, 3))
    expect(ids.length, 'precondition: three tools to point at').toBe(3)
    for (const id of ids) {
      await page.locator(`.dc-launch li.dc-it[data-id="${id}"]`).first().hover()
      const name = (await page.locator(`.dc-launch li.dc-it[data-id="${id}"] a.nm`).first().textContent()).trim()
      await expect(stage.getByRole('heading', { level: 2 })).toHaveText(name)
      heights.push(Math.round((await stage.boundingBox()).height))
    }
    for (const h of heights) expect(h, `band heights ${heights}`).toBeGreaterThanOrEqual(248)
    expect(new Set(heights).size, `the band changed height with the tool: ${ids.map((id, i) => id + "=" + heights[i])}`).toBe(1)
    await expect(page.locator('.dc-stagepv, .dc-scene, .dc-sample'), 'no tool picture, scene or sample line').toHaveCount(0)
  })

  test('no box taller than 80px on the page is empty', async ({ page }) => {
    watch(page, 'a designer looking for holes in the first screen')
    await openDashboard(page, { width: 1440, height: 900 }, 'light')
    // Skeleton placeholders are empty boxes by design; look for holes only once the page has swapped them for content.
    await expect(page.locator('#main .db-sk')).toHaveCount(0)
    const holes = await page.evaluate(() => [...document.querySelectorAll('#main *')].filter((el) => {
      const r = el.getBoundingClientRect()
      if (r.height <= 80 || !el.getClientRects().length) return false
      if (el.children.length || el.textContent.trim()) return false
      if (/^(IMG|SVG|CANVAS|VIDEO|INPUT|TEXTAREA|SELECT)$/i.test(el.tagName)) return false
      // A spacer that keeps the page clear of the phone bar, and a crop frame drawn over a plate, are not boxes.
      if (el.matches('.db-end') || getComputedStyle(el).position === 'absolute') return false
      return true
    }).map((el) => el.className || el.tagName))
    expect(holes, 'empty boxes over 80px').toEqual([])
  })

  test('each brand row has its name as a link and one pill that names a step or says Export', async ({ page }) => {
    watch(page, 'a designer scanning their brands')
    await openDashboard(page, { width: 1440, height: 900 }, 'light')
    const rows = page.getByTestId('brand-rows').locator('li')
    await expect(rows).toHaveCount(2)
    for (let i = 0; i < 2; i += 1) {
      const row = rows.nth(i)
      await expect(row.locator('a.bn'), 'the name is a link to the brand').toHaveAttribute('href', /^\/projects\/./)
      await expect(row.locator('.dc-btn2'), 'one pill per row').toHaveCount(1)
      await expect(row.locator('.dc-btn2')).toHaveText(STEP_LABELS)
    }
    // The finished brand says Export; the half-finished one names its step and the brand in its accessible name.
    await expect(rows.first().locator('.dc-btn2')).toHaveText('Export')
    await expect(rows.nth(1).getByRole('link', { name: 'Set the type scale for Harbour Rebrand' })).toHaveAttribute('href', '/create/type-scale')
  })
})

test.describe('the Tools menu promo', () => {
  for (const theme of THEMES) {
    test(`shows UI L4B's palette as four 44px bands with text of 12px or more, in ${theme}`, async ({ page }) => {
      watch(page, 'a visitor opening the Tools menu')
      await page.addInitScript((t) => { try { localStorage.setItem('vs-t', t) } catch { /* blocked store */ } }, theme)
      await page.setViewportSize({ width: 1440, height: 900 })
      await go(page, '/home')
      const trigger = page.getByRole('button', { name: 'Tools menu', exact: true })
      await trigger.focus()
      await trigger.press('ArrowDown')
      const promo = page.locator('.mx-promo')
      await expect(promo).toBeVisible()
      const bands = promo.locator('.pnav-prev-band')
      await expect(bands).toHaveCount(4)
      await expect(bands.locator('.pnav-prev-name')).toHaveText(['L4B Blue', 'Ink', 'Ivory', 'White'])
      await expect(bands.locator('.pnav-prev-hex')).toHaveText(['#2A60E8', '#0F0F10', '#F5F5F2', '#FFFFFF'])
      for (const h of await bands.evaluateAll((els) => els.map((el) => Math.round(el.getBoundingClientRect().height)))) {
        expect(h, 'a band is under 44px').toBeGreaterThanOrEqual(44)
      }
      const small = await promo.evaluate((el) => [...el.querySelectorAll('*')]
        .filter((n) => [...n.childNodes].some((c) => c.nodeType === 3 && c.textContent.trim()))
        .map((n) => ({ t: n.textContent.trim().slice(0, 20), px: parseFloat(getComputedStyle(n).fontSize) }))
        .filter((x) => x.px < 12))
      expect(small, 'text under 12px in the promo').toEqual([])
      const html = await promo.evaluate((el) => el.outerHTML.toLowerCase())
      expect(html).not.toContain('#222831')
      expect(html).not.toContain('#00adb5')
      expect(await promo.innerText(), 'no em dash').not.toContain('\u2014')
      const cta = promo.locator('.mx-promo-cta')
      await expect(cta).toHaveClass(/ui-pill-out/)
      expect((await cta.boundingBox()).height).toBeGreaterThanOrEqual(44)
    })
  }
})

test.describe('the phone bar and the You sheet at 390', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })
  const bar = (page) => page.locator('nav.pnav-tabs')

  for (const [name, who] of [['signed out', null], ['signed in', { plan: 'free', projects: 1 }]]) {
    test(`the bar reads Tools, Discover, Dashboard, You on every route, ${name}`, async ({ page }) => {
      watch(page, `a phone visitor, ${name}`)
      if (who) await signIn(page, who)
      for (const route of ['/home', '/tools', '/discover', '/learn', '/plans']) {
        await go(page, route)
        await expect(bar(page).locator('.pnav-tab'), route).toHaveText(['Tools', 'Discover', 'Dashboard', 'You'])
      }
    })

    test(`You opens the sheet with a Learn and help group, ${name}`, async ({ page }) => {
      watch(page, `a phone visitor opening You, ${name}`)
      if (who) await signIn(page, who)
      await go(page, '/discover')
      const you = bar(page).getByRole('button', { name: 'You', exact: true })
      await expect(you).not.toHaveClass(/is-current/)
      await you.tap()
      const sheet = page.locator('.pnav-sheet')
      await expect(sheet).toBeVisible()
      await expect(you, 'You is lit while its sheet is open').toHaveClass(/is-current/)
      const group = sheet.getByRole('group', { name: 'Learn and help' })
      await expect(group.locator('a')).toHaveText(['Learn', ...(who ? [] : ['Plans']), 'Help centre', 'Send feedback'])
      // Signed in on Free, "See what Pro adds" is the row that opens the plans page.
      await expect(sheet.locator('a[href="/plans"]')).toHaveText([who ? 'See what Pro adds' : 'Plans'])
      await expect(group.getByRole('link', { name: 'Help centre' })).toHaveAttribute('href', '/learn/help')
      for (const h of await group.locator('a').evaluateAll((els) => els.map((el) => Math.round(el.getBoundingClientRect().height)))) {
        expect(h, 'a sheet row is under 44px').toBeGreaterThanOrEqual(44)
      }
      expect(await sheet.innerText(), 'no em dash in the sheet').not.toContain('\u2014')
      if (who) {
        // Sign out is the last row of the sheet in reading order and on the page. The account row arrives once the
        // signed-in state resolves, so wait for it before reading which row is last.
        await expect(sheet.getByRole('button', { name: 'Sign out' })).toBeVisible()
        const last = await sheet.evaluate((el) => {
          const items = [...el.querySelectorAll('button:not([disabled]),a[href]')].filter((n) => n.getClientRects().length)
          const tail = items[items.length - 1]
          const lowest = Math.max(...items.map((n) => n.getBoundingClientRect().bottom))
          return { name: tail.textContent.trim(), lowest: Math.round(lowest), tailBottom: Math.round(tail.getBoundingClientRect().bottom) }
        })
        expect(last.name).toBe('Sign out')
        expect(last.tailBottom, 'Sign out is also the lowest control painted').toBe(last.lowest)
      } else {
        await expect(sheet.getByRole('button', { name: 'Log in' })).toBeVisible()
      }
      await sheet.locator('.mx-close').tap()
      await expect(sheet).toHaveCount(0)
      await expect(you).not.toHaveClass(/is-current/)
    })
  }

  test('no tab is lit on /learn or /plans', async ({ page }) => {
    watch(page, 'a phone visitor reading Learn and Plans')
    for (const route of ['/learn', '/plans']) {
      await go(page, route)
      await expect(bar(page).locator('.pnav-tab.is-current'), route).toHaveCount(0)
    }
  })
})

// Fix round 2: nothing in the stage clips, chip names stay whole, the header follows the theme, an empty swatch shows.
async function openWithThreeBrands(page, size, theme) {
  await page.addInitScript((t) => { try { localStorage.setItem('vs-t', t) } catch { /* blocked store */ } }, theme)
  await page.setViewportSize(size)
  await signIn(page, { plan: 'free', projects: [complete('p-1', 'Seeded Project 1', ago(10 * MINUTE)), half('p-2', 'Seeded Project 2'), blank('p-3', 'Seeded Project 3')] })
  await go(page, '/projects')
  await expectRendered(page, '/projects')
}

test.describe('/projects: fix round 2', () => {
  // MUTATION: put `height: 248px` and `overflow: hidden` back on .dc-stage at 1024 -> the first test goes red.
  for (const width of [1024, 1280, 1440]) {
    test(`nothing in the stage extends past its box at ${width}, for every tool`, async ({ page }) => {
      watch(page, `a designer pointing at each tool at ${width}`)
      await openWithThreeBrands(page, { width, height: 900 }, 'light')
      // The launcher shows one family at a time: step through every family button to reach all the tools.
      const famButtons = page.locator('.dc-fams button')
      const famCount = await famButtons.count()
      expect(famCount, 'precondition: the family buttons are there').toBeGreaterThan(1)
      const seen = new Map()
      for (let i = 0; i < famCount; i++) {
        await famButtons.nth(i).click()
        const here = await page.locator('.dc-launch li.dc-it[data-id]').evaluateAll((els) => els.map((el) => el.dataset.id))
        for (const id of here) if (!seen.has(id)) seen.set(id, i)
      }
      const ids = [...seen.keys()]
      expect(ids.length, 'precondition: every tool is listed').toBeGreaterThanOrEqual(14)
      const heights = []
      for (const id of ids) {
        await famButtons.nth(seen.get(id)).click()
        await page.locator(`.dc-launch li.dc-it[data-id="${id}"]`).first().hover()
        const out = await page.evaluate(() => {
          const st = document.querySelector('.dc-stage').getBoundingClientRect()
          const stray = [...document.querySelectorAll('.dc-stage *')].filter((el) => {
            const r = el.getBoundingClientRect()
            return r.width && r.height && (r.bottom > st.bottom + 1 || r.right > st.right + 1 || r.left < st.left - 1)
          }).map((el) => el.className || el.tagName)
          const h2 = document.querySelector('.dc-stage h2')
          const lh = parseFloat(getComputedStyle(h2).lineHeight)
          const small = [...document.querySelectorAll('.dc-stage *')].filter((el) => el.childNodes.length && [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()) && parseFloat(getComputedStyle(el).fontSize) < 12).length
          return { stray, h: Math.round(st.height), oneLine: h2.getBoundingClientRect().height <= lh + 1, small }
        })
        expect(out.stray, `${id}: elements past the stage box`).toEqual([])
        expect(out.small, 'no text under 12px').toBe(0)
        heights.push(out.h)
      }
      if (width >= 1280) {
        expect(new Set(heights).size, `from 1280 the band is one height for every tool: ${heights}`).toBe(1)
        expect(heights[0]).toBeGreaterThanOrEqual(248)
      }
    })
  }

  // MUTATION: put `white-space: nowrap; overflow-x: auto` on .dc-onbrand without the .bnm ellipsis -> this goes red.
  test('the chips fit their column and no name is cut mid-letter', async ({ page }) => {
    watch(page, 'a designer reading the Shown with chips')
    await openWithThreeBrands(page, { width: 1440, height: 900 }, 'light')
    // The chips draw once the brands have loaded; measure them only then.
    await expect(page.locator('.dc-onbrand button .bnm')).toHaveCount(2)
    const out = await page.evaluate(() => {
      const group = document.querySelector('.dc-onbrand')
      const g = group.getBoundingClientRect()
      return [...group.querySelectorAll('button')].map((b) => {
        const n = b.querySelector('.bnm'), r = b.getBoundingClientRect()
        return { name: n.textContent, inside: r.left >= g.left - 5 && r.right <= g.right + 5, whole: n.scrollWidth <= n.clientWidth + 1 }
      })
    })
    expect(out.length, 'two chips and a count').toBe(2)
    for (const c of out) {
      expect(c.inside, `${c.name} sits inside the column`).toBe(true)
      expect(c.whole, `${c.name} is shown whole`).toBe(true)
    }
    await expect(page.locator('.dc-onbrand .lb')).toContainText('+1 more')
  })

  // MUTATION: restore `html:has(.db) .pnav{background:#060607}` in v3-shell.css -> the light case goes red.
  for (const theme of ['light', 'dark']) {
    test(`the header follows the ${theme} theme on /projects`, async ({ page }) => {
      watch(page, `a designer on the dashboard in ${theme}`)
      await openWithThreeBrands(page, { width: 1440, height: 900 }, theme)
      const lum = (s) => { const m = s.match(/[\d.]+/g).map(Number); return (0.2126 * m[0] + 0.7152 * m[1] + 0.0722 * m[2]) / 255 }
      const pnav = await page.locator('.pnav').first().evaluate((el) => getComputedStyle(el).backgroundColor)
      const page0 = await page.locator('.app-page').first().evaluate((el) => getComputedStyle(el).backgroundColor)
      if (theme === 'light') expect(lum(pnav), `header ${pnav} is light`).toBeGreaterThan(0.7)
      else expect(lum(pnav), `header ${pnav} is dark`).toBeLessThan(0.15)
      // The bar is one step off the page, so it reads as a bar without a line under it.
      expect(Math.abs(lum(pnav) - lum(page0)), `header ${pnav} matches the page ${page0}`).toBeLessThan(0.12)
    })
  }

  // MUTATION: drop `.dc-b .sw::after` or the `.none` fill -> this goes red.
  test('a brand with no palette draws a visible swatch, in both themes', async ({ page }) => {
    for (const theme of ['light', 'dark']) {
      await openWithThreeBrands(page, { width: 1440, height: 900 }, theme)
      const sw = page.locator('li.dc-b[data-brand="p-3"] .sw')
      const out = await sw.evaluate((el) => {
        const after = getComputedStyle(el, '::after').boxShadow
        const fills = [...el.querySelectorAll('i')].map((i) => getComputedStyle(i).backgroundColor)
        return { after, fills, ground: getComputedStyle(document.querySelector('.app-page')).backgroundColor }
      })
      expect(out.after, `${theme}: an inset hairline is drawn over the segments`).toMatch(/inset/)
      for (const f of out.fills) expect(f, `${theme}: each empty segment is filled, not transparent`).not.toMatch(/rgba\(0, 0, 0, 0\)|transparent/)
      expect(out.fills.every((f) => f !== out.ground), `${theme}: segments differ from the ground`).toBe(true)
    }
  })
})
