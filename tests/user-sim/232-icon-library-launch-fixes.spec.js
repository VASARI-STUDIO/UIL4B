// ICON LIBRARY: FOUR SMALL PROMISES THAT HAVE TO KEEP HOLDING.
//
//   1. There is no Emoji group chip. The Emoji tab owns emoji; the sets stay in the pack menu.
//   2. Try again after a failed search sends one /search request. Typing after a failure
//      answers from the built-in set without asking, but Try again is the visitor asking on purpose.
//   3. A saved custom icon is cleaned with the allow-list sanitiser when it opens, so a saved
//      <animate> or <foreignObject> never reaches the customiser's stage.
//   4. On a phone the Filters badge counts every facet that is set, and Clear all empties it.
//
// MUTATIONS (each turns its test red):
//   - put `emoji: { label: 'Emoji', packs: [...] }` back in ICON_GROUPS / GROUP_ORDER -> test 1.
//   - drop `&& !manualRetry` from the cdnOk check in doSearch -> test 2 (no request goes out).
//   - build localBase for a saved icon from the raw svg again -> test 3.
//   - drop the style from the badge count (IconLibrary.jsx) -> test 4 (the badge reads the wrong number).
import { test, expect } from './base.js'
import { chooseMenuOption, go, signIn, watch, chooseIconPack, openPackList, chooseIconFacet } from './helpers.js'
import { ICONIFY_HOSTS, ICONIFY_STUB_HEADER, REFUSED_VALUE, isLiveIconify } from './iconify-stub.js'

const LIVE = 'the live API decides what it serves; this spec pins the refused shape'
const REFUSED = 'visitor whose icon catalogue is refused'

test('the Type options are Any type, Brands, Flags and Animated, with no Emoji option, and the emoji sets stay in the pack menu', async ({ page }) => {
  watch(page, 'a designer looking for the icon type options')
  await page.setViewportSize({ width: 1440, height: 900 })
  await signIn(page, { plan: 'pro' })
  await go(page, '/create/icons')
  await expect(page.locator('.ibub')).toBeVisible({ timeout: 20_000 })
  await page.locator('.ibub').getByRole('button', { name: /^Type\b/ }).click()
  const types = page.getByRole('listbox', { name: 'Type' })
  await expect(types).toBeVisible()
  const names = await types.getByRole('option').locator('.ibub-row-l').allTextContents()
  expect(names.map((n) => n.trim()), 'PRESENCE: Any type first, then Brands, Flags and Animated').toEqual(['Any type', 'Brands', 'Flags', 'Animated'])
  await expect(types.getByRole('option', { name: /^Emoji/ })).toHaveCount(0)
  await page.keyboard.press('Escape')

  const list = await openPackList(page)
  for (const [pack, label] of [['twemoji', 'Twemoji'], ['noto', 'Noto'], ['openmoji', 'OpenMoji']]) {
    await expect(list.getByRole('option', { name: new RegExp('^' + label, 'i') }), `${pack} is in the pack menu`).toHaveCount(1)
  }
})

test('Try again after a failed search repeats the search once, with no burst', async ({ page }) => {
  test.skip(isLiveIconify(), LIVE)
  watch(page, REFUSED)
  const headers = { [ICONIFY_STUB_HEADER]: REFUSED_VALUE, 'access-control-allow-origin': '*' }
  const isSearch = (u) => ICONIFY_HOSTS.includes(u.hostname) && u.pathname === '/search'
  // The count of matches in locked sets is a second /search that names only
  // those sets; it is not the visitor's search and is not counted here.
  const isCountProbe = (u) => !(u.searchParams.get('prefixes') || '').split(',').includes('lucide')
  let searches = 0
  let refusing = true
  await page.route(isSearch, (route) => {
    if (isCountProbe(new URL(route.request().url()))) return route.fallback()
    searches += 1
    if (!refusing) return route.fallback()
    return route.fulfill({ status: 503, contentType: 'text/plain', headers, body: 'Service Unavailable' })
  })
  await page.setViewportSize({ width: 1440, height: 900 })
  await go(page, '/create/icons')
  await expect(page.locator('.ig .ic').first()).toBeVisible({ timeout: 20_000 })

  await page.locator('.lbry-search input').first().fill('arrow')
  const notice = page.getByRole('status').filter({ hasText: /Couldn.t reach the icon service/ })
  await expect(notice).toBeVisible({ timeout: 20_000 })
  const afterFailure = searches
  expect(afterFailure, 'POSITIVE CONTROL: the search did go out and was refused').toBeGreaterThan(0)

  refusing = false
  await notice.getByRole('button', { name: 'Try again' }).click()
  await expect(notice).toHaveCount(0, { timeout: 20_000 })
  // The request leaves a tick after the notice clears (the cache is read first), so wait for it,
  // then wait out a second look to show it is one and not a burst.
  // One query fans out to at most three searches (its words and synonyms), so Try again repeats the first attempt's
  // fan-out exactly once, not a burst.
  expect(afterFailure, 'a search is at most three requests').toBeLessThanOrEqual(3)
  await expect.poll(() => searches - afterFailure, { message: 'Try again sent the same /search requests as the first attempt' }).toBe(afterFailure)
  await page.waitForTimeout(1500)
  expect(searches - afterFailure, 'Try again sent the first attempt\'s /search requests once').toBe(afterFailure)
})

