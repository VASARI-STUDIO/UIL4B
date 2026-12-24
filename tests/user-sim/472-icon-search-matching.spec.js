// ICON SEARCH MATCHING: typos, plurals, synonyms, several words, and the search field's keys.
//
// /create/icons, signed out (the lucide, tabler, iconoir, heroicons and ph sample). The Iconify
// service is the committed fixture (tests/user-sim/iconify-stub.js answers /search by letting every
// word of the query match a name, as the real service does). Cells are read by their
// "Customise <name>" label; the first cell is the best match.
//
//   * "calender"        shows the calendar icons at once, the typed text left as it is
//   * "homes"           the singular is searched alongside, so home comes first
//   * "bin"             a synonym always expands, so trash comes ahead of anything named bin...
//   * "up arrow"        words in any order find arrow-up; "shopping cart" finds shopping-cart
//   * requests          at most three searches per query, and a repeat is served from memory
//   * keys              Escape clears then leaves, Enter searches without waiting for the debounce
//                       ("/" stays the app-wide tool search key)
//
// MUTATIONS (each should fail the named test):
//   * planSearch returns the words as typed                          -> "a typo shows the right icons"
//   * stemVariant returns null                                        -> "a plural finds the singular"
//   * buildLexicon hands back synonymsOf: () => []                    -> "a synonym always expands"
//   * tierFor ranks the literal substring above the synonym exact name -> "a synonym always expands"
//   * searchIcons in iconSearch.js returns { ids: [] } for a query of two words -> "several words match in any order"
//     (the stub, like the service, accepts the words in any order; the animated and offline paths are
//     pinned by "the local lists match every word" in tests/unit/icon-search.test.js)
//   * MAX_SEARCH_REQUESTS raised to 5 and the slice removed           -> "at most three searches per query"
//   * remove the cache lookup in asker()                              -> "a repeated query is not asked again"
//   * delete the keydown effect for "/" in IconLibrary.jsx            -> "/ focuses the search field"
//   * delete the Escape branch of handleSearchKeyDown                 -> "Escape clears the field, then leaves it"
//   * delete the Enter branch of handleSearchKeyDown                  -> "Enter searches without waiting"
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'
import { ICONIFY_HOSTS } from './iconify-stub.js'

const field = (page) => page.getByLabel('Search icons').first()
const firstCell = (page) => page.locator('.ig .ic').first()

/** The main /search requests (those scoped to the viewer's sample packs, not the locked-sets count). */
function mainSearches(page) {
  const seen = []
  page.on('request', (r) => {
    try {
      const u = new URL(r.url())
      if (ICONIFY_HOSTS.includes(u.hostname) && u.pathname === '/search' && (u.searchParams.get('prefixes') || '').split(',').includes('lucide')) {
        seen.push({ query: u.searchParams.get('query'), at: Date.now() })
      }
    } catch { /* not a URL we can read */ }
  })
  return seen
}

async function open(page, width = 1440) {
  await page.setViewportSize({ width, height: 900 })
  await go(page, '/create/icons')
  await expect(page.locator('.ig .ic').first()).toBeVisible({ timeout: 20_000 })
  await expect(page.locator('.ig-skel')).toHaveCount(0, { timeout: 20_000 })
}

