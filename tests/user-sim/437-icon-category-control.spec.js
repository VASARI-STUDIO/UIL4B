// ICON LIBRARY: THE TYPE CHIP, THE STYLE CHIP'S COLOUR OPTION AND THE EDITABLE SWITCH.
//
//   1. Type lists Any type, Brands, Flags, Animated in order, one selected, and the keyboard selects.
//   2. The Style chip carries Any style, Filled, Bold, Duotone and Colour; Colour is a style and Type goes back to Any type.
//   3. Nothing scrolls sideways at 1440, 768, 390 and 360, whichever type is chosen.
//   4. Colour holds no Simple Icons; Brands and Flags narrow the result.
//   5. Editable only draws the line packs, with no editable mark on the cells.
//   6. Signed out, Brands, Flags and Animated carry the lock; the Editable switch does not; Animated asks Iconify for nothing.
//   7. Each scope says its own thing when nothing matches.
//   8. ?category= and ?style= load the state, a bad value loads the default, and changing scope replaces history.
//   9. The chips are still under both reduced-motion forms.
//  10. The toolbar keeps its row at 1440 and 1024.
//  NOT COVERED HERE: the animated in-view loop with a /api/ai?animatedIcons fixture. Its pure halves are in
//  tests/unit/animated-frame.test.js and tests/unit/loop-clock.test.js.
//
// Artwork is served from the Iconify fixture (tests/user-sim/iconify-stub.js).
import { test, expect } from './base.js'
import { go, signIn, watch, chooseIconFacet } from './helpers.js'
import { chooseEditable } from './icon-category.js'
import { ANIMATED_PACKS } from '../../src/data/iconPackTiers.js'

const REAL_CELL = '.ig .ic:not(.ig-skel)'
const TYPES = ['Any type', 'Brands', 'Flags', 'Animated']

async function open(page, { width = 1440, plan = 'pro', path = '/create/icons' } = {}) {
  await page.setViewportSize({ width, height: 900 })
  if (plan) await signIn(page, { plan })
  await go(page, path)
  await expect(page.locator(REAL_CELL).first()).toBeVisible({ timeout: 20000 })
  await expect(page.locator('.ibub')).toBeVisible({ timeout: 20000 })
  await page.evaluate(() => document.fonts.ready)
}
const chip = (page, name) => page.locator('.ibub').getByRole('button', { name: new RegExp(`^${name}\\b`) })
const packsShown = (page) => page.evaluate((sel) => [...new Set([...document.querySelectorAll(sel)]
  .map((c) => c.getAttribute('aria-label').replace(/^Customise /, '').split(', ')[1]))], REAL_CELL)

// MUTATION: reorder or drop an entry in typeOptions (IconLibrary.jsx) -> the order check; mark none selected -> the selected check.
test('Type lists four options in order, Any type selected, and the keyboard selects', async ({ page }) => {
  watch(page, 'a keyboard user choosing an icon type')
  await open(page)
  await chip(page, 'Type').click()
  const list = page.getByRole('listbox', { name: 'Type' })
  await expect(list.getByRole('option')).toHaveText(TYPES.map((t) => new RegExp(`^${t}`)))
  await expect(list.getByRole('option', { selected: true })).toHaveText(/^Any type/)
  await page.keyboard.press('Escape')
  // The first list must be gone before the keyboard reopens it; otherwise the lookup below can land on
  // the closing list and Enter selects an option that is being unmounted.
  await expect(list).toHaveCount(0)

  // MUTATION: render the options as <div onClick> instead of <button> -> they take no focus and Enter does nothing.
  await chip(page, 'Type').focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('listbox', { name: 'Type' })).toBeVisible()
  const flags = page.getByRole('listbox', { name: 'Type' }).getByRole('option', { name: /^Flags/ })
  await flags.focus()
  await page.keyboard.press('Enter')
  await expect(page.locator('.ibub-status')).toBeVisible()
  await expect(chip(page, 'Type')).toContainText('Flags')
})

// MUTATION: drop the Colour entry from styleOptions -> the option list below is short.
test('Colour is a Style option, and a Type narrows it without losing the scope', async ({ page }) => {
  watch(page, 'a designer moving between icon styles')
  await open(page)
  await chip(page, 'Style').click()
  await expect(page.getByRole('listbox', { name: 'Style' }).getByRole('option')).toHaveText([/^Any style/, /^Filled/, /^Bold/, /^Duotone/, /^Colour/])
  await page.keyboard.press('Escape')
  await chooseIconFacet(page, 'Style', 'Colour')
  await expect(chip(page, 'Style')).toContainText('Colour')
  await expect(chip(page, 'Type')).not.toContainText(/Brands|Flags|Animated/)
  // Flags is a kind of coloured icon: the scope stays coloured, so the Style chip hands the naming to Type.
  await chooseIconFacet(page, 'Type', 'Flags')
  await expect(chip(page, 'Type')).toContainText('Flags')
  await expect(page.locator('.ibub-status')).toBeVisible()
  // Choosing Colour again from Flags keeps Flags rather than widening it.
  await chooseIconFacet(page, 'Style', 'Colour')
  await expect(chip(page, 'Type')).toContainText('Flags')
})

