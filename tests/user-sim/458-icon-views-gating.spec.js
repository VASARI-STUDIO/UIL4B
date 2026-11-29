// ICON LIBRARY: WHO OPENS COLOURED, BRANDS, FLAGS AND MY ICONS, AND THE EIGHT NEWEST FREE PACKS AT 768.
//
// The tier table (src/data/iconPackTiers.js) puts every Coloured pack, brand set and flag set on Pro. So at 1440:
//   1. Signed out, Coloured / Brands / Flags show the wall "<Type> is Pro" with Log in first and "See Pro plans"
//      second, no cells, and not one Iconify request for a pack in that type.
//   2. Free, the same three show the wall "<Type> is Pro" with "See what Pro includes", no Log in, no cells, no
//      request for a pack in that type.
//   3. Pro, the same three show a grid of cells and no wall.
//   4. My icons is never walled, for anyone: the Saved icon in the store shows for all three, the free note
//      names a real number (never "Infinity"), and Pro has no note. Recently copied hides a Pro-pack icon from
//      signed-out and Free viewers and keeps it for Pro.
// At 768:
//   5. A free account finds the eight newest free packs (IconaMoon, IconPark x3, Stash, Glyphs, Lets Icons, Myna UI)
//      in the pack menu, opens each, and every cell draws; signed out, each sits behind the free-account wall.
//
// HOW TO SEE EACH FAIL (src/ unless named):
//   set 'logos' to tier 'free' in data/iconPackTiers.js                -> item 1 and 2 (Brands) fail: no wall, requests made
//   make the wall's anon test (`anonOnPro`) always false in IconLibrary -> item 1 fails: the primary is not Log in
//   make browseGroup skip its `canSee` filter                           -> items 1 and 2 fail on the request check
//   gate browseCustom by tier (refuseScope when !isPro)                  -> item 4 fails: a wall over My icons
//   drop the `!r.cdn || canSeeIcon(...)` filter in visibleRecents        -> item 4 shows the Pro icon to Free
//   set 'stash' to tier 'paid' in data/iconPackTiers.js                  -> item 5 fails: a wall for the Free account
//
// Artwork is served from the Iconify fixture (tests/user-sim/iconify-stub.js).
import { test, expect } from './base.js'
import { chooseMenuOption, go, signIn, watch } from './helpers.js'
import { ICONIFY_HOSTS, isLiveIconify } from './iconify-stub.js'

const LIVE = 'UIL4B_LIVE_ICONIFY is set: the live catalogue is not the fixture, so nothing here is measurable'
test.beforeEach(() => { test.skip(isLiveIconify(), LIVE) })

const REAL_CELL = '.ig .ic:not(.ig-skel)'
const WALL = '.ig-gate'
const PRO_PREFIXES = {
  coloured: ['logos', 'devicon', 'skill-icons', 'token-branded', 'circle-flags', 'flag', 'flagpack', 'cif', 'flat-color-icons', 'vscode-icons'],
  brands: ['logos', 'devicon', 'skill-icons', 'token-branded'],
  flags: ['circle-flags', 'flag', 'flagpack', 'cif'],
}
const VIEWS = [
  { key: 'coloured', label: 'Coloured', query: '?category=coloured' },
  { key: 'brands', label: 'Brands', query: '?category=coloured&style=brands' },
  { key: 'flags', label: 'Flags', query: '?category=coloured&style=flags' },
]
const AUDIENCES = [
  { name: 'signed out', plan: null },
  { name: 'Free', plan: 'free' },
  { name: 'Pro', plan: 'pro' },
]

