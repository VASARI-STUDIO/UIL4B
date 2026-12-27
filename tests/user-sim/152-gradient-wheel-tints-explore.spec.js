import { openGeometry, pressableSize } from './gradient-controls.js'
// /create/gradient: the angle wheel, the stop tints, the ways into the library and
// the OKLCH presets.
//
// Each block drives the page the way a person would and reads the RESULT: the
// angle that reaches the copied CSS, the colour a stop ends up with, the modal a
// free account meets, the route a link leads to, the space a preset switches on,
// and (on a phone) the size of every new target and whether the page scrolls
// sideways. The source-text checks in tests/unit/angle-wheel.test.js and
// gradient-stop-actions.test.js cannot see any of that.
//
// MUTATION (angle): in src/utils/angleWheel.js make ArrowRight subtract; the
// keyboard test goes red. MUTATION (tints): in GradientTints.jsx apply the tint
// for a free account too; "a free account sees the ramp" goes red.
import { test, expect } from './base.js'
import { go, signIn, watch, openGradientControls, closeGradientControls, chooseMenuOption } from './helpers.js'
import { openPresets } from './tool-views.js'
import { GALLERY_GRADIENTS } from '../../api/_lib/library/gradientGallery.js'
import { GALLERY_TIER_LIMITS } from '../../src/utils/lockedPreview.js'
import { tintRampForHex } from '../../src/utils/tintRamp.js'
import { LIBRARY_GRADIENT_ROWS } from '../../src/data/gradientLibrary.js'
import { loginDialog } from './gallery-filter-helpers.js'

const ROUTE = '/create/gradient'
// An open library tile (VerticalPanelTile.jsx), never one of the locked tiles the
// gate fades in below the grid.
const OPEN_TILE = '.vpt:not(.vpt--locked):not([data-gate-fade] *)'
// Tests start from Indigo Night's angle, 160deg; the first-visit stops are
// stops #0A0F2C / #27348B / #6E6BFF.
const FIRST_ANGLE = 160

