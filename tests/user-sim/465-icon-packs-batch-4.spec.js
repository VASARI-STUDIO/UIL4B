// MAJESTICONS, MAGE ICONS, AKAR ICONS, GRAVITY UI, ANT DESIGN, TDESIGN, IONICONS AND HUGEICONS: EIGHT MORE FREE PACKS.
//
// What a visitor can see and reach in /create/icons:
//   - Each of the eight prefixes is in the pack menu under its name, and a free account opens it (390 and 1440).
//   - The footer credits the pack on screen with its name and licence (MIT or Apache 2.0).
//   - Signed out, each sits behind the free-account wall and nothing is fetched for it.
//   - Regular lists the pack's line glyphs only: a fill, filled, two-tone or sharp twin is not in it.
//
// Everything is answered by the Iconify fixture (tests/user-sim/iconify-stub.js); each fixture lists 20 names,
// and `shown` is how many of them are Regular-weight names.
//
// MUTATIONS (each to be seen red, then the source restored byte for byte):
//   - set 'ion' to tier 'paid' in iconPackTiers.js → the free-account test fails;
//   - delete the ant-design line in iconRegularRules.js → the shown count and the Regular test fail;
//   - delete a pack from PACK_MENU in IconLibrary.jsx → the menu assertion fails for that pack.
import { test, expect } from './base.js'
import { chooseMenuOption, go, signIn, watch } from './helpers.js'
import { ICONIFY_HOSTS, isLiveIconify } from './iconify-stub.js'

const LIVE = 'UIL4B_LIVE_ICONIFY is set: the live catalogue is not the fixture, so nothing here is measurable'
const WIDTHS = [1440, 390]
const PACKS = [
  { prefix: 'majesticons', label: 'Majesticons', credit: 'Majesticons', licence: 'MIT', shown: 16, sample: 'home-line', twin: /^home$/ },
  { prefix: 'mage', label: 'Mage Icons', credit: 'Mage Icons', licence: 'Apache 2.0', shown: 16, sample: 'home', twin: /-fill$/ },
  { prefix: 'akar-icons', label: 'Akar Icons', credit: 'Akar Icons', licence: 'MIT', shown: 20, sample: 'home', twin: /-fill$/ },
  { prefix: 'gravity-ui', label: 'Gravity UI', credit: 'Gravity UI Icons', licence: 'MIT', shown: 17, sample: 'house', twin: /-fill$/ },
  { prefix: 'ant-design', label: 'Ant Design', credit: 'Ant Design Icons', licence: 'MIT', shown: 15, sample: 'home-outlined', twin: /-(?:filled|twotone)$/ },
  { prefix: 'tdesign', label: 'TDesign', credit: 'TDesign Icons', licence: 'MIT', shown: 16, sample: 'home', twin: /-filled$/ },
  { prefix: 'ion', label: 'Ionicons', credit: 'Ionicons', licence: 'MIT', shown: 13, sample: 'home-outline', twin: /-sharp$/ },
  { prefix: 'hugeicons', label: 'Hugeicons', credit: 'Hugeicons (free, Stroke Rounded)', licence: 'MIT', shown: 20, sample: 'home-01', twin: /-(?:solid|bulk|duotone)/ },
]

test.beforeEach(() => { test.skip(isLiveIconify(), LIVE) })

/** Every Iconify URL this page asks for, decoded so a name can be matched in it. */
function iconifyUrls(page) {
  const urls = []
  page.on('request', (r) => {
    try {
      if (ICONIFY_HOSTS.includes(new URL(r.url()).hostname)) urls.push(decodeURIComponent(r.url()))
    } catch { /* not a URL we can read */ }
  })
  return urls
}

/** Every icon name the page has put in the grid, in order. */
const cellNames = (page) => page.locator('.ig .ic:not(.ig-skel) .ic-name').allTextContents()

/** Choose a pack from the menu, through the Filters sheet on a phone. */
async function pickPack(page, pack) {
  const filters = page.getByRole('button', { name: /^Filters(?: \d+)?$/ })
  const sheet = page.getByRole('dialog', { name: 'Filters' })
  const inSheet = await filters.isVisible()
  if (inSheet) {
    await filters.click()
    await expect(sheet).toBeVisible()
  }
  await chooseMenuOption(page, page.getByRole('button', { name: 'Icon pack' }), pack)
  if (inSheet) {
    await sheet.getByRole('button', { name: 'Done', exact: true }).click()
    await expect(sheet).toBeHidden()
  }
}

