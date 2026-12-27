// /tools as the map: H1 and count line, a search and category chips that live in the URL, grouped
// whole-row links, a sticky preview on a wide screen with a mouse, and Back to the same view.
//
// MUTATIONS (each turns a test red):
//   - drop a tool from toolGroups.js, or list a hidden or unbuilt one -> "every live tool once".
//   - stop writing ?q= in setView (ToolsMap.jsx) -> "search writes ?q=".
//   - read ?category= without the CATEGORY_IDS check -> "an invalid category means All".
//   - put ui-pill-out on the selected chip -> "the selected chip is not ringed".
//   - drop onOpen from the row, or the focus() in the restore effect -> the Back tests.
//   - render the preview on touch (the `preview` flag) -> "no preview in touch contexts".
import { test, expect } from './base.js'
import { go, homeSectionsLoaded, watch } from './helpers.js'
import { createTools } from '../../src/data/toolTree.js'
import { shortToolName } from '../../src/components/nav/menuModel.js'
import { TOOL_COUNT, numberWord } from '../../src/components/spectrum/spectrumFacts.js'

// Hand-checked from the tool tree: live (not soon), public (not hidden).
const LIVE = createTools().filter((t) => !t.soon && !t.hidden)
const LIVE_IDS = LIVE.map((t) => t.id).sort()
const ROWS = '.tm-row[data-tool-row]'
const texts = (loc) => loc.allInnerTexts().then((a) => a.map((s) => s.trim()))

test.describe('/tools shell', () => {
  test('the H1, the count line, the header and the footer; /tools/ is the same page', async ({ page }) => {
    watch(page, 'a visitor opening the tools page')
    for (const url of ['/tools', '/tools/']) {
      await go(page, url)
      // Mutation: drop the /tools branch in App.jsx -> the 404 page's h1 fails this.
      await expect(page.locator('h1')).toHaveAccessibleName('Tools')
      await expect(page.locator('.tm-lead')).toHaveText(`${numberWord(TOOL_COUNT, { capital: true })} tools for colour, type, icons and images. Most open without an account. Alt Text asks you to sign in because it uses AI.`)
      await expect(page.locator('.pnav')).toHaveCount(1)
      await expect(page.locator('.sp-footer')).toHaveCount(1)
    }
    await expect(page).toHaveTitle('Tools: Colour, Type, Icons, Media and AI | UI L4B')
  })

  test('the count line agrees with the rows on the page', async ({ page }) => {
    await go(page, '/tools')
    const rows = await page.locator(ROWS).count()
    // TOOL_COUNT counts every tool the page lists, the Beta group included.
    expect(rows).toBe(LIVE.length)
    expect(TOOL_COUNT, 'the headline count is every tool the page lists, the Beta group included').toBe(LIVE.length)
  })

  test('the Tools link goes to /tools and is current only there', async ({ page }) => {
    watch(page, 'a visitor following the Tools link')
    await go(page, '/')
    await expect(page.locator('.pnav-dest-link', { hasText: 'Tools' })).toHaveAttribute('href', '/tools')
    await expect(page.locator('.pnav-dest-link[aria-current="page"]')).toHaveCount(0)
    await go(page, '/plans')
    const tools = page.locator('.pnav-dest-link', { hasText: 'Tools' })
    await expect(page.locator('.pnav-dest-link[aria-current="page"]')).toHaveText('Plans')
    await tools.click()
    await expect(page).toHaveURL(/\/tools$/)
    await expect(page.locator('.pnav-dest-link[aria-current="page"]')).toHaveText('Tools')
  })

  test('the footer lists All tools first', async ({ page }) => {
    await go(page, '/')
    await expect(page.locator('.sp-footer-col').first().locator('a').first()).toHaveText('All tools')
  })

  test('no demos, no closing call, no CTA buttons', async ({ page }) => {
    await go(page, '/tools')
    // The map has no demos and no closing band; the old page had all of these.
    for (const sel of ['.hm-close', '.sp-ramp--close', '.mk-card', '.mk-row', '.sp-hero']) {
      await expect(page.locator(sel), sel).toHaveCount(0)
    }
    const body = await page.locator('main').innerText()
    for (const gone of ['Thirteen tools, one tab', 'Open the toolkit', 'Use for free', 'See the plans']) {
      expect(body, gone).not.toContain(gone)
    }
    // Everything in the page body is a link, a chip, the search or the Clear button: no CTA buttons.
    await expect(page.locator('main .btn, main .ui-pill-accent, main .btn-accent')).toHaveCount(0)
  })
})