test('a saved custom icon with <animate> and <foreignObject> opens in the customiser without them', async ({ page }) => {
  watch(page, 'a Pro designer opening a saved icon that carries script-adjacent markup')
  await page.setViewportSize({ width: 1440, height: 900 })
  await signIn(page, { plan: 'pro' })
  await go(page, '/create/icons')
  const dirty = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24">'
    + '<path fill="#000" d="M13 2 3 14h9l-1 8 10-12h-9z"><animate attributeName="opacity" from="0" to="1" dur="1s"/></path>'
    + '<foreignObject x="0" y="0" width="24" height="24"><div xmlns="http://www.w3.org/1999/xhtml">hello</div></foreignObject></svg>'
  const record = {
    key: 'vs-custom-icons:1:dirty', ts: 1, base: 'pasted', iteration: 1, projectId: null, name: 'Custom (pasted 1)', custom: true,
    pack: 'custom', cdn: false, size: 24, stroke: 2, absStroke: true, cap: 'round', join: 'round', isStroke: false, strokeUnit: 'px',
    color: '#000000', colored: true, svg: dirty,
  }
  await page.evaluate((list) => localStorage.setItem('vs-custom-icons', JSON.stringify(list)), [record])
  await go(page, '/create/icons')
  await expect(page.locator('.ig .ic').first()).toBeVisible({ timeout: 20_000 })
  await page.locator('.ibub button.ig-mine').click()
  await page.locator('.ig .ic', { hasText: 'Custom (pasted 1)' }).click()
  await expect(page.locator('.ied-ground')).toBeVisible({ timeout: 20_000 })
  // Everything the stage draws: the inline host's markup and any image it shows as a data: URI.
  const drawn = async () => page.locator('.ied-ground').evaluate((el) => (
    el.innerHTML + [...el.querySelectorAll('img')].map((i) => decodeURIComponent(i.getAttribute('src') || '')).join('\n')
  ))
  await expect.poll(async () => /<path/i.test(await drawn()), { message: 'POSITIVE CONTROL: the icon is drawn' }).toBe(true)
  const markup = await drawn()
  expect(markup).not.toMatch(/<animate/i)
  expect(markup).not.toMatch(/foreignObject/i)
})

test('on a phone the Filters badge counts what is set inside the sheet and clears with it', async ({ page }) => {
  watch(page, 'someone who chose Bold and then a pack')
  await page.setViewportSize({ width: 390, height: 844 })
  await signIn(page, { plan: 'pro' })
  await go(page, '/create/icons')
  await expect(page.locator('.ig .ic').first()).toBeVisible({ timeout: 20_000 })
  const count = page.locator('.ibub .ibub-badge')
  // POSITIVE CONTROL: nothing is set, so there is no badge to read.
  await expect(count, 'nothing set, no badge').toHaveCount(0)
  await chooseIconFacet(page, 'Style', 'Bold')
  await expect(count, 'Bold is one set facet').toHaveText('1')
  await chooseIconPack(page, 'ph')
  await expect(count, 'Bold and a pack are two').toHaveText('2')
  await page.locator('.ibub').getByRole('button', { name: /^Filters\b/ }).click()
  await page.getByRole('dialog', { name: /Filters/ }).getByRole('button', { name: 'Clear all' }).click()
  await page.getByRole('dialog', { name: /Filters/ }).getByRole('button', { name: /^(Done|Show)/ }).click()
  await expect(count, 'Clear all empties the badge').toHaveCount(0)
})
