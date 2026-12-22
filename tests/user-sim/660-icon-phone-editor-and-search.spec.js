// /create/icons on a phone: the editor's settings keep their room as the screen
// gets taller, every setting tab and export size is on screen, a result shows
// above the keyboard, the result line counts the sets drawn, and late results
// leave a hand-scrolled page alone.
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'
import { holdIconSearch } from './iconify-stub.js'

test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 699 } })

const openEditor = async (page) => {
  await go(page, '/create/icons')
  await page.locator('.ig .ic[data-ic^="lucide|"]').first().click()
  await expect(page.locator('.ied-scroll')).toBeVisible()
  await page.waitForTimeout(600)
}
const settings = (page) => page.locator('.ied-scroll').evaluate((el) => el.getBoundingClientRect().height)

test('the settings are never shorter on a taller phone than at 699 high', async ({ page }) => {
  watch(page, 'someone editing an icon on a phone')
  await openEditor(page)
  const base = await settings(page)
  for (const height of [700, 755, 807, 844, 875]) {
    await page.setViewportSize({ width: 390, height })
    await expect.poll(() => settings(page), `at ${height}`).toBeGreaterThanOrEqual(base - 1)
  }
})

for (const width of [360, 390]) {
  test(`every setting tab and export size is inside a ${width} wide screen`, async ({ page }) => {
    watch(page, 'someone on a narrow phone')
    await page.setViewportSize({ width, height: 780 })
    await openEditor(page)
    await expect(page.locator('.ied-jb:visible')).toHaveCount(5)
    const outside = await page.locator('.ied-jb, .ied-cell-s').evaluateAll((els) => els.filter((e) => {
      const r = e.getBoundingClientRect()
      return r.left < 0 || r.right > innerWidth || e.scrollWidth > e.clientWidth + 1
    }).map((e) => e.textContent))
    expect(outside).toEqual([])
  })
}

test('a result shows while typing on a short screen, and the line counts its sets', async ({ page }) => {
  watch(page, 'someone searching with the keyboard up')
  await page.setViewportSize({ width: 390, height: 340 })
  await go(page, '/create/icons')
  await page.getByRole('searchbox', { name: 'Search icons' }).click()
  await page.keyboard.type('arrow')
  const first = page.locator('.ig .ic:not(.ig-skel)').first()
  await expect(first).toBeInViewport()
  const sets = await page.locator('.ig .ic[data-ic]').evaluateAll((els) => new Set(els.map((e) => e.dataset.ic.split('|')[0])).size)
  await expect(page.getByText(new RegExp(`from ${sets} sets?\\.`))).toBeAttached()
})

for (const term of ['github', 'arrow']) {
  test(`the line under the results for "${term}" counts and names the sets drawn`, async ({ page }) => {
    watch(page, 'a signed-out visitor searching the icons')
    await go(page, '/create/icons')
    await page.getByRole('searchbox', { name: 'Search icons' }).fill(term)
    const band = page.locator('[data-gate="anon"]')
    await expect(band).toContainText(term)
    const read = async () => {
      const drawn = await page.locator('.ig .ic[data-ic]').evaluateAll((els) => new Set(els.map((e) => e.dataset.ic.split('|')[0])).size)
      const said = Number((await band.innerText()).match(/from (\d+) sets?\./)?.[1])
      const named = (await band.locator('.geg-detail').innerText()).split(', ').length
      return { drawn, said, named }
    }
    // Mutation: count and name the sample's sets again instead of the results'.
    await expect.poll(async () => { const r = await read(); return r.drawn > 0 && r.said === r.drawn && r.named === r.drawn }).toBe(true)
  })
}

// The scroll position once it has held for twenty frames, so a smooth scroll has finished.
const scrollAtRest = (page) => page.evaluate(() => new Promise((done) => {
  let last = window.scrollY
  let same = 0
  const tick = () => {
    same = window.scrollY === last ? same + 1 : 0
    last = window.scrollY
    if (same >= 20) done(last)
    else requestAnimationFrame(tick)
  }
  requestAnimationFrame(tick)
}))

// Each way of scrolling by hand. A headless page has no scrollbar to drag, so that one is the
// press the browser reports for it: beyond the document's width.
const HANDS = {
  touch: (page) => page.evaluate(() => { window.dispatchEvent(new Event('touchmove')); window.scrollBy(0, 500) }),
  keyboard: async (page) => {
    await page.getByRole('searchbox', { name: 'Search icons' }).evaluate((el) => el.blur())
    await page.keyboard.press('PageDown')
  },
  scrollbar: (page) => page.evaluate(() => {
    document.documentElement.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, clientX: document.documentElement.clientWidth + 1 }))
    window.scrollBy(0, 500)
  }),
}

for (const [hand, scroll] of Object.entries(HANDS)) {
  test(`results that arrive late do not move a page scrolled by ${hand}`, async ({ page }) => {
    watch(page, 'someone scrolling while a slow search loads')
    const search = await holdIconSearch(page)
    await go(page, '/create/icons')
    await expect(page.locator('.ig .ic:not(.ig-skel)').nth(40)).toBeAttached()
    await page.evaluate(() => window.scrollTo(0, 900))
    await page.getByRole('searchbox', { name: 'Search icons' }).evaluate((el) => el.focus({ preventScroll: true }))
    await page.keyboard.type('arrow')
    await expect.poll(() => search.requested, 'the search is on its way').toContain('arrow')
    await scrollAtRest(page)
    const before = await page.evaluate(() => window.scrollY)
    await scroll(page)
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(before + 100)
    const moved = await scrollAtRest(page)
    search.release()
    await expect.poll(() => search.answered).toContain('arrow')
    await expect(page.locator('[data-gate="anon"]')).toContainText(/match “arrow”/)
    expect(await scrollAtRest(page)).toBeGreaterThanOrEqual(moved - 3)
  })
}

for (const [width, height] of [[390, 600], [360, 640]]) {
  // Mutation: drop the (max-height:659px) block in icon-editor.css: the settings lose their room.
  test(`the setting tabs show and the settings get 250px at ${width}x${height}`, async ({ page }) => {
    watch(page, 'someone on a short phone')
    await page.setViewportSize({ width, height })
    await openEditor(page)
    const tabs = page.locator('.ied-jb:visible')
    await expect(tabs).toHaveCount(5)
    for (const tab of await tabs.all()) await expect(tab).toBeInViewport({ ratio: 1 })
    await expect.poll(() => settings(page)).toBeGreaterThanOrEqual(250)
  })
}