test.describe('/tools content', () => {
  test('every live public tool once, and no hidden or unbuilt tool', async ({ page }) => {
    await go(page, '/tools')
    const ids = await page.locator(ROWS).evaluateAll((els) => els.map((a) => a.dataset.toolRow))
    expect([...ids].sort()).toEqual(LIVE_IDS)
    expect(new Set(ids).size, 'no tool listed twice').toBe(ids.length)
    const hrefs = await page.locator(ROWS).evaluateAll((els) => els.map((a) => a.getAttribute('href')))
    expect([...hrefs].sort()).toEqual(LIVE.map((t) => t.route).sort())
    for (const gone of createTools().filter((t) => t.soon || t.hidden)) {
      await expect(page.locator(`[data-tool-row="${gone.id}"]`), `${gone.id} is not built or not public`).toHaveCount(0)
    }
  })

  test('Beta is the last group and holds the beta tools', async ({ page }) => {
    await go(page, '/tools')
    const h2 = page.locator('h2.tm-gl')
    await expect(h2.last()).toHaveText('Beta')
    const beta = LIVE.filter((t) => t.beta).map((t) => t.id).sort()
    expect(beta.length, 'there is at least one live beta tool').toBeGreaterThan(0)
    const inBeta = await h2.last().locator('xpath=ancestor::div[@class="tm-group"]').locator(ROWS).evaluateAll((els) => els.map((a) => a.dataset.toolRow))
    expect([...inBeta].sort()).toEqual(beta)
  })

  test('the group order is the header Tools menu\'s, and the home index\'s', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await go(page, '/tools')
    const map = (await texts(page.locator('h2.tm-gl'))).filter((l) => l !== 'Beta')
    await expect(page.locator('.tm-chip')).toHaveText(['All', ...map])
    await page.getByRole('button', { name: 'Tools menu' }).click()
    const menu = page.locator('#pnav-mega[data-menu="create"]')
    await expect(menu).toBeVisible()
    // Compared by the tools in each group (the menu and the map read the same tool groups),
    // beta tools set aside because the map gathers them in the last group.
    const betaIds = new Set(LIVE.filter((t) => t.beta).map((t) => t.id))
    // The desktop shelf puts Icons before Typography so that each row of pictures fills; the groups are then
    // read back in the map's order (which the phone sheet shares).
    await expect(menu.locator('.mx-fam h3')).toHaveText(['Colour', 'Icons', 'Typography', 'Media', 'AI'])
    const header = await menu.locator('.mx-fam').evaluateAll((fams) => ['Colour', 'Typography', 'Icons', 'Media', 'AI']
      .map((label) => [...fams.find((f) => f.querySelector('h3').textContent === label).querySelectorAll('[data-row-id]')].map((r) => r.dataset.rowId)))
    // Which tools sit in which group, in group order. (The order inside a group is the menu's own and is not compared.)
    const headerIds = header.map((g) => g.filter((id) => !betaIds.has(id)).sort()).filter((g) => g.length)
    const mapIds = await page.locator('.tm-group').evaluateAll((gs) => gs.map((g) => [...g.querySelectorAll('[data-tool-row]')].map((r) => r.dataset.toolRow)))
    const mapNoBeta = mapIds.slice(0, map.length).map((g) => [...g].sort())
    expect(mapNoBeta, 'the map\'s groups and their tools, in the header menu\'s order').toEqual(headerIds)
    await page.keyboard.press('Escape')
    await go(page, '/')
    await homeSectionsLoaded(page)
    // The grouped index is the one a short window has (HomeMove.jsx).
    await page.setViewportSize({ width: 1440, height: 636 })
    await page.locator('#try-index').scrollIntoViewIfNeeded()
    const home = await texts(page.locator('#try-index .hti-gl'))
    expect(home.length).toBeGreaterThan(1)
    // The home index leaves out the four tools its showcase demos, so a group may be missing, but order holds.
    expect(map.filter((l) => home.includes(l))).toEqual(home)
  })

  test('each group is an h2 with a hue dot', async ({ page }) => {
    await go(page, '/tools')
    const gl = page.locator('h2.tm-gl')
    expect(await gl.count()).toBeGreaterThan(3)
    await expect(page.locator('h2.tm-gl .tm-dot')).toHaveCount(await gl.count())
  })
})