const wheelOf = (page) => page.getByRole('slider', { name: 'Gradient angle' })
const fieldOf = (page) => page.getByRole('spinbutton', { name: 'Gradient angle in degrees' })
const codeOf = (page) => page.locator('.grd-code-text')
const stopSelect = (page, n) => page.getByRole('button', { name: new RegExp(`^Select stop ${n}, #[0-9A-F]{6}$`) })
/** The colour a stop holds, read from its row's accessible name. */
const hexOf = async (page, n) => (await stopSelect(page, n).getAttribute('aria-label')).match(/#[0-9A-F]{6}/)[0]
const tintStrip = (page) => page.getByRole('group', { name: 'Tints', exact: true })
const tintPop = (page) => page.getByRole('dialog', { name: /^Tints of / })
/** What the menu key and Shift+F10 send. Headless Chromium raises no event from the key press itself. */
const menuKey = async (row) => { await row.focus(); await row.dispatchEvent('contextmenu') }
const tintsTab = (page) => page.getByRole('button', { name: /^Tints( \(Pro\))?$/ })
/** The words the pop-up uses for a stop: the role the line above the colours names. */
const paintsOf = async (page) => (await page.locator('#grd-paint-status').innerText()).replace(/^Paints /, '')

/** The angle the copied CSS carries. Null when the CSS has no linear angle. */
async function cssAngle(page) {
  const text = await codeOf(page).innerText()
  const m = text.match(/linear-gradient\((\d+)deg/)
  return m ? Number(m[1]) : null
}

async function open(page) {
  await go(page, ROUTE)
  await openGradientControls(page)
  await openGeometry(page)
  await expect(wheelOf(page)).toBeVisible()
  // A first visit opens on the first preset, angle included (Indigo Night, 160deg).
  await expect(wheelOf(page)).toHaveAttribute('aria-valuenow', String(FIRST_ANGLE))
}

test.describe('the angle wheel', () => {
  test('the arrow keys, Shift, Home, End and the Page keys move the CSS angle and wrap', async ({ page }) => {
    watch(page, 'a developer setting an angle from the keyboard')
    await open(page)
    expect(await cssAngle(page), 'the CSS starts at the wheel angle').toBe(FIRST_ANGLE)

    const wheel = wheelOf(page)
    await wheel.focus()
    const steps = [
      ['ArrowRight', 161], ['ArrowLeft', 160], ['ArrowUp', 161], ['ArrowDown', 160],
      ['Shift+ArrowRight', 175], ['Shift+ArrowLeft', 160],
      ['PageUp', 175], ['PageDown', 160],
      ['Home', 0], ['ArrowLeft', 359], // wraps below 0
      ['End', 359], ['ArrowRight', 0], // wraps above 359
      ['Shift+ArrowLeft', 345],
    ]
    for (const [key, expected] of steps) {
      await page.keyboard.press(key)
      await expect(wheel, `after ${key}`).toHaveAttribute('aria-valuenow', String(expected))
      await expect.poll(() => cssAngle(page), { message: `the CSS after ${key}` }).toBe(expected)
    }
    await expect(wheel).toHaveAttribute('aria-valuetext', '345 degrees')
  })

  test('dragging round the dial sets the angle: right is 90, down is 180, left is 270, up is 0', async ({ page }) => {
    watch(page, 'a designer dragging the angle')
    await open(page)
    // At 1440x900 the wheel sits below the fold (about y 943 to 1007), so a press
    // aimed at its box would land off screen. Bring it into view, then read the box.
    await wheelOf(page).scrollIntoViewIfNeeded()
    const box = await wheelOf(page).boundingBox()
    expect(box.y + box.height, 'the wheel is on screen before the drag').toBeLessThanOrEqual(900)
    const cx = box.x + box.width / 2
    const cy = box.y + box.height / 2
    const r = box.width / 2 - 4

    await page.mouse.move(cx, cy - r)
    await page.mouse.down()
    for (const [x, y, expected] of [[cx + r, cy, 90], [cx, cy + r, 180], [cx - r, cy, 270], [cx, cy - r, 0]]) {
      await page.mouse.move(x, y, { steps: 4 })
      await expect(wheelOf(page)).toHaveAttribute('aria-valuenow', String(expected))
      await expect.poll(() => cssAngle(page)).toBe(expected)
    }
    await page.mouse.up()

    // Released: moving the pointer no longer turns the dial.
    await page.mouse.move(cx + r, cy, { steps: 3 })
    await expect(wheelOf(page)).toHaveAttribute('aria-valuenow', '0')
  })

  test('the number field sets an exact angle, wraps out-of-range values and ignores half-typed ones', async ({ page }) => {
    watch(page, 'a developer typing an angle')
    await open(page)
    const field = fieldOf(page)
    await expect(field).toHaveValue(String(FIRST_ANGLE))

    await field.fill('45')
    await expect.poll(() => cssAngle(page)).toBe(45)
    await expect(wheelOf(page)).toHaveAttribute('aria-valuenow', '45')

    await field.fill('370') // wraps, as the wheel does
    await expect.poll(() => cssAngle(page)).toBe(10)

    await field.fill('360') // a full turn is 0, and the field and the dial agree (max 359)
    await expect.poll(() => cssAngle(page)).toBe(0)
    await expect(wheelOf(page)).toHaveAttribute('aria-valuenow', '0')
    await expect(field).toHaveAttribute('max', await wheelOf(page).getAttribute('aria-valuemax'))

    await field.fill('-10')
    await expect.poll(() => cssAngle(page)).toBe(350)

    // A half-typed value changes nothing.
    await field.fill('')
    expect(await cssAngle(page), 'an empty field leaves the angle alone').toBe(350)

    // Arrow keys in the field take the wheel's steps, so 0 wraps to 359.
    await field.fill('0')
    await expect.poll(() => cssAngle(page)).toBe(0)
    await field.press('ArrowDown')
    await expect.poll(() => cssAngle(page)).toBe(359)
    await field.press('Shift+ArrowUp')
    await expect.poll(() => cssAngle(page)).toBe(14)

    // Enter leaves the field showing the live angle, not the draft.
    await field.fill('7')
    await field.press('Enter')
    await expect(field).toHaveValue('7')
    await expect(field).not.toBeFocused()
  })

  test('on a gallery gradient the wheel is locked for a free account and raises the Pro modal', async ({ page }) => {
    watch(page, 'a free user trying to edit a gallery gradient')
    await signIn(page, { plan: 'free' })
    await go(page, `${ROUTE}?gs=FF0000-0_0000FF-100&gt=linear&ga=90&gn=Test`)
    await openGradientControls(page)
    const wheel = wheelOf(page)
    await expect(wheel).toHaveAttribute('aria-valuenow', '90')
    // POSITIVE CONTROL: this really is the locked state, else "unchanged" proves nothing.
    await expect(wheel).toHaveAttribute('aria-disabled', 'true')
    await expect(fieldOf(page)).toHaveAttribute('readonly', '')

    await wheel.focus()
    await page.keyboard.press('ArrowRight')
    await expect(page.getByRole('dialog')).toBeVisible()
    await expect(wheel).toHaveAttribute('aria-valuenow', '90')
    expect(await cssAngle(page), 'the CSS did not move').toBe(90)
  })

  test('the same gallery gradient lets a Pro account turn the wheel', async ({ page }) => {
    watch(page, 'a Pro user editing a gallery gradient')
    await signIn(page, { plan: 'pro' })
    await go(page, `${ROUTE}?gs=FF0000-0_0000FF-100&gt=linear&ga=90&gn=Test`)
    await openGradientControls(page)
    const wheel = wheelOf(page)
    await expect(wheel).toHaveAttribute('aria-valuenow', '90')
    await expect(wheel).not.toHaveAttribute('aria-disabled', 'true')
    await wheel.focus()
    await page.keyboard.press('ArrowRight')
    await expect(wheel).toHaveAttribute('aria-valuenow', '91')
  })
})

test.describe('the stop tints', () => {
  test('right-click on a stop opens eleven tints; Pro applies one and focus returns', async ({ page }) => {
    watch(page, 'a Pro designer tinting a stop')
    await signIn(page, { plan: 'pro' })
    await open(page)
    const before = await hexOf(page, 2)
    const real = tintRampForHex(before, 11)

    await stopSelect(page, 2).click({ button: 'right' })
    const pop = tintPop(page)
    await expect(pop).toBeVisible()
    const items = pop.getByRole('group', { name: 'Tints' }).getByRole('button')
    await expect(items).toHaveCount(11)
    await expect(items.first()).toHaveAccessibleName(`Apply tint 50, ${real[0].hex.toUpperCase()}`)

    await items.nth(8).click() // 800
    await expect(pop).toBeHidden()
    const after = await hexOf(page, 2)
    expect(after, 'the stop took the tint').toBe(real[8].hex.toUpperCase())
    expect(after).not.toBe(before)
    await expect.poll(() => codeOf(page).innerText()).toContain(after)
  })

  test('the menu key on a stop opens the same strip for the keyboard, the arrows and End move along it and Escape returns focus', async ({ page }) => {
    watch(page, 'a Pro designer using the keyboard')
    await signIn(page, { plan: 'pro' })
    await open(page)

    const row = stopSelect(page, 1)
    await menuKey(row)
    const pop = tintPop(page)
    await expect(pop).toBeVisible()
    const items = pop.getByRole('group', { name: 'Tints' }).getByRole('button')
    const start = await items.evaluateAll((els) => els.findIndex((el) => el === document.activeElement))
    expect(start, 'focus lands on a tint').toBeGreaterThanOrEqual(0)

    await page.keyboard.press('Home')
    await expect(items.first()).toBeFocused()
    await page.keyboard.press('ArrowRight')
    await expect(items.nth(1)).toBeFocused()
    await page.keyboard.press('End')
    await expect(items.last()).toBeFocused()

    await page.keyboard.press('Escape')
    await expect(pop).toBeHidden()
    await expect(row).toBeFocused()
  })

  test('the Tints tab is labelled, shows the strip on the keyboard and Colours puts the colours back', async ({ page }) => {
    watch(page, 'a Pro designer opening and closing tints')
    await signIn(page, { plan: 'pro' })
    await open(page)

    const tab = tintsTab(page)
    await expect(tab).toHaveText('Tints')
    await expect(tab).toHaveAttribute('aria-pressed', 'false')
    await expect(tintStrip(page)).toHaveCount(0)
    await tab.focus()
    await page.keyboard.press('Enter')
    await expect(tab).toHaveAttribute('aria-pressed', 'true')
    await expect(tintStrip(page).getByRole('button')).toHaveCount(11)
    await page.getByRole('button', { name: 'Colours', exact: true }).click()
    await expect(tintStrip(page)).toHaveCount(0)
    await expect(tab).toHaveAttribute('aria-pressed', 'false')
  })

  test('Tab leaves the pop-up and closes it, with focus on a real control and not lost off the page', async ({ page }) => {
    watch(page, 'a Pro designer tabbing out of the tints')
    await signIn(page, { plan: 'pro' })
    await open(page)

    await menuKey(stopSelect(page, 1))
    await expect(tintPop(page)).toBeVisible()

    await page.keyboard.press('Tab')
    await expect(tintPop(page)).toBeHidden()
    const tag = await page.evaluate(() => document.activeElement?.tagName)
    expect(tag, 'focus fell off the page').not.toBe('BODY')
  })

  test('a free account sees the ramp, and pressing a tint raises the Pro modal and leaves the stop alone', async ({ page }) => {
    watch(page, 'a free designer meeting the Tints gate')
    await signIn(page, { plan: 'free' })
    await open(page)
    const before = await hexOf(page, 1)

    const tab = tintsTab(page)
    await expect(tab).toHaveAccessibleName('Tints (Pro)')
    await expect(tab).toContainText('Pro')
    await tab.click()
    const items = tintStrip(page).getByRole('button')
    await expect(items).toHaveCount(11)
    await expect(items.first()).toHaveAccessibleName(/^Tint 50 \(Pro\)/)
    await expect(page.getByRole('button', { name: 'See what Pro adds', exact: true })).toBeVisible()

    await items.nth(4).focus()
    await page.keyboard.press('Enter')
    const modal = page.getByRole('dialog', { name: 'Use this tint in your gradient' })
    await expect(modal).toBeVisible()
    await expect(modal, 'the modal leads with tints').toContainText('Eleven tints')
    await expect(modal, 'and drops the unrelated bullets').not.toContainText('Unlimited saved projects')
    expect(await hexOf(page, 1), 'a free account does not get the tint').toBe(before)
  })

  // The ramp's codes are the Pro value. MUTATION: in GradientTints.jsx give a free
  // account the title or the Pro name; this goes red.
  test('a free account\'s tint strip and pop-up hold none of the real tint codes, in text, names or markup', async ({ page }) => {
    watch(page, 'a free designer reading the locked tints')
    await signIn(page, { plan: 'free' })
    await open(page)
    await stopSelect(page, 1).click()
    const stop = await hexOf(page, 1)
    const real = tintRampForHex(stop, 11).map((t) => t.hex.toUpperCase())
    expect(new Set(real).size, 'POSITIVE CONTROL: eleven distinct real tints to look for').toBe(11)

    const check = async (box, where) => {
      const read = await box.evaluate((el) => ({ html: el.outerHTML.toUpperCase(), text: el.textContent.toUpperCase() }))
      for (const hex of real) {
        // The chip paints its colour as rgb(), so its code never reaches the markup either.
        expect(read.html, `${hex} is in the locked ${where} markup`).not.toContain(hex)
        expect(read.text, `${hex} is readable in the locked ${where}`).not.toContain(hex)
      }
      const names = await box.locator('.grd-tn button').evaluateAll((els) => els.map((el) => el.getAttribute('aria-label')))
      expect(names, `eleven tints in the ${where}`).toHaveLength(11)
      expect(names.every((n) => /^Tint \d+ \(Pro\)(, in use)?$/.test(n)), `names: ${names}`).toBe(true)
    }
    await stopSelect(page, 1).click({ button: 'right' })
    await check(tintPop(page), 'pop-up')
    await page.keyboard.press('Escape')
    await tintsTab(page).click()
    await check(page.locator('.grd-paint-sec'), 'tab')
  })

  test('a Pro account reads the real tint codes on the same strip', async ({ page }) => {
    watch(page, 'a Pro designer reading the tints')
    await signIn(page, { plan: 'pro' })
    await open(page)
    await stopSelect(page, 1).click()
    const real = tintRampForHex(await hexOf(page, 1), 11)

    await tintsTab(page).click()
    const items = tintStrip(page).getByRole('button')
    await expect(items).toHaveCount(11)
    expect(await items.evaluateAll((els) => els.map((el) => el.title)), 'each tint is titled with its number and code').toEqual(real.map((t) => `${t.label}, ${t.hex.toUpperCase()}`))
    await expect(page.getByRole('button', { name: 'See what Pro adds' }), 'no upsell on a Pro account').toHaveCount(0)
  })

  test('right-click on a free account also shows the locked ramp, and a press outside closes it', async ({ page }) => {
    watch(page, 'a free designer right-clicking a stop')
    await signIn(page, { plan: 'free' })
    await open(page)
    await stopSelect(page, 3).click()
    const name = await paintsOf(page)
    await stopSelect(page, 3).click({ button: 'right' })
    const pop = page.getByRole('dialog', { name: `Tints of ${name}`, exact: true })
    await expect(pop).toBeVisible()
    await expect(pop.getByRole('button', { name: 'See what Pro adds', exact: true })).toBeVisible()
    await page.mouse.click(5, 300)
    await expect(pop).toBeHidden()
  })
})

// The moods a signed-out visitor's open rows carry, in the page's chip order, and
// one colour only withheld rows carry (none of the open rows has it).
const EXPLORE_MOODS = ['warm', 'cool', 'dark', 'light', 'pastel', 'vivid']
const ANON_ROWS = GALLERY_GRADIENTS.slice(0, GALLERY_TIER_LIMITS.anonymous)
const ANON_MOODS = EXPLORE_MOODS.filter((m) => ANON_ROWS.some((g) => g.tags.includes(m)))
const OPEN_HEX = new Set(ANON_ROWS.flatMap((g) => g.stops.map((st) => st.color.toUpperCase())))
const WITHHELD_HEX = GALLERY_GRADIENTS.slice(GALLERY_TIER_LIMITS.anonymous).flatMap((g) => g.stops.map((st) => st.color.toUpperCase())).find((h) => /^#[0-9A-F]{6}$/.test(h) && !OPEN_HEX.has(h))

test.describe('the ways into the library under the presets', () => {
  const moodChips = (list) => list.getByRole('link', { name: / gradients in the library$/ })
  const cap = (m) => `${m[0].toUpperCase()}${m.slice(1)}`

  test('the presets end with Browse by mood: a signed-out visitor sees a chip for each mood they can open, and All gradients opens the library', async ({ page }) => {
    watch(page, 'a designer looking for more gradients')
    await go(page, ROUTE)
    await openGradientControls(page)
    const list = await openPresets(page)
    const mood = list.getByRole('heading', { name: 'Browse by mood' })
    await expect(mood).toBeVisible()
    const tileTop = await list.locator('.grd-ps-tile').first().evaluate((el) => el.getBoundingClientRect().top)
    expect(tileTop, 'the presets sit above the moods').toBeLessThan(await mood.evaluate((el) => el.getBoundingClientRect().top))
    expect(await mood.evaluate((el) => parseFloat(getComputedStyle(el).fontSize)), 'the moods heading is no bigger than the presets heading').toBeLessThanOrEqual(
      await list.getByRole('heading', { name: 'Presets' }).evaluate((el) => parseFloat(getComputedStyle(el).fontSize)))

    // Signed out, the library opens only its first GALLERY_TIER_LIMITS.anonymous
    // rows, so only the moods those rows carry get a chip, in the page's mood order.
    // The expected chips are read off that data, not typed.
    const chips = moodChips(list)
    await expect(chips).toHaveText(ANON_MOODS.map(cap))
    const hrefs = await chips.evaluateAll((els) => els.map((el) => el.getAttribute('href')))
    expect(hrefs).toEqual(ANON_MOODS.map((m) => `/discover/gradients?mood=${m}`))
    // The chips are words only: no withheld row's colour reaches them.
    expect(WITHHELD_HEX, 'a withheld row carries a colour no open row has, so the next check is not vacuous').toBeTruthy()
    const markup = (await chips.evaluateAll((els) => els.map((el) => el.outerHTML).join(''))).toUpperCase()
    expect(markup).not.toContain(WITHHELD_HEX.toUpperCase())
    expect(markup, 'no painted swatch in a chip').not.toMatch(/GRADIENT\(|RGB\(/)

    const link = list.getByRole('link', { name: 'Browse all gradients' })
    await expect(link).toHaveAttribute('href', '/discover/gradients')
    await expect(link).toHaveText('All gradients')
    await link.click()
    await expect(page).toHaveURL(/\/discover\/gradients$/)
  })

  test('a mood chip lands on the library already filtered to that mood', async ({ page }) => {
    watch(page, 'a designer following a mood chip')
    await go(page, ROUTE)
    await openGradientControls(page)
    // Light, because a signed-out visitor is shown only the first rows of the
    // library (GALLERY_TIER_LIMITS.anonymous of them) and only some of those are
    // tagged light. The expected tiles are read off that data, not typed.
    const shown = GALLERY_GRADIENTS.slice(0, GALLERY_TIER_LIMITS.anonymous)
    const lit = shown.filter((g) => g.tags.includes('light'))
    const unlit = shown.find((g) => !g.tags.includes('light'))
    expect(lit.length, 'an open row is tagged light, so the chip has something to land on').toBeGreaterThan(0)
    expect(unlit, 'an open row is not tagged light, so the filter has something to remove').toBeTruthy()
    await openPresets(page)
    await page.getByRole('link', { name: 'Light gradients in the library' }).click()
    await expect(page).toHaveURL(/\/discover\/gradients\?mood=light$/)
    await expect(page.getByRole('button', { name: 'Mood Light' })).toBeVisible()
    // The filter is on: exactly the light rows are listed as open tiles, and an
    // open row that is not light is not.
    await expect(page.locator(`${OPEN_TILE} .vpt-name`)).toHaveText(lit.map((g) => g.name))
    await expect(page.locator(OPEN_TILE).filter({ hasText: unlit.name })).toHaveCount(0)
  })

  // MUTATION: in src/pages/GradientGenerator.jsx render EXPLORE_TASTE instead of
  // exploreTaste; the chip-list check here and the chip count above go red.
  test('every chip a signed-out visitor is shown lands on a grid with gradients in it', async ({ page }) => {
    watch(page, 'a signed-out designer trying every mood chip')
    await go(page, ROUTE)
    await openGradientControls(page)
    const names = await moodChips(await openPresets(page)).evaluateAll((els) => els.map((el) => el.getAttribute('aria-label')))
    // POSITIVE CONTROL: one chip per mood the open rows carry, so the loop below is not vacuous.
    expect(names.length).toBeGreaterThan(1)
    expect(names).toEqual(ANON_MOODS.map((m) => `${cap(m)} gradients in the library`))
    for (const label of names) {
      const mood = label.split(' ')[0]
      await go(page, ROUTE)
      await openGradientControls(page)
      await openPresets(page)
      await page.getByRole('link', { name: label }).click()
      await expect(page).toHaveURL(new RegExp(`/discover/gradients\\?mood=${mood.toLowerCase()}$`))
      await expect(page.locator(OPEN_TILE).first(), `${mood} lists a gradient`).toBeVisible()
      await expect(page.locator('.lbry-empty'), `${mood} is not an empty state`).toHaveCount(0)
    }
  })

  test('a Pro account sees all six chips, and so does a free one', async ({ page }) => {
    watch(page, 'a signed-in designer browsing by mood')
    for (const plan of ['pro', 'free']) {
      await signIn(page, { plan })
      await go(page, ROUTE)
      await openGradientControls(page)
      // Auth and the plan resolve after the page paints, so the count settles.
      await expect(moodChips(await openPresets(page)), plan).toHaveText(['Warm', 'Cool', 'Dark', 'Light', 'Pastel', 'Vivid'])
    }
  })

  for (const width of [390, 1440]) test(`at ${width}px All gradients is on screen with its words whole`, async ({ page }) => {
    watch(page, 'a designer reading the Browse link')
    await page.setViewportSize({ width, height: 900 })
    await go(page, ROUTE)
    await openPresets(page)
    const link = page.getByRole('link', { name: 'Browse all gradients' })
    await expect(link).toBeInViewport({ ratio: 1 })
    await expect(link).toHaveText('All gradients')
    expect(await link.evaluate((el) => el.scrollWidth - el.clientWidth), 'the words are cut').toBeLessThanOrEqual(0)
  })
})

test.describe('the generator layout', () => {
  // The palette row shows nine slots at most on a fine pointer (six on a finger), and
  // the "+N more" link takes the last slot. The ramp's eleven shades sit under it.
  // Every one must stay inside the Stops section and the page must not scroll sideways.
  // MUTATION: in gradient.css make .grd-chips nowrap (or .grd-chips--shades a
  // wider chip) and the chips run past the panel's edge.
  const THIRTEEN = [
    '#2F6BFF', '#E0784E', '#3FAFA0', '#0B0C0E', '#F7F7F4', '#D9B93C', '#8B5CF0',
    '#52A069', '#E894AC', '#1B3FA8', '#7A7A7A', '#B0C4DE', '#CD5C5C',
  ]
  const RAMP = [
    '#EEF3FF', '#D9E5FF', '#B8CEFF', '#8FB0FF', '#5F8BFF', '#2F6BFF',
    '#2556D1', '#1B41A3', '#142F78', '#0D1E4F', '#071230',
  ]
  for (const width of [390, 768, 1440]) {
    test(`at ${width}px thirteen palette colours show nine chips and "+4", the eleven shades stay inside the panel, and the page does not scroll sideways`, async ({ page }) => {
      watch(page, 'a designer with a full palette')
      await page.addInitScript(([colors, scale]) => {
        localStorage.setItem('vs-current-design', JSON.stringify({
          palette: { base: colors[0], harmony: 'auto', extraColors: [], activeIdx: 0, colors },
          tints: { from: colors[0], scale },
        }))
      }, [THIRTEEN, RAMP])
      await page.setViewportSize({ width, height: 900 })
      await go(page, ROUTE)
      await openGradientControls(page)
      const paint = page.locator('.grd-paint-sec')
      await expect(paint.locator('[aria-label="Palette colours"] .grd-chip'), 'ten slots: nine palette chips and the +N link').toHaveCount(9)
      await expect(paint.locator('.grd-shades .grd-chip'), 'eleven shades').toHaveCount(11)
      const more = paint.getByRole('link', { name: '+4 more colours in Palette' })
      await expect(more).toBeVisible()
      await expect(more).toHaveAttribute('href', '/create/palette')
      await expect(more).toContainText('+4')
      const geo = await page.evaluate(() => {
        const panel = document.querySelector('.grd-paint-sec').getBoundingClientRect()
        const mark = (el, kind) => { const r = el.getBoundingClientRect(); return { left: r.left, right: r.right, top: Math.round(r.top), kind } }
        const all = [
          ...[...document.querySelectorAll('.grd-paint-sec [aria-label="Palette colours"] .grd-chip')].map((el) => mark(el, 'palette')),
          ...[...document.querySelectorAll('.grd-paint-sec .grd-chips-more')].map((el) => mark(el, 'palette')),
          ...[...document.querySelectorAll('.grd-paint-sec .grd-shades .grd-chip')].map((el) => mark(el, 'shade')),
        ]
        const rowsOf = (list) => {
          const rows = new Map()
          for (const c of list) rows.set(c.top, (rows.get(c.top) || 0) + 1)
          return [...rows.entries()].sort((a, b) => a[0] - b[0]).map(([, n]) => n)
        }
        return {
          outside: all.filter((c) => c.left < panel.left - 0.5 || c.right > panel.right + 0.5).length,
          paletteRows: rowsOf(all.filter((c) => c.kind === 'palette')),
          shadeRows: rowsOf(all.filter((c) => c.kind === 'shade')),
          overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        }
      })
      if (width >= 768) expect(geo.outside, `${width}px: chips outside the palette row`).toBe(0)
      else {
        // The phone's sheet keeps each set on one line that slides sideways, so the +N link is reached by sliding.
        expect(geo.paletteRows, 'one line of colours').toEqual([10])
        expect(geo.shadeRows, 'one line of shades').toEqual([11])
        await more.scrollIntoViewIfNeeded()
        await expect(more).toBeInViewport({ ratio: 1 })
      }
      expect(geo.overflow, `${width}px: no sideways scroll`).toBeLessThanOrEqual(0)
      // The drawing: a ten-column grid for the colours, and the eleven shades on one row.
      if (width === 1440) {
        expect(geo.paletteRows, 'palette slots per row').toEqual([10])
        expect(geo.shadeRows, 'shade chips per row').toEqual([11])
      }
    })
  }

  // MUTATION: in gradient-panel.css stop the code box growing; the gap under it is
  // well over 48px.
  test('at 1440 nothing sits under the code box: the presets are not on the page until asked for', async ({ page }) => {
    watch(page, 'a designer looking below the code')
    await page.setViewportSize({ width: 1440, height: 900 })
    await go(page, ROUTE)
    await openGradientControls(page)
    await expect(page.locator('.grd-code')).toBeVisible()
    await expect(page.getByRole('group', { name: 'Presets', exact: true }), 'closed, the presets are not in the page').toHaveCount(0)
    const below = await page.evaluate(() => document.documentElement.scrollHeight - document.querySelector('.grd-code').getBoundingClientRect().bottom - scrollY)
    expect(below, 'px of page left under the code box').toBeLessThan(48)
  })
})

test.describe('the live position over a dragged stop', () => {
  // While a stop is dragged, the label on the picture (a bubble on a phone) reads its colour and position,
  // whole and on screen, for the middle stop and for the two at the ends of the rail.
  for (const width of [390, 1440]) test(`at ${width}px the position label is readable and clear of the handle while a stop is dragged`, async ({ page }) => {
    watch(page, 'a designer dragging a stop')
    await page.setViewportSize({ width, height: 900 })
    await go(page, ROUTE)
    // The rail is inert behind an open phone sheet, so none is opened for the drag.
    for (const [n, toPct] of [[2, 40], [1, 0], [3, 100]]) {
      const handle = page.locator('.grd-rail .grd-handle').nth(n - 1)
      const rail = page.locator('.grd-rail')
      await expect(handle).toBeVisible()
      await handle.scrollIntoViewIfNeeded()
      const hb = await handle.boundingBox()
      const rb = await rail.boundingBox()
      await page.mouse.move(hb.x + hb.width / 2, hb.y + hb.height / 2)
      await page.mouse.down()
      await page.mouse.move(rb.x + (rb.width * toPct) / 100, hb.y + hb.height / 2, { steps: 6 })
      await expect(handle, `stop ${n} is being dragged`).toHaveClass(/is-dragging/)
      const val = page.locator('.grd-bubble, .grd-tag .grd-stag')
      await expect(val).toBeVisible()
      await expect(val, `stop ${n}: it reads the live position`).toHaveText(new RegExp(`^#[0-9A-F]{6}${toPct}%$`))
      const m = await val.evaluate((el) => {
        const r = el.getBoundingClientRect()
        return { left: r.left, right: r.right, top: r.top, bottom: r.bottom, font: parseFloat(getComputedStyle(el).fontSize), clipped: el.scrollWidth > el.clientWidth, vw: innerWidth }
      })
      const h = await handle.boundingBox()
      expect(m.font, `stop ${n}: the label is at least 12px`).toBeGreaterThanOrEqual(12)
      expect(m.bottom, `stop ${n}: the label ends above the handle`).toBeLessThanOrEqual(h.y)
      expect(m.top, `stop ${n}: the label is on screen`).toBeGreaterThanOrEqual(0)
      expect(m.left, `stop ${n}: inside the left edge`).toBeGreaterThanOrEqual(0)
      expect(m.right, `stop ${n}: inside the right edge`).toBeLessThanOrEqual(m.vw)
      expect(m.clipped, `stop ${n}: the text fits its box`).toBe(false)
      await page.mouse.up()
    }
  })
})

test.describe('the library when the signed-out cap empties a mood', () => {
  const LIBRARY = '/discover/gradients'
  const emptyOf = (page) => page.locator('.grg-empty')
  const gateOf = (page) => page.locator('.geg[data-gate="anon"]')

  // The data behind the state, read from the library and the tier constants: the
  // rows a signed-out visitor opens, the rows a free account opens, and which of
  // them are tagged mono.
  const isMono = (g) => g.tags.includes('mono')
  const monoSignedOut = GALLERY_GRADIENTS.slice(0, GALLERY_TIER_LIMITS.anonymous).filter(isMono)
  const monoFree = GALLERY_GRADIENTS.slice(0, GALLERY_TIER_LIMITS.free).filter(isMono)
  const WITHHELD = GALLERY_GRADIENTS.slice(GALLERY_TIER_LIMITS.anonymous, GALLERY_TIER_LIMITS.free).find((g) => g.tags.includes("mono"))
  // Until the Pro stubs carry `tags`, a locked row cannot answer a mood filter,
  // so the gate speaks for the whole library instead of a filtered count.
  const stubsCarryTags = LIBRARY_GRADIENT_ROWS.some((r) => !Array.isArray(r.stops) && Array.isArray(r.tags))

  // Where the redesign took this state: the empty state ("Nothing open to you
  // matches those filters", with "Open N with a free account" and Clear filters)
  // is gone for a mood whose matches sit behind the cap. Matches behind the tier
  // are the gate's to answer (utils/galleryCounts.js), so the page shows the
  // sign-up gate with a fade of what a free account would open, and an empty
  // state only when nothing in the whole library matches.
  //
  // MUTATION: in src/pages/GradientGallery.jsx count the empty state over
  // `visible` alone (drop `counts.T > 0 || counts.lockedUnknown` from its guard):
  // the empty state comes back in place of the gate and this goes red.
  test('?mood=mono signed out shows the sign-up gate with no empty state, fades in what a free account opens, and the button opens the sign-in prompt', async ({ page }) => {
    watch(page, 'a signed-out visitor who followed a Mono link')
    expect(monoSignedOut.length, 'the cap empties Mono: no open row is mono').toBe(0)
    expect(monoFree.length, 'a free account opens mono rows, so there is something to offer').toBeGreaterThan(0)
    await go(page, `${LIBRARY}?mood=mono`)
    await expect(page.getByRole('button', { name: 'Mood Mono' }), 'the filter really is on').toBeVisible()
    await expect(page.locator(OPEN_TILE), 'nothing open is listed').toHaveCount(0)

    // Not an empty state: the library does hold mono gradients.
    await expect(emptyOf(page)).toHaveCount(0)
    await expect(page.getByText('Nothing open to you')).toHaveCount(0)
    const gate = gateOf(page)
    await expect(gate).toBeVisible()
    const heading = gate.getByRole('heading')
    // No open row is mono (asserted above), so whether or not the locked rows can
    // answer the filter, the gate says plainly that nothing open matches.
    await expect(heading).toHaveText('No open mono gradients')
    if (!stubsCarryTags) {
      // The locked rows cannot say which are mono, so the body speaks for the whole library.
      await expect(gate.locator('.geg-p')).toContainText(`A free account opens ${GALLERY_TIER_LIMITS.free} of the`)
    }

    // The fade continues with the mono rows a free account would open, first and
    // by name; nothing in it is something to press.
    const fade = page.locator('[data-gate-fade]')
    await expect(fade).toHaveCount(1)
    expect(await fade.locator('button, a').count(), 'the fade offers nothing to focus or follow').toBe(0)
    const names = (await fade.locator('.vpt-name').allInnerTexts()).map((n) => n.trim())
    expect(names.slice(0, monoFree.length), 'the fade starts with the mono rows a free account opens').toEqual(monoFree.map((g) => g.name))

    await expect(loginDialog(page), 'no prompt before the click').toHaveCount(0)
    await gate.getByRole('button', { name: 'Create a free account' }).click()
    await expect(loginDialog(page)).toBeVisible()
    await expect(loginDialog(page).getByRole('textbox').first()).toBeVisible()
  })

  // Clear filters belonged to the empty state, which this state no longer has;
  // the way back is the Mood menu's "All".
  test('choosing Mood All from that state brings the open gradients back', async ({ page }) => {
    watch(page, 'a signed-out visitor undoing a Mono link')
    await go(page, `${LIBRARY}?mood=mono`)
    await expect(gateOf(page)).toBeVisible()
    await expect(page.locator(OPEN_TILE)).toHaveCount(0)
    await page.locator('.lbry-filtertrig').filter({ hasText: 'Mood' }).click()
    await page.getByRole('group', { name: 'Filter by mood' }).getByRole('button', { name: 'All', exact: true }).click()
    await expect(page.locator(OPEN_TILE)).toHaveCount(GALLERY_TIER_LIMITS.anonymous)
    await expect(emptyOf(page)).toHaveCount(0)
  })

  // The old test held that a typed search must not be answered with a count of
  // withheld rows "however it is worded". A row's NAME is public now (the fade
  // teases it), so a search by name is answered by the gate and the fade shows
  // the match; the oracle this guards is the CONTENT, so a search by a withheld
  // row's colour is still the plain "No gradients match", with no gate, no
  // sign-in button and no count.
  //
  // MUTATION: match a locked row's stops in matchPublic (utils/galleryCounts.js
  // gradientPublicMatch): the colour search is answered by a gate and this goes red.
  test('?mood=mono with a search by a withheld row\'s name gets the gate, and by its colour the plain "No gradients match" with no sign-in button', async ({ page }) => {
    watch(page, 'a signed-out visitor searching inside Mono')
    await go(page, `${LIBRARY}?mood=mono`)
    // POSITIVE CONTROL: the sign-up gate is what this page shows before the search.
    await expect(gateOf(page)).toBeVisible()

    // The withheld row is a mono gradient a signed-out visitor cannot open.
    expect(WITHHELD && isMono(WITHHELD), 'The withheld row is a mono gradient').toBeTruthy()
    await page.getByLabel('Search gradients').fill(WITHHELD.name)
    await expect(page.locator(OPEN_TILE)).toHaveCount(0)
    await expect(emptyOf(page)).toHaveCount(0)
    await expect(gateOf(page)).toBeVisible()
    await expect(page.locator('[data-gate-fade] .vpt-name').filter({ hasText: WITHHELD.name })).toHaveCount(1)

    // Its colour is not something the search will confirm. Pick a stop no open
    // row also carries, so a hit could only come from the withheld row.
    const openHexes = new Set(GALLERY_GRADIENTS.slice(0, GALLERY_TIER_LIMITS.anonymous).flatMap((g) => g.stops.map((s) => s.color.toUpperCase())))
    const hex = WITHHELD.stops.map((s) => s.color).find((c) => !openHexes.has(c.toUpperCase()))
    expect(hex, 'The withheld row has a stop no open row carries').toBeTruthy()
    await page.getByLabel('Search gradients').fill(hex)
    const empty = emptyOf(page)
    await expect(empty).toContainText(`No gradients match “${hex}”.`)
    await expect(empty).not.toContainText('Nothing open to you')
    await expect(empty.getByRole('button', { name: /free account/ })).toHaveCount(0)
    await expect(page.locator('.geg')).toHaveCount(0)
    await expect(empty.getByRole('button', { name: 'Clear search' })).toBeVisible()
  })

  test('a free account on ?mood=mono gets the mono gradients, not the sign-up gate', async ({ page }) => {
    watch(page, 'a signed-in free visitor following a Mono link')
    await signIn(page, { plan: 'free' })
    await go(page, `${LIBRARY}?mood=mono`)
    await expect(page.locator(OPEN_TILE).filter({ hasText: WITHHELD.name })).toHaveCount(1)
    await expect(page.locator(`${OPEN_TILE} .vpt-name`)).toHaveText(monoFree.map((g) => g.name))
    await expect(emptyOf(page)).toHaveCount(0)
    await expect(gateOf(page)).toHaveCount(0)
  })

  // MUTATION: in src/pages/GradientGallery.jsx read the tier as anonymous while
  // the session is still resolving (drop the `signedIn: user != null` exact-true
  // guard, or the proPending guard on gateFor); the sign-up gate shows while the
  // session is resolving and the observer catches it.
  for (const plan of ['free', 'pro']) test(`a ${plan} account landing on ?mood=mono is never offered the sign-up gate, even while auth is still resolving`, async ({ page }) => {
    watch(page, 'a signed-in visitor following a Mono link before the session has answered')
    {
      await signIn(page, { plan, authDelay: 4000 })
      // Records every moment the signed-out gate is on screen, from the first mutation on.
      await page.addInitScript(() => {
        window.__offerSeen = false
        const look = () => {
          if (document.querySelector('.geg[data-gate="anon"]')) window.__offerSeen = true
        }
        new MutationObserver(look).observe(document, { subtree: true, childList: true, characterData: true })
      })
      await go(page, `${LIBRARY}?mood=mono`)
      // POSITIVE CONTROL: the page is inside the loading window. The session has
      // not answered, but this is a returning session (the hint), so the library
      // shows the neutral loading block rather than reading as signed out: no
      // "No gradients match" and no gate, and no tile has appeared yet.
      await expect(page.locator('.lockt-status'), `${plan}: the neutral loading block shows while auth is pending`).toContainText('Loading the gradient library')
      await expect(emptyOf(page), `${plan}: no empty state while the plan is unknown`).toHaveCount(0)
      await expect(page.locator(OPEN_TILE)).toHaveCount(0)
      // Then the account answers and the mono gradients arrive.
      await expect(page.locator(OPEN_TILE).filter({ hasText: WITHHELD.name }), `${plan}: The withheld row after auth`).toHaveCount(1, { timeout: 10000 })
      await expect(emptyOf(page)).toHaveCount(0)
      expect(await page.evaluate(() => window.__offerSeen), `${plan}: the sign-up gate was never on screen`).toBe(false)
    }
  })
})

test.describe('the presets', () => {
  const tilesOf = (list) => list.locator('.grd-ps-tile')

  test('there are exactly 12, and a preset switches the interpolation to OKLCH even after sRGB was chosen', async ({ page }) => {
    watch(page, 'a designer picking a preset')
    await go(page, ROUTE)
    await openGradientControls(page)
    await expect(tilesOf(await openPresets(page)), 'twelve fills 6x2 and 4x3 with no short row').toHaveCount(12)
    await page.keyboard.press('Escape')

    const blend = page.getByRole('button', { name: /^Colour blend/ })
    await chooseMenuOption(page, blend, 'srgb')
    await expect(codeOf(page)).not.toContainText('in oklch')
    await expect(blend).toContainText('Standard')

    const rose = (await openPresets(page)).getByRole('button', { name: /^Rose Quartz/ })
    await rose.click()
    await expect(rose, 'a pick leaves the list open').toHaveAttribute('aria-pressed', 'true')
    await page.getByRole('button', { name: 'Done', exact: true }).click()
    await expect(blend).toContainText('Perceived')
    await expect(codeOf(page)).toContainText('in oklch')
    expect(await hexOf(page, 1)).toBe('#FFE3EC')
    expect(await cssAngle(page), 'the preset brings its own angle').toBe(135)
  })

  // MUTATION: change a column count in gradient-drill.css, or let a name be cut; this goes red.
  test('the list is one sideways strip on a phone, 4 by 3 on a tablet and 2 by 6 on a computer, and no preset name is cut short', async ({ page }) => {
    watch(page, 'a designer at three widths')
    for (const [width, cols, rows] of [[390, 12, 1], [768, 4, 3], [1099, 4, 3], [1100, 2, 6], [1440, 2, 6]]) {
      await page.setViewportSize({ width, height: 900 })
      await go(page, ROUTE)
      const s = await tilesOf(await openPresets(page)).evaluateAll((els) => {
        const tops = new Set(els.map((el) => Math.round(el.getBoundingClientRect().top)))
        const names = els.map((el) => el.querySelector('.grd-ps-name'))
        return { count: els.length, rows: tops.size, cols: els.length / tops.size, cut: names.filter((n) => n.scrollWidth > n.clientWidth).map((n) => n.textContent) }
      })
      expect(s, `${width}px`).toMatchObject({ count: 12, cols, rows, cut: [] })
      // Close the list and let its Back step come off first: a load in the same moment is cancelled by it.
      await page.keyboard.press('Escape')
      await expect(page.locator('.grd-ps')).toHaveCount(0)
      await page.waitForFunction(() => !(window.history.state?.__overlays || []).length)
    }
  })

  test('no text in the presets or the mood links is under 12px', async ({ page }) => {
    watch(page, 'a designer reading the small print')
    await page.setViewportSize({ width: 1440, height: 900 })
    await go(page, ROUTE)
    await openGradientControls(page)
    await openPresets(page)
    const small = await page.locator('.grd-ps').evaluateAll((roots) => {
      const out = []
      for (const root of roots) {
        for (const el of [root, ...root.querySelectorAll('*')]) {
          const own = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())
          const px = parseFloat(getComputedStyle(el).fontSize)
          if (own && px < 12) out.push(`${el.className || el.tagName}: ${px}px`)
        }
      }
      return out
    })
    await expect(page.locator('.grd-ps'), 'POSITIVE CONTROL: the list was read').toHaveCount(1)
    expect(small).toEqual([])
  })

  test('a radial preset applies as Radial and hides the angle wheel', async ({ page }) => {
    watch(page, 'a designer picking a spotlight preset')
    await go(page, ROUTE)
    await openGradientControls(page)
    await openPresets(page)
    await page.getByRole('button', { name: /^Lilac Halo/ }).click()
    await page.getByRole('button', { name: 'Done', exact: true }).click()
    await expect(codeOf(page)).toContainText('radial-gradient(in oklch')
    await expect(page.getByRole('button', { name: /^Colour blend/ }), 'POSITIVE CONTROL: the shape controls are back').toBeVisible()
    await expect(wheelOf(page)).toHaveCount(0)
  })
})

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })

  test('the angle scale and field, stop swatches, Tints tab and All gradients are all 44px, and the page does not scroll sideways', async ({ page }) => {
    watch(page, 'a designer on a phone')
    await signIn(page, { plan: 'pro' })
    await go(page, ROUTE)
    await openGeometry(page)
    expect(await page.evaluate(() => matchMedia('(pointer: coarse)').matches), 'the context must present a coarse pointer').toBe(true)
    await expect(wheelOf(page), 'a phone has the scale, not the wheel').toHaveCount(0)

    const field = fieldOf(page)
    await expect(field).toHaveValue(String(FIRST_ANGLE))
    // The angle's box is its label: a press anywhere on it goes into the field.
    for (const [name, target] of [['angle scale', page.locator('.grd-scale')], ['angle field', page.locator('.grd-angle-num')]]) {
      const [w, h] = await pressableSize(target)
      expect(Math.min(w, h), `${name} ${w}x${h}`).toBeGreaterThanOrEqual(44)
    }
    expect(await field.evaluate((el) => parseFloat(getComputedStyle(el).fontSize)), 'iOS zooms a field under 16px').toBeGreaterThanOrEqual(16)

    await closeGradientControls(page)
    await openGradientControls(page)
    const swatches = page.locator('.grd-st .grd-sw')
    await expect(swatches).toHaveCount(3)
    for (const target of [...await swatches.all(), tintsTab(page)]) {
      const [w, h] = await pressableSize(target)
      expect(Math.min(w, h), `${await target.getAttribute('aria-label') || 'Tints'} ${w}x${h}`).toBeGreaterThanOrEqual(44)
    }

    await closeGradientControls(page)
    await openPresets(page)
    const [w, h] = await pressableSize(page.getByRole('link', { name: 'Browse all gradients' }))
    expect(Math.min(w, h), `All gradients ${w}x${h}`).toBeGreaterThanOrEqual(44)

    const overflow = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, client: document.documentElement.clientWidth }))
    expect(overflow.scroll, 'no horizontal overflow at 390').toBeLessThanOrEqual(overflow.client)
  })

  test('the tints strip fits the screen, its tints are 48 high, and the page still does not scroll sideways', async ({ page }) => {
    watch(page, 'a designer opening tints on a phone')
    await signIn(page, { plan: 'pro' })
    await go(page, ROUTE)
    await openGradientControls(page)
    await tintsTab(page).tap()
    await expect(tintStrip(page).getByRole('button')).toHaveCount(11)

    await expect.poll(() => tintStrip(page).getByRole('button').evaluateAll((els) => [...new Set(els.map((el) => Math.round(el.getBoundingClientRect().height)))])).toEqual([48])
    const read = await tintStrip(page).evaluate((el) => {
      const b = el.getBoundingClientRect()
      return { left: b.left, right: b.right, top: b.top, bottom: b.bottom, vw: innerWidth, vh: innerHeight, scroll: document.documentElement.scrollWidth, client: document.documentElement.clientWidth }
    })
    expect(read.left, 'inside the left edge').toBeGreaterThanOrEqual(0)
    expect(read.right, 'inside the right edge').toBeLessThanOrEqual(read.vw)
    expect(read.top).toBeGreaterThanOrEqual(0)
    expect(read.bottom, 'inside the bottom edge').toBeLessThanOrEqual(read.vh)
    expect(read.scroll).toBeLessThanOrEqual(read.client)
  })
})