/** Wait for a pack's own listing: the announced count reads "N icons". */
async function packListed(page, title, count) {
  await expect(page.locator('#ig-result-count'), `${title} lists ${count} icons`).toHaveText(`${Number(count).toLocaleString('en-US')} icons`, { timeout: 15000 })
}

/** Every glyph in the grid has drawn, and there are `count` of them (a sprite symbol with content, or a loaded image). */
async function allGlyphsDrawn(page, count) {
  await expect.poll(() => page.locator('.ig .ic:not(.ig-skel) :is(img, svg.ig-sym)').evaluateAll((arts) => {
    const symbols = new Map([...document.querySelectorAll('#ig-sprite symbol')].map((s) => [s.id, s]))
    const drawn = (el) => {
      if (el.tagName.toLowerCase() === 'img') return el.complete && el.naturalWidth > 0
      const href = el.querySelector('use')?.getAttribute('href') || ''
      return href.startsWith('#') && !!symbols.get(href.slice(1))?.firstElementChild
    }
    return arts.length > 0 && arts.every(drawn) ? arts.length : -arts.length
  }), { timeout: 15000 }).toBe(count)
}

async function openLibrary(page, width, who, signedIn) {
  watch(page, who)
  await page.setViewportSize({ width, height: width < 600 ? 844 : 900 })
  if (signedIn) await signIn(page, { plan: signedIn })
  await go(page, '/create/icons')
  await expect(page.locator('.ic').first()).toBeVisible({ timeout: 20000 })
}

for (const width of WIDTHS) {
  test.describe(`at ${width}px`, () => {
    test('a free account finds each batch 4 pack in the menu, opens it, and sees it credited', async ({ page }) => {
      const urls = iconifyUrls(page)
      await openLibrary(page, width, 'designer on the free plan opening the batch 4 packs', 'free')

      const filters = page.getByRole('button', { name: /^Filters(?: \d+)?$/ })
      if (await filters.isVisible()) await filters.click()
      await page.getByRole('button', { name: 'Icon pack' }).click()
      const list = page.locator('.menu-select-list[role="listbox"]')
      for (const p of PACKS) {
        const option = list.locator(`[role="option"][data-value="${p.prefix}"]`)
        await expect(option).toContainText(p.label)
        await expect(option, `${p.label} is free tier, so no Pro mark`).not.toContainText(/pro/i)
      }
      await page.keyboard.press('Escape')
      if (await filters.isVisible()) {
        const sheet = page.getByRole('dialog', { name: 'Filters' })
        if (await sheet.isVisible()) await sheet.getByRole('button', { name: 'Done', exact: true }).click()
      }

      for (const p of PACKS) {
        await pickPack(page, p.prefix)
        await expect.poll(() => urls.some((u) => u.includes(`/${p.prefix}.json?icons=`)), { message: `${p.label} glyphs came from the batch endpoint`, timeout: 15000 }).toBe(true)
        await expect.poll(() => cellNames(page), { message: `${p.label} lists ${p.sample}`, timeout: 15000 }).toContain(p.sample)
        await packListed(page, p.label, p.shown)
        await allGlyphsDrawn(page, p.shown)
        await expect(page.locator('.ig-gate')).toHaveCount(0)
        const credit = page.locator('.sp-footer-notice-list')
        await expect(credit).toContainText(`${p.credit} (${p.licence})`)
        await expect(credit.getByRole('link', { name: p.credit, exact: true })).toHaveAttribute('href', /^https:\/\//)
        expect((await cellNames(page)).filter((n) => p.twin.test(n)), `${p.label}: no alternate-weight twin in Regular`).toEqual([])
      }
    })

    test('signed out, each batch 4 pack asks for a free account and fetches nothing', async ({ page }) => {
      await openLibrary(page, width, 'visitor who has not signed in', null)
      await page.waitForTimeout(1000)
      const after = iconifyUrls(page)
      for (const p of PACKS) {
        await pickPack(page, p.prefix)
        await expect(page.locator('.ig-gate')).toContainText(`${p.label} needs a free account`)
      }
      expect(after, `choosing a gated pack made ${after.length} request(s)`).toEqual([])
    })
  })
}