test.describe('search, chips and the empty state', () => {
  test('search writes ?q= and filters the rows', async ({ page }) => {
    watch(page, 'a visitor searching')
    await go(page, '/tools')
    const search = page.getByRole('searchbox', { name: 'Find a tool' })
    expect((await search.boundingBox()).height).toBeGreaterThanOrEqual(44)
    await search.fill('contrast')
    // Mutation: stop writing q in setView -> the URL never changes.
    await expect(page).toHaveURL(/[?&]q=contrast(&|$)/)
    const rows = page.locator(ROWS)
    // The router writes the URL before React renders the filtered list, so the URL check above can pass
    // while every row is still on the page (CI read 14 of 14). Wait for the list to narrow.
    await expect.poll(() => rows.count(), { message: 'the list never narrowed to the search' }).toBeLessThan(LIVE.length)
    const n = await rows.count()
    expect(n).toBeGreaterThan(0)
    for (const row of await rows.all()) expect((await row.innerText()).toLowerCase()).toContain('contrast')
    await expect(page.locator('[data-tool-row="contrast"]')).toHaveCount(1)
  })

  // Home is the reference: the same words must find the same tools on both. The guide rows Home
  // also lists are not tools, so only rows named like a tool are compared.
  for (const word of ['color', 'colour', 'tint']) {
    // Mutation: match /tools on the label and description only, as before: "color" loses tools.
    test(`"${word}" finds on /tools the tools it finds on Home`, async ({ page }) => {
      await go(page, '/')
      await page.locator('.pnav-find').click()
      await page.locator('.cp-input').fill(word)
      await expect(page.locator('.cp-item').first()).toBeVisible()
      // The top bar's search shows some tools by a shorter name.
      const names = new Map(LIVE.map((t) => [shortToolName(t), t.label]))
      const onHome = (await page.locator('.cp-item-label').allInnerTexts())
        .map((s) => names.get(s.trim())).filter(Boolean).sort()
      expect(onHome.length).toBeGreaterThan(1)
      await go(page, `/tools?q=${word}`)
      await expect.poll(async () => (await texts(page.locator('.tm-row .tm-name'))).sort()).toEqual(onHome)
    })
  }

  test('a link with ?q= opens already filtered, with the field filled', async ({ page }) => {
    await go(page, '/tools?q=contrast')
    await expect(page.getByRole('searchbox', { name: 'Find a tool' })).toHaveValue('contrast')
    expect(await page.locator(ROWS).count()).toBeLessThan(LIVE.length)
  })

  test('a chip writes ?category= and shows only that group; All clears it', async ({ page }) => {
    await go(page, '/tools')
    const labels = (await texts(page.locator('h2.tm-gl'))).filter((l) => l !== 'Beta')
    const pick = labels[1]
    await page.getByRole('button', { name: pick, exact: true }).click()
    await expect(page).toHaveURL(new RegExp(`[?&]category=${pick.toLowerCase()}(&|$)`))
    await expect(page.locator('h2.tm-gl')).toHaveText([pick])
    await expect(page.getByRole('button', { name: pick, exact: true })).toHaveAttribute('aria-pressed', 'true')
    await page.getByRole('button', { name: 'All', exact: true }).click()
    await expect(page).not.toHaveURL(/category=/)
    await expect(page.locator('h2.tm-gl')).toHaveCount(labels.length + 1)
  })

  test('an invalid ?category= means All', async ({ page }) => {
    await go(page, '/tools?category=bogus')
    // Mutation: use the raw param without CATEGORY_IDS -> no group matches and the page is empty.
    await expect(page.getByRole('button', { name: 'All', exact: true })).toHaveAttribute('aria-pressed', 'true')
    await expect(page.locator(ROWS)).toHaveCount(LIVE.length)
  })

  test('no match shows the empty state, and Clear search brings everything back', async ({ page }) => {
    await go(page, '/tools')
    const search = page.getByRole('searchbox', { name: 'Find a tool' })
    await search.fill('zzqq')
    await expect(page.getByText('No tool matches "zzqq".')).toBeVisible()
    await expect(page.locator(ROWS)).toHaveCount(0)
    await page.getByRole('button', { name: 'Clear search' }).click()
    await expect(page.locator(ROWS)).toHaveCount(LIVE.length)
    await expect(search).toHaveValue('')
    await expect(page).not.toHaveURL(/[?&](q|category)=/)
  })

  // Tools has no "filters only" empty state: every category chip has tools in it.
  for (const width of [1440, 390]) {
    test(`at ${width}, emptied by a search and a category, one press of "Clear search and filters" restores every tool`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 })
      await go(page, '/tools')
      const search = page.getByRole('searchbox', { name: 'Find a tool' })
      await page.locator('.tm-chip').nth(1).click()
      await expect(page.locator('.tm-chip').nth(1)).toHaveAttribute('aria-pressed', 'true')
      await search.fill('zzqq')
      await expect(page.locator(ROWS)).toHaveCount(0)
      await page.getByRole('button', { name: 'Clear search and filters' }).click()
      await expect(page.locator(ROWS)).toHaveCount(LIVE.length)
      await expect(search).toHaveValue('')
      await expect(page.getByRole('button', { name: 'All', exact: true })).toHaveAttribute('aria-pressed', 'true')
      await expect(page).not.toHaveURL(/[?&](q|category)=/)
    })
  }

  test('the selected chip has no chroma ring; the unselected ones do', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await go(page, '/tools')
    const ring = (loc) => loc.evaluate((el) => { const cs = getComputedStyle(el, '::before'); return { content: cs.content, opacity: Number(cs.opacity) } })
    const all = page.getByRole('button', { name: 'All', exact: true })
    const other = page.locator('.tm-chip').nth(1)
    await expect(all).toHaveAttribute('aria-pressed', 'true')
    await other.hover()
    // After the 320ms fade has settled, the unselected chip shows the ring...
    await expect.poll(async () => (await ring(other)).opacity, { timeout: 3000 }).toBeGreaterThan(0.9)
    await all.hover()
    // ...and the selected one has no ring to show: no ::before content, whatever the hover.
    expect((await ring(all)).content).toBe('none')
    await expect(all).not.toHaveClass(/ui-pill-out/)
    await expect(other).toHaveClass(/ui-pill-out/)
  })
})