for (const width of [1440, 768, 390, 360]) {
  // MUTATION: drop `min-width:0` from the bubble toolbar's chips in icon-emoji-library.css -> the toolbar is wider than its box.
  test(`${width}: no type or switch makes the toolbar scroll sideways`, async ({ page }) => {
    watch(page, 'someone browsing icon types on a small screen')
    await open(page, { width })
    const check = async (what) => {
      const over = await page.evaluate(() => ['.ibub', 'html'].map((sel) => {
        const el = document.querySelector(sel)
        return [sel, el ? el.scrollWidth - el.clientWidth : 0]
      }))
      for (const [sel, extra] of over) expect(extra, `${sel} scrolls sideways in ${what} at ${width}`).toBeLessThanOrEqual(0)
    }
    for (const name of TYPES.slice(1)) {
      await chooseIconFacet(page, 'Type', name)
      await check(name)
    }
    await chooseEditable(page)
    await check('Editable')
  })
}

// MUTATION: drop simple-icons from the Colour exclusion in ICON_GROUPS -> a Simple Icons cell appears in Colour.
test('Colour holds no Simple Icons, and Flags narrows it', async ({ page }) => {
  watch(page, 'someone browsing coloured icons')
  await open(page)
  // Positive control: the mixed view does show Simple Icons, so its absence in Colour means something.
  // A cross-pack search folds one drawing from several packs into one tile, so the control uses a name Simple Icons has beside other packs' arrows.
  await page.getByRole('searchbox', { name: /search icons/i }).fill('arrow')
  await expect.poll(async () => (await packsShown(page)).join('|'), { timeout: 20000 }).toMatch(/Simple Icons/)
  await page.getByRole('searchbox', { name: /search icons/i }).fill('github')
  await chooseIconFacet(page, 'Style', 'Colour')
  await expect.poll(async () => { const p = await packsShown(page); return p.length > 0 && !p.includes('Simple Icons') }, { timeout: 20000 }).toBe(true)
  const coloured = await packsShown(page)
  await chooseIconFacet(page, 'Type', 'Flags')
  await expect.poll(async () => (await packsShown(page)).length, { timeout: 20000 }).toBeLessThanOrEqual(4)
  const flags = await packsShown(page)
  expect(flags.every((p) => coloured.includes(p)) || flags.length === 0, 'Flags is a subset of Colour').toBe(true)
})

// MUTATION: let the Editable switch keep the whole pack list -> a non-stroke pack shows up here.
test('Editable only draws line packs, and the cells carry no editable mark', async ({ page }) => {
  watch(page, 'someone browsing editable icons')
  await open(page)
  await chooseEditable(page)
  await expect(page.locator(REAL_CELL).first()).toBeVisible({ timeout: 20000 })
  await expect.poll(async () => {
    const packs = await packsShown(page)
    return packs.length > 0 && packs.every((p) => ['Lucide', 'Tabler', 'Iconoir', 'Heroicons'].includes(p))
  }, { timeout: 20000, message: 'a pack other than the four editable ones is showing' }).toBe(true)
  await expect(page.locator('.ic-edit')).toHaveCount(0)
})

