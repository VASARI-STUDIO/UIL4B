import { mkdir } from 'node:fs/promises'
import { test, expect } from './base.js'
import { go, signIn, watch } from './helpers.js'

const PACKS = { lucide: 37, tabler: 3, iconoir: 43, heroicons: 29 }

async function openGrouped(page, theme, packs = PACKS) {
  await signIn(page, { plan: 'pro' })
  await page.addInitScript(theme => localStorage.setItem('vs-t', theme), theme)
  await page.route('**/iconify/collections/*.json', route => {
    const pack = new URL(route.request().url()).pathname.split('/').pop().replace('.json', '')
    if (!(pack in packs)) return route.fallback()
    return route.fulfill({ json: {
      prefix: pack, total: packs[pack],
      uncategorized: Array.from({ length: packs[pack] }, (_, i) => `preview-${String(i).padStart(3, '0')}`),
    } })
  })
  await go(page, '/create/icons?category=editable')
  await expect(page.locator('.ig-pack-head').first()).toBeVisible({ timeout: 20000 })
  await expect(page.locator('.ig-skel')).toHaveCount(0)
  await expect(page.locator('.ig .ic svg.ig-sym').first()).toBeVisible({ timeout: 20000 })
  await page.evaluate(() => document.fonts.ready)
}

async function sections(page) {
  return page.locator('.ig').evaluate(grid => {
    const columns = getComputedStyle(grid).gridTemplateColumns.split(' ').filter(Boolean).length
    return [...grid.querySelectorAll(':scope > .ig-pack-head')].map(head => {
      let count = 0
      for (let el = head.nextElementSibling; el && !el.matches('.ig-pack-head'); el = el.nextElementSibling) {
        if (el.matches('.ic')) count++
      }
      return { columns, count, name: head.querySelector('.ig-pack-name').textContent,
        link: head.querySelector('.ig-pack-all')?.textContent || null }
    })
  })
}

for (const width of [390, 768, 1440]) {
  for (const theme of ['light', 'dark']) {
    test(`${width} ${theme}: pack previews end on full rows and open the whole pack`, async ({ page }) => {
      watch(page, 'a designer browsing whole rows of pack previews')
      await page.setViewportSize({ width, height: 900 })
      await openGrouped(page, theme)
      if (width !== 768) {
        await mkdir('codex-shots/ragged', { recursive: true })
        await page.screenshot({ path: `codex-shots/ragged/${process.env.RAGGED_STAGE || 'after'}-${width}-${theme}.png`, fullPage: true })
      }
      const rows = await sections(page)
      expect(rows).toHaveLength(4)
      for (const [i, total] of Object.values(PACKS).entries()) {
        const { columns, count, link } = rows[i]
        const expected = total < columns ? total : Math.max(columns, Math.floor(total / columns) * columns)
        expect(count, `${rows[i].name}: ${columns} columns`).toBe(expected)
        expect(link).toBe(count < total ? `See all ${total.toLocaleString('en-AU')}` : null)
      }
      const seeAll = page.locator('.ig-pack-head').first().getByRole('button', { name: /^See all / })
      await seeAll.focus()
      await expect(seeAll).toBeFocused()
      const ring = await seeAll.evaluate(el => getComputedStyle(el).outlineStyle)
      expect(ring).not.toBe('none')
      await seeAll.press('Enter')
      await expect(page.locator('.ig-pack-head')).toHaveCount(0)
      await expect(page.locator('.ig > .ic')).toHaveCount(PACKS.lucide, { timeout: 20000 })
    })
  }
}

test('container resizing remeasures columns without a window resize', async ({ page }) => {
  watch(page, 'a designer resizing the grouped icon container')
  await page.setViewportSize({ width: 1440, height: 900 })
  await openGrouped(page, 'light')
  const before = (await sections(page))[0].columns
  await page.locator('.ig').evaluate(grid => { grid.style.width = '600px' })
  await expect.poll(async () => (await sections(page))[0].columns).not.toBe(before)
  await expect.poll(async () => (await sections(page)).every(({ count, columns }) => count < columns || count % columns === 0)).toBe(true)
})

test('a large pack reports its full formatted total and stays whole through pagination', async ({ page }) => {
  watch(page, 'a designer browsing a pack larger than the preview cap')
  await page.setViewportSize({ width: 1440, height: 900 })
  await openGrouped(page, 'light', { ...PACKS, lucide: 1507 })
  const head = page.locator('.ig-pack-head').first()
  await expect(head.locator('.ig-pack-all')).toHaveText('See all 1,507')
  const firstCount = (await sections(page))[0].count
  await page.locator('.ig-sentinel').scrollIntoViewIfNeeded()
  await expect.poll(async () => (await sections(page))[0].count).toBeGreaterThan(firstCount)
  const rows = await sections(page)
  for (const row of rows) expect(row.count % row.columns).toBe(0)
  await head.locator('.ig-pack-all').click()
  await expect(page.locator('.ig-pack-head')).toHaveCount(0)
  // The single pack keeps its existing 120-cell pages. The scroll position can
  // reveal another page immediately after opening it.
  await expect.poll(async () => {
    const count = await page.locator('.ig > .ic').count()
    return count >= 120 && count % 120 === 0
  }).toBe(true)
})

test('coarse pointers get a 44px See all target', async ({ browser, baseURL }) => {
  const context = await browser.newContext({ baseURL, viewport: { width: 390, height: 900 }, hasTouch: true, isMobile: true })
  try {
    const page = await context.newPage()
    watch(page, 'a designer opening a whole pack by touch')
    await openGrouped(page, 'dark')
    const link = page.locator('.ig-pack-all').first()
    expect((await link.boundingBox()).height).toBeGreaterThanOrEqual(44)
    await link.tap()
    await expect(page.locator('.ig-pack-head')).toHaveCount(0)
    await expect(page.locator('.ig > .ic')).toHaveCount(PACKS.lucide, { timeout: 20000 })
  } finally {
    await context.close()
  }
})