test.describe('rows and links', () => {
  test('every row is a whole-row link at least 72px tall, with thumb, name, description and arrow', async ({ page }) => {
    await page.setViewportSize({ width: 768, height: 900 })
    await go(page, '/tools')
    const rows = await page.locator(ROWS).all()
    expect(rows.length).toBe(LIVE.length)
    for (const row of rows) {
      const id = await row.getAttribute('data-tool-row')
      expect(await row.evaluate((el) => el.tagName), `${id} is a link`).toBe('A')
      const box = await row.boundingBox()
      expect(box.height, `${id} row height`).toBeGreaterThanOrEqual(72)
      for (const part of ['.tm-thumb', '.tm-name', '.tm-desc', '.tm-go']) await expect(row.locator(part), `${id} ${part}`).toHaveCount(1)
    }
    const first = rows[0]
    const thumb = await first.locator('.tm-thumb').boundingBox()
    expect(thumb.width).toBe(56)
    const name = await first.locator('.tm-name').evaluate((el) => { const cs = getComputedStyle(el); return [cs.fontSize, cs.fontWeight] })
    expect(name).toEqual(['20px', '600'])
  })

  test('clicking the far edge of a row, not its name, opens the tool', async ({ page }) => {
    await page.setViewportSize({ width: 768, height: 900 })
    await go(page, '/tools')
    const row = page.locator('[data-tool-row="contrast"]')
    const href = await row.getAttribute('href')
    const box = await row.boundingBox()
    await page.mouse.click(box.x + box.width - 6, box.y + box.height / 2)
    await expect(page).toHaveURL(new RegExp(`${href}$`))
  })

  test('the foot link goes to the Dashboard', async ({ page }) => {
    await go(page, '/tools')
    await expect(page.getByRole('link', { name: 'Your recent work is on the Dashboard' })).toHaveAttribute('href', '/projects')
  })
})

