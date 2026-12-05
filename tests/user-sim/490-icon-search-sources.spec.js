// ONE ICON SEARCH, EVERY SOURCE: emoji, flags, brands and the multi-weight packs reach the grid.
//
// /create/icons with the Iconify service on the committed fixture (tests/user-sim/iconify-stub.js).
// The grid is one flat list for now (the bands come later); each cell is read by its aria-label,
// "Customise <name>, <pack label>", so a pack label says which kind of result a cell is.
//
//   * Pro "fire"        an emoji set (Noto Emoji or Twemoji) is among the first 8 emoji cells, and Noto is
//                       there at all: the fixture's /search holds no Noto icon, so only the local
//                       emoji source can have put it there
//   * Pro "australia"   a flag cell appears: the flag sets are filed by code, so no name search finds it
//   * Free and signed out  "fire" and "australia" show no emoji or flag cell, and none of the search's own
//                       requests names a brand, flag or emoji set. The locked-match count (names only, drawn
//                       as the Pro band) names every locked set by design, so it is told apart by its pack list:
//                       a request whose packs all lie in the source lists is a source request
//   * requests          a Pro query sends at most six /search calls
//
// HOW TO SEE EACH FAIL (src/):
//   the emoji source is dropped from searchAllSources (utils/iconSourceMix.js) -> "Pro fire"
//   flagHits returns []                                                             -> "Pro australia"
//   the gate in searchAllSources (the `see(...)` checks) is removed                 -> "Free and signed out"
//   MAX_SEARCH_REQUESTS is not honoured (a source asked twice)                      -> "at most six searches"
import { test, expect } from './base.js'
import { go, signIn, watch } from './helpers.js'
import { ICONIFY_HOSTS } from './iconify-stub.js'
import { MULTI_WEIGHT_PACKS, BRAND_SEARCH_PACKS, FLAG_SEARCH_PACKS } from '../../src/utils/iconSourceMix.js'

const EMOJI_LABELS = /, (Noto Emoji|Twemoji|Fluent Emoji|OpenMoji)$/
const FLAG_LABELS = /, (Circle Flags|Flag Icons|Flagpack|Currency Flags)$/
const SOURCE_PACKS = new Set([...MULTI_WEIGHT_PACKS, ...BRAND_SEARCH_PACKS, ...FLAG_SEARCH_PACKS])
const LOCKED_SETS = ['logos', 'devicon', 'skill-icons', 'circle-flags', 'flag', 'flagpack', 'cif', 'twemoji', 'noto', 'openmoji', 'fluent-emoji']

const field = (page) => page.getByLabel('Search icons').first()
const labels = (page) => page.locator('.ig .ic').evaluateAll((els) => els.map((el) => el.getAttribute('aria-label') || ''))

function searches(page) {
  const seen = []
  page.on('request', (r) => {
    try {
      const u = new URL(r.url())
      if (ICONIFY_HOSTS.includes(u.hostname) && u.pathname === '/search') {
        seen.push({ query: u.searchParams.get('query'), prefixes: (u.searchParams.get('prefix') || u.searchParams.get('prefixes') || '').split(',').filter(Boolean) })
      }
    } catch { /* not a URL we can read */ }
  })
  return seen
}

async function open(page, plan) {
  await page.setViewportSize({ width: 1440, height: 900 })
  if (plan) await signIn(page, { plan })
  await go(page, '/create/icons')
  await expect(page.locator('.ig .ic').first()).toBeVisible({ timeout: 20_000 })
  await expect(page.locator('.ig-skel')).toHaveCount(0, { timeout: 20_000 })
}

async function searchFor(page, text, settle) {
  await field(page).fill(text)
  await expect.poll(() => labels(page).then(settle), { timeout: 20_000 }).toBe(true)
}

test.describe('icon search sources', () => {
  test('Pro fire: an emoji set is among the first 8 emoji cells, and Noto is there', async ({ page }) => {
    watch(page, 'a Pro designer who searches for fire')
    await open(page, 'pro')
    await searchFor(page, 'fire', (all) => all.some((l) => /^Customise fire, Noto Emoji$/.test(l)))
    const emoji = (await labels(page)).filter((l) => EMOJI_LABELS.test(l)).slice(0, 8)
    expect(emoji.some((l) => /^Customise fire, (Noto Emoji|Twemoji)$/.test(l)), emoji.join(' | ')).toBe(true)
  })

  test('Pro australia: a flag cell appears', async ({ page }) => {
    watch(page, 'a Pro designer who searches for a country')
    await open(page, 'pro')
    await searchFor(page, 'australia', (all) => all.some((l) => FLAG_LABELS.test(l)))
    const flags = (await labels(page)).filter((l) => FLAG_LABELS.test(l))
    expect(flags[0], flags.join(' | ')).toMatch(/^Customise au, Circle Flags$/)
  })

  test('at most six searches for a Pro query', async ({ page }) => {
    watch(page, 'a Pro designer counting requests')
    const seen = searches(page)
    await open(page, 'pro')
    const before = seen.length
    await searchFor(page, 'fire', (all) => all.some((l) => /^Customise fire/.test(l)))
    const asked = seen.slice(before)
    expect(asked.length, JSON.stringify(asked)).toBeGreaterThan(1)
    expect(asked.length, JSON.stringify(asked)).toBeLessThanOrEqual(6)
  })

  for (const plan of [null, 'free']) {
    test(`Free and signed out (${plan || 'signed out'}): no emoji or flag cell, and no locked set is asked for`, async ({ page }) => {
      watch(page, 'a viewer below Pro who searches for fire and a country')
      const seen = searches(page)
      await open(page, plan)
      const before = seen.length
      for (const word of ['fire', 'australia']) {
        await field(page).fill(word)
        await expect(field(page)).toHaveValue(word)
        await page.waitForTimeout(1200)
        const all = await labels(page)
        expect(all.filter((l) => EMOJI_LABELS.test(l) || FLAG_LABELS.test(l)), `${word}: ${all.slice(0, 12).join(' | ')}`).toEqual([])
      }
      // The count of locked matches names packs outside the source lists too; only source requests are checked.
      const sourceRequests = seen.slice(before).filter((s) => s.prefixes.length > 0 && s.prefixes.every((p) => SOURCE_PACKS.has(p)))
      expect(sourceRequests.length, 'the multi-weight request was sent').toBeGreaterThan(0)
      const named = sourceRequests.flatMap((s) => s.prefixes).filter((p) => LOCKED_SETS.includes(p))
      expect(named, 'a locked set was named in a /search').toEqual([])
    })
  }
})