test.describe('icon search matching', () => {
  test('a typo shows the right icons, with nothing to press', async ({ page }) => {
    watch(page, 'a designer who misspells calendar')
    await open(page)
    await field(page).fill('calender')
    await expect(firstCell(page)).toHaveAttribute('aria-label', /Customise calendar/, { timeout: 20_000 })
    await expect(field(page)).toHaveValue('calender')
    await expect(page.getByRole('button', { name: /instead/ })).toHaveCount(0)
  })

  test('a typo is put right when the word lists arrive late', async ({ page }) => {
    watch(page, 'a designer on a slow connection who misspells calendar')
    let release
    const held = new Promise((resolve) => { release = resolve })
    await page.route(/iconLexicon[^/]*\.js/, async (route) => { await held; await route.continue() })
    await open(page)
    await field(page).fill('calender')
    await expect(page.getByText(/No icons match/).first()).toBeVisible({ timeout: 20_000 })
    release()
    await expect(firstCell(page)).toHaveAttribute('aria-label', /Customise calendar/, { timeout: 20_000 })
    await expect(field(page)).toHaveValue('calender')
  })

  test('a plural finds the singular', async ({ page }) => {
    watch(page, 'a designer who searches for homes')
    await open(page)
    await field(page).fill('homes')
    await expect(firstCell(page)).toHaveAttribute('aria-label', /Customise home\b/, { timeout: 20_000 })
  })

  test('a synonym always expands, so bin finds trash', async ({ page }) => {
    watch(page, 'an Australian designer who searches for bin')
    await open(page)
    await field(page).fill('bin')
    await expect(firstCell(page)).toHaveAttribute('aria-label', /Customise trash\b/, { timeout: 20_000 })
  })

  test('several words match in any order', async ({ page }) => {
    watch(page, 'a designer who types words in the wrong order')
    await open(page)
    await field(page).fill('up arrow')
    await expect(firstCell(page)).toHaveAttribute('aria-label', /Customise arrow-up\b/, { timeout: 20_000 })
    await field(page).fill('shopping cart')
    await expect(firstCell(page)).toHaveAttribute('aria-label', /Customise shopping-cart\b/, { timeout: 20_000 })
  })

  test('at most three searches per query, and a repeated query is not asked again', async ({ page }) => {
    watch(page, 'a designer who retypes a search')
    const searches = mainSearches(page)
    await open(page)
    const before = searches.length
    await field(page).fill('bins')
    await expect(firstCell(page)).toHaveAttribute('aria-label', /Customise (trash|bin)/, { timeout: 20_000 })
    const asked = searches.slice(before).map((s) => s.query)
    expect(asked.length, `asked: ${asked.join(' | ')}`).toBeGreaterThan(0)
    expect(asked.length, `asked: ${asked.join(' | ')}`).toBeLessThanOrEqual(3)

    await page.getByRole('button', { name: 'Clear search' }).click()
    const afterClear = searches.length
    await field(page).fill('bins')
    await expect(firstCell(page)).toHaveAttribute('aria-label', /Customise (trash|bin)/, { timeout: 20_000 })
    expect(searches.length, 'the same query went to the service again').toBe(afterClear)
  })

  test('Escape clears the field, then leaves it', async ({ page }) => {
    watch(page, 'a keyboard user')
    await open(page)
    await field(page).fill('arrow')
    await field(page).press('Escape')
    await expect(field(page)).toHaveValue('')
    await expect(field(page)).toBeFocused()
    await field(page).press('Escape')
    await expect(field(page)).not.toBeFocused()
  })

  // MUTATION: the search field's onKeyDown without its Enter case -> red.
  test('Enter searches without waiting for the debounce', async ({ page }) => {
    watch(page, 'an impatient typist')
    const searches = mainSearches(page)
    // The debounce is a 300 ms timer. Held for a minute, only Enter can send the search,
    // however slow the machine is.
    await page.addInitScript(() => {
      const real = window.setTimeout.bind(window)
      window.setTimeout = (fn, ms, ...rest) => real(fn, window.holdDebounce && ms === 300 ? 60_000 : ms, ...rest)
    })
    await open(page)
    const before = searches.length
    await page.evaluate(() => { window.holdDebounce = true })
    await field(page).fill('heart')
    await page.waitForTimeout(600)
    expect(searches.slice(before).map((s) => s.query), 'the debounce was not held').not.toContain('heart')
    await field(page).press('Enter')
    await expect.poll(() => searches.slice(before).map((s) => s.query), { timeout: 10_000 }).toContain('heart')
  })
})