test.describe('the preview', () => {
  test.describe('1440 with a mouse', () => {
    test.use({ viewport: { width: 1440, height: 900 } })
    test('one 360px frame beside the list, and hovering a row swaps it', async ({ page }) => {
      await go(page, '/tools')
      await expect(page.locator('.tm-pv')).toHaveCount(1)
      expect((await page.locator('.tm-frame').boundingBox()).height).toBe(360)
      await expect(page.locator('.tm-thumb'), 'rows keep their thumbs beside the frame').toHaveCount(LIVE.length)
      const rows = page.locator(ROWS)
      const last = rows.last()
      await last.hover()
      await expect(page.locator('.tm-cap b')).toHaveText(await last.locator('.tm-name').innerText())
      await expect(page.locator('.tm-plate[data-on="true"]')).toHaveCount(1)
    })

    // Palette says "tints", so it stays in a "tint" search below Tint. Mutation: keep the first
    // tool as the pick for good in useIntent (ignore its key) and the frame shows Palette.
    test('the frame follows the first search result', async ({ page }) => {
      await go(page, '/tools')
      await expect(page.locator('.tm-cap b')).toHaveText('Palette')
      await page.locator('#tm-q').fill('tint')
      await expect(page.locator('.tm-row .tm-name')).toHaveText(['Tint', 'Palette'])
      await expect(page.locator('.tm-cap b')).toHaveText('Tint')
    })

    // Mutation: always show the first result and the hover no longer wins; keep the pick across
    // searches and the frame stays on Palette after the second search.
    test('a hovered row wins over the first result, until the search changes', async ({ page }) => {
      await go(page, '/tools')
      await page.locator('#tm-q').fill('tint')
      await page.locator('[data-tool-row="palette"]').hover()
      await expect(page.locator('.tm-cap b')).toHaveText('Palette')
      await page.locator('#tm-q').fill('tints')
      await page.mouse.move(2, 2)
      await expect(page.locator('.tm-row .tm-name').first()).toHaveText('Tint')
      await expect(page.locator('.tm-cap b')).toHaveText('Tint')
    })

    // Palette is first before the search and Tint takes its place in it.
    // Mutation: keep the pick across searches in useIntent: the frame stays on Palette.
    test('a mouse resting on the first row follows the new first result', async ({ page }) => {
      await go(page, '/tools')
      await page.locator(ROWS).first().hover()
      await expect(page.locator('.tm-cap b')).toHaveText('Palette')
      await page.locator('#tm-q').focus()
      await page.keyboard.type('tint')
      await expect(page.locator('.tm-row .tm-name')).toHaveText(['Tint', 'Palette'])
      await expect(page.locator('.tm-cap b')).toHaveText('Tint')
    })
  })

  test.describe('768', () => {
    test.use({ viewport: { width: 768, height: 900 } })
    test('no preview below 1100', async ({ page }) => {
      await go(page, '/tools')
      await expect(page.locator(ROWS).first()).toBeVisible()
      await expect(page.locator('.tm-pv')).toHaveCount(0)
    })
  })

  test.describe('1440 on touch', () => {
    test.use({ viewport: { width: 1440, height: 900 }, hasTouch: true, isMobile: true })
    test('no preview where there is no hover', async ({ page }) => {
      await go(page, '/tools')
      await expect(page.locator(ROWS).first()).toBeVisible()
      await expect(page.locator('.tm-pv')).toHaveCount(0)
    })
  })
})