test.describe('one starting gradient, one focus ring', () => {
  test('a first visit and Reset draw the same gradient: 160deg and identical CSS', async ({ page }) => {
    watch(page, 'a designer resetting the gradient')
    await go(page, ROUTE)
    await openGradientControls(page)
    await expect(wheelOf(page)).toHaveAttribute('aria-valuenow', String(FIRST_ANGLE))
    const first = await codeOf(page).innerText()
    expect(first).toContain(`linear-gradient(${FIRST_ANGLE}deg in oklch`)

    await wheelOf(page).focus()
    await page.keyboard.press('Shift+ArrowRight')
    await expect(wheelOf(page)).toHaveAttribute('aria-valuenow', String(FIRST_ANGLE + 15))
    await page.getByRole('toolbar', { name: 'Gradient' }).getByRole('button', { name: 'More', exact: true }).click()
    await page.getByRole('menuitem', { name: 'Reset to the start' }).click()
    await expect(wheelOf(page)).toHaveAttribute('aria-valuenow', String(FIRST_ANGLE))
    expect(await codeOf(page).innerText(), 'Reset matches the first visit').toBe(first)
  })

  test('the angle field shows exactly one focus ring: an outline, no halo, no border change', async ({ page }) => {
    watch(page, 'a keyboard user in the angle field')
    await go(page, ROUTE)
    await openGradientControls(page)
    const field = fieldOf(page)
    await expect(field).toBeVisible()
    const look = () => field.evaluate((el) => {
      const s = getComputedStyle(el)
      return { outline: `${s.outlineStyle} ${s.outlineWidth}`, shadow: s.boxShadow, border: s.borderTopColor }
    })
    const rest = await look()
    await page.keyboard.press('Tab') // land on a control, then move focus in by keyboard
    await field.focus()
    await page.keyboard.press('Shift+Tab')
    await page.keyboard.press('Tab')
    await expect(field).toBeFocused()
    await expect.poll(async () => (await look()).outline).toMatch(/^solid [1-9]/)
    const on = await look()
    expect(on.shadow, 'no halo stacked on the outline').toBe('none')
    expect(on.border, 'the border does not also change colour').toBe(rest.border)
  })
})