// MUTATION: drop the lock from a Type option (lockOf in IconLibrary.jsx) -> no badge; fetch animated sets for a signed-out user -> a request.
test('signed out: Brands, Flags and Animated are locked, Editable is not, and Animated asks Iconify for nothing', async ({ page }) => {
  watch(page, 'a signed-out visitor trying the icon types')
  const asked = []
  page.on('request', (r) => { if (/^https:\/\/api\.iconify\.design\//.test(r.url())) asked.push(r.url()) })
  await open(page, { plan: null })
  await chip(page, 'Type').click()
  const options = page.getByRole('listbox', { name: 'Type' }).getByRole('option')
  await expect(options.nth(0)).toHaveText(/^Any type$/)
  for (const i of [1, 2, 3]) await expect(options.nth(i), `${TYPES[i]} carries a lock`).toHaveText(/(Pro|Log in)$/)
  await page.keyboard.press('Escape')
  await chip(page, 'Style').click()
  await expect(page.getByRole('switch', { name: 'Editable only' })).toBeVisible()
  await expect(page.getByRole('switch', { name: 'Editable only' })).not.toContainText(/Pro|Log in/)
  await page.keyboard.press('Escape')
  const before = asked.length
  await chooseIconFacet(page, 'Type', 'Animated')
  await page.waitForTimeout(1500)
  const prefixes = new RegExp(`api\\.iconify\\.design/(${ANIMATED_PACKS.join('|')})[./:]`)
  expect(asked.slice(before).filter((u) => prefixes.test(u)), 'no Iconify fetch for an animated set').toEqual([])
})

// MUTATION: reuse one empty sentence for every scope (CATEGORY_EMPTY in IconLibrary.jsx) -> the wording below.
test('each scope says its own thing when nothing matches', async ({ page }) => {
  watch(page, 'someone searching a scope for something that is not there')
  await open(page)
  await page.getByRole('searchbox', { name: /search icons/i }).fill('zzqxjw')
  await chooseIconFacet(page, 'Type', 'Flags')
  await expect(page.getByText(/No coloured icons match “zzqxjw”/), 'Flags empty copy').toBeVisible({ timeout: 20000 })
  await chooseIconFacet(page, 'Type', 'Animated')
  await expect(page.getByText(/No animated icons match “zzqxjw”/), 'Animated empty copy').toBeVisible({ timeout: 20000 })
  await chooseIconFacet(page, 'Type', 'Any type')
  await chooseEditable(page)
  await expect(page.getByText(/No editable icons match “zzqxjw”/), 'Editable empty copy').toBeVisible({ timeout: 20000 })
})

// MUTATION: write the scope with pushState -> history.length grows; drop the param read -> the loaded state is the default.
test('?category= and ?style= load the state, a bad value loads the default, and a change replaces history', async ({ page }) => {
  watch(page, 'someone opening a shared icon library link')
  await open(page, { path: '/create/icons?category=coloured&style=flags' })
  await expect(chip(page, 'Type')).toContainText('Flags')

  const length = await page.evaluate(() => history.length)
  await chooseEditable(page)
  await expect.poll(() => new URL(page.url()).searchParams.get('category'), { timeout: 15000 }).toBe('editable')
  await chooseIconFacet(page, 'Type', 'Any type')
  await expect.poll(() => new URL(page.url()).searchParams.get('category'), { timeout: 15000 }).toBeNull()
  expect(await page.evaluate(() => history.length), 'changing scope replaces, it does not push').toBe(length)

  await go(page, '/create/icons?category=nonsense&style=nonsense')
  await expect(page.locator(REAL_CELL).first()).toBeVisible({ timeout: 20000 })
  await expect(chip(page, 'Type')).not.toContainText(/Brands|Flags|Animated/)
  await expect(chip(page, 'Style')).not.toContainText(/Bold|Filled|Duotone|Colour/)
})

// MUTATION: give the chips a transition without the data-reduced-motion / prefers-reduced-motion pair -> a visible duration.
test('the chips are still under both reduced-motion forms', async ({ page }) => {
  const CLAMP = 0.0001 // global.css clamps every transition to 0.01ms: still, to the eye
  watch(page, 'someone who asked their device for less motion')
  await open(page)
  const durations = () => page.locator('.ibub').evaluate((el) => [el, ...el.querySelectorAll('*')].flatMap((n) => {
    const cs = getComputedStyle(n); const after = getComputedStyle(n, '::after'); const before = getComputedStyle(n, '::before')
    return [cs.transitionDuration, after.transitionDuration, before.transitionDuration]
  }).flatMap((d) => d.split(',')).map((d) => parseFloat(d) || 0))
  expect(Math.max(...await durations()), 'POSITIVE CONTROL: with motion allowed the toolbar has a duration').toBeGreaterThan(0)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  expect(Math.max(...await durations()), 'prefers-reduced-motion').toBeLessThanOrEqual(CLAMP)
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await expect(page.locator('html')).toHaveAttribute('data-reduced-motion', 'false')
  await page.evaluate(() => { document.documentElement.setAttribute('data-reduced-motion', 'true') })
  expect(Math.max(...await durations()), 'data-reduced-motion="true"').toBeLessThanOrEqual(CLAMP)
})

for (const width of [1440, 1024]) {
  test(`${width}: the toolbar keeps its controls on the row (no Filters button)`, async ({ page }) => {
    watch(page, 'someone opening the icon library on a laptop')
    await open(page, { width })
    await page.waitForTimeout(800)
    await expect(page.getByRole('button', { name: /^Filters\b/ })).toHaveCount(0)
  })
}