test.describe('a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })

  test('the chips stay on one line and scroll sideways; the page does not', async ({ page }) => {
    await go(page, '/tools')
    const m = await page.locator('.tm-chips').evaluate((el) => {
      const tops = [...el.children].map((c) => Math.round(c.getBoundingClientRect().top))
      return { tops, scroll: el.scrollWidth, client: el.clientWidth, page: document.documentElement.scrollWidth, vw: window.innerWidth }
    })
    expect(new Set(m.tops).size, 'every chip on one line').toBe(1)
    expect(m.scroll, 'the chip row is wider than the screen and scrolls').toBeGreaterThan(m.client)
    expect(m.page).toBeLessThanOrEqual(m.vw)
    await page.locator('.tm-chip').last().scrollIntoViewIfNeeded()
    expect(await page.locator('.tm-chips').evaluate((el) => el.scrollLeft)).toBeGreaterThan(0)
  })

  test('chips and the search field are at least 44px tall', async ({ page }) => {
    await go(page, '/tools')
    for (const chip of await page.locator('.tm-chip').all()) expect((await chip.boundingBox()).height).toBeGreaterThanOrEqual(44)
    expect((await page.locator('#tm-q').boundingBox()).height).toBeGreaterThanOrEqual(44)
  })

  test('rows still carry a thumb', async ({ page }) => {
    await go(page, '/tools')
    await expect(page.locator('.tm-thumb')).toHaveCount(LIVE.length)
  })
})

test.describe('Back', () => {
  test.use({ viewport: { width: 1440, height: 900 } })

  test('returns to the same q and category, with focus on the row that was opened', async ({ page }) => {
    watch(page, 'a visitor coming back from a tool')
    await go(page, '/tools')
    const labels = (await texts(page.locator('h2.tm-gl'))).filter((l) => l !== 'Beta')
    await page.getByRole('button', { name: labels[1], exact: true }).click()
    // Wait for the page's own state (the pressed chip), not just the address bar, before typing on top of it.
    await expect(page.getByRole('button', { name: labels[1], exact: true })).toHaveAttribute('aria-pressed', 'true')
    await page.getByRole('searchbox', { name: 'Find a tool' }).fill('a')
    await expect(page).toHaveURL(/category=.*q=a|q=a.*category=/)
    const row = page.locator(ROWS).last()
    const id = await row.getAttribute('data-tool-row')
    const search = new URL(page.url()).search
    await row.click()
    await expect(page).toHaveURL(/\/create\//)
    await page.goBack()
    await expect(page).toHaveURL(new RegExp(`/tools${search.replace('?', '\\?')}$`))
    await expect(page.getByRole('searchbox', { name: 'Find a tool' })).toHaveValue('a')
    await expect(page.getByRole('button', { name: labels[1], exact: true })).toHaveAttribute('aria-pressed', 'true')
    // Mutation: drop focus() from the restore effect, or onOpen from the row -> never focused.
    await expect(page.locator(`[data-tool-row="${id}"]`)).toBeFocused()
  })

  test('puts the opened row back in view down a long list', async ({ page }) => {
    await go(page, '/tools')
    const id = await page.locator(ROWS).last().getAttribute('data-tool-row')
    await page.locator(`[data-tool-row="${id}"]`).scrollIntoViewIfNeeded()
    expect(await page.evaluate(() => window.scrollY), 'the list is longer than the screen').toBeGreaterThan(300)
    await page.locator(`[data-tool-row="${id}"]`).click()
    await expect(page).toHaveURL(/\/create\//)
    await page.goBack()
    await expect(page.locator(`[data-tool-row="${id}"]`)).toBeFocused()
    await expect(page.locator(`[data-tool-row="${id}"]`)).toBeInViewport()
  })
})

test.describe('layout', () => {
  test('no sideways scroll at 320, 390, 768 and 1440; no em dash', async ({ page }) => {
    for (const width of [320, 390, 768, 1440]) {
      await page.setViewportSize({ width, height: 900 })
      await go(page, '/tools')
      await expect(page.locator(ROWS).first()).toBeVisible()
      const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
      expect(over, `${width}px overflow`).toBeLessThanOrEqual(0)
      expect(await page.locator('main').innerText(), 'no em dash').not.toContain('—')
    }
  })
})