// A saved gradient owns its angle only when it has real stops. The design's
// untouched default carries a placeholder angle and two stops with no colour, and
// that must read as "nothing saved" (160deg), not as a saved angle.
//
// MUTATION: in src/pages/GradientGenerator.jsx make the saved-angle initialiser
// return DEFAULT_ANGLE unconditionally; the first and third tests go red.
const DESIGN_KEY = 'vs-current-design'

async function seedGradient(page, gradient) {
  await page.addInitScript(([key, value]) => {
    try {
      if (sessionStorage.getItem('__grd_seeded') === '1') return
      sessionStorage.setItem('__grd_seeded', '1')
      localStorage.setItem(key, value)
    } catch { /* private mode */ }
  }, [DESIGN_KEY, JSON.stringify({ gradient })])
}

test.describe('a saved gradient keeps its angle', () => {
  test('90deg set in the tool is still 90deg after a reload, not the 160deg first-visit angle', async ({ page }) => {
    watch(page, 'a designer returning to a saved gradient')
    await open(page)
    await fieldOf(page).fill('90')
    await fieldOf(page).press('Enter')
    await expect(wheelOf(page)).toHaveAttribute('aria-valuenow', '90')
    // The tool writes the design as it changes; wait for the write, then leave.
    await expect.poll(() => page.evaluate((k) => {
      const g = JSON.parse(localStorage.getItem(k) || '{}').gradient
      return g && g.angle
    }, DESIGN_KEY)).toBe(90)

    await page.reload()
    await expect(wheelOf(page)).toBeVisible()
    await expect(wheelOf(page)).toHaveAttribute('aria-valuenow', '90')
    await expect.poll(() => cssAngle(page), { message: "the CSS carries the saved angle" }).toBe(90)
  })

  test('a design whose stops have no colour is nothing saved: its placeholder angle gives 160', async ({ page }) => {
    watch(page, 'a visitor whose design has an empty gradient')
    await seedGradient(page, {
      type: 'Linear', angle: 45, space: 'oklch',
      stops: [{ color: null, position: 0 }, { color: null, position: 100 }],
    })
    await go(page, ROUTE)
    await openGradientControls(page)
    await expect(wheelOf(page)).toHaveAttribute('aria-valuenow', String(FIRST_ANGLE))
    await expect.poll(() => cssAngle(page)).toBe(FIRST_ANGLE)
  })

  test('a saved angle of 0 is kept: 0 is an angle, not a missing one', async ({ page }) => {
    watch(page, 'a designer who saved a vertical gradient')
    await seedGradient(page, {
      type: 'Linear', angle: 0, space: 'srgb',
      stops: [{ color: '#112233', position: 0 }, { color: '#AABBCC', position: 100 }],
    })
    await go(page, ROUTE)
    await openGradientControls(page)
    await expect(wheelOf(page)).toHaveAttribute('aria-valuenow', '0')
    await expect.poll(() => cssAngle(page)).toBe(0)
  })
})