/** Every prefix this page asks Iconify about: /{prefix}.json, ?prefix= and ?prefixes=. */
function iconifyPrefixes(page) {
  const seen = new Set()
  page.on('request', (r) => {
    try {
      const u = new URL(r.url())
      if (!ICONIFY_HOSTS.includes(u.hostname)) return
      const path = decodeURIComponent(u.pathname).replace(/^\//, '').replace(/\.json$/, '')
      if (path && !path.includes('/')) seen.add(path)
      for (const key of ['prefix', 'prefixes']) {
        for (const p of (u.searchParams.get(key) || '').split(',')) if (p) seen.add(p)
      }
    } catch { /* not a URL we can read */ }
  })
  return seen
}

async function openView(page, { width, plan, query = '' }) {
  await page.setViewportSize({ width, height: width < 600 ? 844 : 900 })
  if (plan) await signIn(page, { plan })
  await go(page, `/create/icons${query}`)
  await expect(page.locator('.ig-toolbar')).toBeVisible({ timeout: 20000 })
}

for (const view of VIEWS) {
  for (const who of AUDIENCES) {
    test(`1440: ${view.label} for ${who.name}`, async ({ page }) => {
      watch(page, `a ${who.name} visitor opening ${view.label} icons`)
      const prefixes = iconifyPrefixes(page)
      await openView(page, { width: 1440, plan: who.plan, query: view.query })

      if (who.plan === 'pro') {
        await expect(page.locator(REAL_CELL).first()).toBeVisible({ timeout: 20000 })
        await expect(page.locator(WALL), 'Pro is never walled').toHaveCount(0)
        return
      }

      const wall = page.locator(WALL)
      await expect(wall).toBeVisible({ timeout: 20000 })
      await expect(wall.locator('#ig-gate-h')).toHaveText(`${view.label} is Pro`)
      await expect(page.locator(REAL_CELL), 'a walled view holds no cells').toHaveCount(0)
      const plans = wall.getByRole('link', { name: 'See Pro plans' })
      if (who.plan === null) {
        await expect(wall.getByRole('button', { name: 'Log in' })).toBeVisible()
        await expect(plans).toHaveAttribute('href', '/plans')
      } else {
        await expect(wall.getByRole('button', { name: 'See what Pro includes' })).toBeVisible()
        await expect(wall.getByRole('button', { name: 'Log in' }), 'a signed-in viewer is not asked to log in').toHaveCount(0)
        await expect(plans).toHaveCount(0)
      }
      // The locked payload never reaches the browser: not one request for a pack in this view.
      await page.waitForTimeout(1000)
      const leaked = PRO_PREFIXES[view.key].filter((p) => prefixes.has(p))
      expect(leaked, `Pro packs requested by a ${who.name} visitor`).toEqual([])
    })
  }
}

// ── My icons ────────────────────────────────────────────────────────────────

const STORE = 'vs-custom-icons'
const RECENTS = 'vs-recent-icons'
const SVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M5 12h14"/></svg>'
const SAVED = { key: `${STORE}:1:mine`, ts: 1, name: 'Mine', base: 'Mine', iteration: 1, projectId: null, pack: null, cdn: false, svg: SVG, color: '', size: 24, isStroke: true, colored: false }
const RECENT_LIST = [
  { key: 'lucide:home', action: 'copy', ts: 2, cdn: true, pack: 'lucide', name: 'home' },
  { key: 'simple-icons:github', action: 'copy', ts: 1, cdn: true, pack: 'simple-icons', name: 'github' },
]

for (const who of AUDIENCES) {
  test(`1440: My icons for ${who.name}`, async ({ page }) => {
    watch(page, `a ${who.name} visitor opening My icons`)
    await page.addInitScript(({ saved, recents, storeKey, recentsKey }) => {
      localStorage.setItem(storeKey, JSON.stringify([saved]))
      localStorage.setItem(recentsKey, JSON.stringify(recents))
    }, { saved: SAVED, recents: RECENT_LIST, storeKey: STORE, recentsKey: RECENTS })
    await openView(page, { width: 1440, plan: who.plan })
    await expect(page.locator(REAL_CELL).first()).toBeVisible({ timeout: 20000 })
    await page.getByRole('button', { name: 'My icons', exact: true }).click()

    const saved = page.locator('.ig-mysec', { has: page.getByRole('heading', { name: 'Saved' }) })
    const recent = page.locator('.ig-mysec', { has: page.getByRole('heading', { name: 'Recently copied' }) })
    await expect(saved.locator('.ic')).toHaveCount(1, { timeout: 10000 })
    await expect(page.locator(WALL), 'My icons is never walled').toHaveCount(0)
    await expect(page.getByRole('button', { name: 'Add icon' }).first()).toBeVisible()

    // Recently copied: the Pro-pack icon is hidden from a viewer who cannot open that pack.
    await expect(recent.locator('.ic')).toHaveCount(who.plan === 'pro' ? 2 : 1, { timeout: 10000 })

    const hint = page.locator('.ig-custom-hint')
    if (who.plan === 'pro') {
      await expect(hint, 'Pro has no free-plan note').toHaveCount(0)
    } else {
      await expect(hint).toHaveText(/Free plan saves up to \d+ icons per project/)
      await expect(hint).not.toContainText('Infinity')
    }
  })
}

// ── The newest free packs at 768 ───────────────────────────────────────────

const NEW_PACKS = [
  { prefix: 'iconamoon', label: 'IconaMoon', sample: 'home' },
  { prefix: 'icon-park-outline', label: 'IconPark Outline', sample: 'home-two' },
  { prefix: 'icon-park-solid', label: 'IconPark Solid', sample: 'home-two' },
  { prefix: 'icon-park-twotone', label: 'IconPark Two-tone', sample: 'home-two' },
  { prefix: 'stash', label: 'Stash Icons', sample: 'home' },
  { prefix: 'glyphs', label: 'Glyphs', sample: 'home' },
  { prefix: 'lets-icons', label: 'Lets Icons', sample: 'home' },
  { prefix: 'mynaui', label: 'Myna UI Icons', sample: 'home' },
]

/**
 * Open the pack menu and choose a pack. The pack button sits on the toolbar row at 768; only where the toolbar
 * folds it into the Filters sheet (a phone) does the panel need opening first.
 */
async function pickPack(page, pack) {
  const trigger = page.getByRole('button', { name: /^Icon pack/ })
  if (!await trigger.isVisible()) {
    await page.getByRole('button', { name: /^Filters(?: \d+)?$/ }).click()
    await expect(trigger).toBeVisible()
  }
  await chooseMenuOption(page, trigger, pack)
  const done = page.getByRole('dialog', { name: 'Filters' }).getByRole('button', { name: 'Done', exact: true })
  if (await done.isVisible()) await done.click()
}

test('768: a free account opens each of the eight newest packs and every cell draws', async ({ page }) => {
  watch(page, 'a designer on the free plan opening the newest packs on a tablet')
  await openView(page, { width: 768, plan: 'free' })
  await expect(page.locator(REAL_CELL).first()).toBeVisible({ timeout: 20000 })
  for (const p of NEW_PACKS) {
    await pickPack(page, p.prefix)
    await expect.poll(() => page.locator('.ig .ic:not(.ig-skel) .ic-name').allTextContents(), { message: `${p.label} lists ${p.sample}`, timeout: 15000 }).toContain(p.sample)
    await expect(page.locator(WALL), `${p.label} is open to a free account`).toHaveCount(0)
    await expect.poll(() => page.locator('.ig .ic:not(.ig-skel) :is(img, svg.ig-sym)').evaluateAll((arts) => {
      const symbols = new Map([...document.querySelectorAll('#ig-sprite symbol')].map((s) => [s.id, s]))
      const drawn = (el) => {
        if (el.tagName.toLowerCase() === 'img') return el.complete && el.naturalWidth > 0
        const href = el.querySelector('use')?.getAttribute('href') || ''
        return href.startsWith('#') && !!symbols.get(href.slice(1))?.firstElementChild
      }
      return arts.length > 0 && arts.every(drawn)
    }), { message: `${p.label}: every glyph has drawn`, timeout: 15000 }).toBe(true)
  }
  const bar = await page.locator('.ig-toolbar').boundingBox()
  expect(bar.height, 'the toolbar stays one row at 768').toBeLessThan(120)
})

test('768: signed out, each of the eight newest packs asks for a free account', async ({ page }) => {
  watch(page, 'a signed-out visitor choosing the newest packs on a tablet')
  const prefixes = iconifyPrefixes(page)
  await openView(page, { width: 768, plan: null })
  await expect(page.locator(REAL_CELL).first()).toBeVisible({ timeout: 20000 })
  for (const p of NEW_PACKS) {
    await pickPack(page, p.prefix)
    await expect(page.locator(WALL), `${p.label} is behind the free-account wall`).toContainText(`${p.label} needs a free account`, { timeout: 10000 })
    await expect(page.locator(REAL_CELL)).toHaveCount(0)
  }
  expect(NEW_PACKS.filter((p) => prefixes.has(p.prefix)).map((p) => p.prefix), 'no request for a walled pack').toEqual([])
})