// At 360px and under the tab keeps its Pro cue on screen for a free account, not only
// in its accessible name. MUTATION: hide `.grd-pro` under 360 and the free tests go red.
for (const [width, touch] of [[360, true], [320, true], [360, false], [320, false]]) {
  test.describe(`Tints at ${width}px${touch ? ' on a finger' : ''}`, () => {
    test.use({ viewport: { width, height: 844 }, hasTouch: touch, isMobile: touch })

    test('a free account sees the word Pro on the Tints tab', async ({ page }) => {
      watch(page, `a free designer at ${width}px`)
      await signIn(page, { plan: 'free' })
      await go(page, ROUTE)
      await openGradientControls(page)
      const tab = page.getByRole('button', { name: 'Tints (Pro)', exact: true })
      await expect(tab).toBeInViewport({ ratio: 1 })
      await expect(tab.locator('.grd-pro')).toBeVisible()
      await expect.poll(() => tab.evaluate((el) => el.innerText.replace(/\s+/g, ' ').trim())).toMatch(/^Tints ?Pro$/i)
      if (touch) {
        const [w, h] = await pressableSize(tab)
        expect(h, 'tab height').toBeGreaterThanOrEqual(44)
        expect(w, 'tab width').toBeGreaterThanOrEqual(44)
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth), 'the page scrolls sideways').toBeLessThanOrEqual(width)
    })

    test('a Pro account has no Pro tag to read', async ({ page }) => {
      watch(page, `a Pro designer at ${width}px`)
      await signIn(page, { plan: 'pro' })
      await go(page, ROUTE)
      await openGradientControls(page)
      const tab = page.getByRole('button', { name: 'Tints', exact: true })
      await expect(tab).toBeVisible()
      await expect.poll(() => tab.evaluate((el) => el.innerText.trim())).toBe('Tints')
    })
  })
}
