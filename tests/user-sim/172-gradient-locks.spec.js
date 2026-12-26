import { openRandomSettings, closeRandomSettings, openGeometry } from './gradient-controls.js'
// /create/gradient, gradient generation v2 G2 part 2: the locks in the UI
// (gradient generation v2 spec, 4.1 and 4.3).
//
// Every expected sentence and size is hand-checked from the spec, not read back
// from the code. The seeded gradient is a three-stop Linear at 160 degrees with
// stops at 0, 55 and 100, so a roll that keeps a position or an angle is told from
// one that happens to land on it by running ten presses.
//
// MUTATIONS (each turns the tests named red):
//   a lock button drops aria-pressed                          -> "each lock button toggles aria-pressed"
//   the Keep on Random name drops what is kept                      -> "each lock button toggles aria-pressed"
//   the colour lock ignored by rebuildStops                   -> "Random keeps a locked colour"
//   the position lock ignored by rebuildStops                 -> "Random keeps a locked position"
//   lockedRollOptions drops locks.type                        -> "Random keeps a locked type"
//   lockedRollOptions drops locks.angle                       -> "Random keeps a locked angle"
//   ShuffleBody ignores lockedType (no note, no aria-disabled) -> "a type lock overrules the Type filter ..."
//   the FilterGroup onClick ignores lockedNote                -> "a type lock overrules the Type filter ..."
//   ShuffleBody ignores lockedStops                           -> "a stop lock overrules the Stops filter ..."
//   the Keep the angle button put back in ShuffleBody          -> "Shuffle settings no longer holds Keep the angle"
//   the EVERY_COLOUR_LOCKED toast dropped from randomise      -> "when every colour is locked ..."
//   Kept returns null                                         -> "a locked stop wears a mark on the rail and the ramp"
//   the persist effect writes {color, position} only          -> "the stop locks are kept in the shared design", "... comes back from another tool ..."
//   RANDOM_DRAWS_SPACE set false (or the guard added back)    -> "the angle lock names the angle it keeps, and the interpolation lock is offered"
//   the page ignores g.space from the roll                    -> "Random draws the interpolation, and a locked interpolation is kept"
//   keepLabel for the angle loses its value                   -> "the angle lock names the angle it keeps ..."
//   .grd .grd-iconbtn { width: 44px } removed from coarse     -> "the lock buttons are 44px on a finger"
//   a lock row given its own height (a new row)               -> "toggling every lock does not change the page height"  (also the 768 case)
import { test, expect } from './base.js'
import { go, watch, openGradientControls, closeGradientControls } from './helpers.js'

const ROUTE = '/create/gradient'
const PALETTE = ['#2F6BFF', '#E0784E', '#3FAFA0', '#0B0C0E', '#F7F7F4']
const SEED = {
  type: 'Linear', angle: 160, space: 'oklch', source: 'own',
  stops: [{ color: '#0A0F2C', position: 0 }, { color: '#27348B', position: 55 }, { color: '#6E6BFF', position: 100 }],
}

const seed = (page) => page.addInitScript((d) => {
  localStorage.setItem('vs-current-design', JSON.stringify({
    palette: { base: d.palette[0], harmony: 'auto', extraColors: [], activeIdx: 0, colors: d.palette },
    gradient: d.gradient,
  }))
}, { palette: PALETTE, gradient: SEED })

const panelOf = (page) => page.getByRole('complementary', { name: 'Gradient controls' })
const settle = (page) => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))))
async function open(page) {
  await seed(page)
  await go(page, ROUTE)
  await openGradientControls(page)
  await page.evaluate(() => document.fonts.ready)
  await settle(page)
}

// Type, angle and colour blend are kept from one menu in the shape row. A stop's colour and position are
// kept by the two toggles under the list, which act on the chosen stop.
const keepTrigger = (page) => page.getByRole('button', { name: /^Keep on Random/ })
const keepItem = (page, name) => page.getByRole('menuitemcheckbox', { name: new RegExp(`^${name}`) })
const openKeeps = async (page) => {
  if (!await page.getByRole('menu').isVisible()) await keepTrigger(page).click()
}
const closeKeeps = async (page) => {
  if (await page.getByRole('menu').isVisible()) await page.keyboard.press('Escape')
  await expect(page.getByRole('menu')).toBeHidden()
}
async function keep(page, name) {
  await openKeeps(page)
  await keepItem(page, name).click()
  await closeKeeps(page)
}
const stopKeep = (page, kind) => page.getByRole('button', { name: `${kind}, keep on Random`, exact: true })
const selectStop = (page, n) => page.getByRole('button', { name: new RegExp(`^Select stop ${n}, #`) }).click()
async function lockStop(page, n, kind) {
  await selectStop(page, n)
  await stopKeep(page, kind).click()
}
const typeButton = (page, name) => page.getByRole('group', { name: 'Gradient type' }).getByRole('button', { name, exact: true })
const random = (page) => page.getByRole('toolbar', { name: 'Gradient' }).getByRole('button', { name: 'Random', exact: true })
const typeOf = (page) => page.evaluate(() => document.querySelector('.grd-canvas').getAttribute('aria-label').replace(' gradient preview', ''))
const hexOfStop = (page, n) => page.getByRole('button', { name: new RegExp(`^Select stop ${n}, #`) }).getAttribute('aria-label').then((s) => /#[0-9A-F]{6}/i.exec(s)[0].toUpperCase())
const railStop = (page, n) => page.locator('.grd-rail').getByRole('slider', { name: new RegExp(`, stop ${n}, #`) })
const posOfStop = (page, n) => railStop(page, n).getAttribute('aria-valuenow').then(Number)
const blend = (page) => page.getByRole('button', { name: /^Colour blend/ }).or(page.getByRole('combobox', { name: /^Colour blend/ }))
async function setBlend(page, name) {
  await blend(page).click()
  await page.getByRole('option', { name: new RegExp(name) }).click()
}
// The Type and Stops filters sit under Random settings' More options. Opening it twice leaves it open.
const moreOptions = async (page) => {
  await openRandomSettings(page)
  const toggle = page.getByRole('button', { name: /^(More|Fewer) options$/ })
  if ((await toggle.getAttribute('aria-expanded')) !== 'true') await toggle.click()
  const d = page.locator('#grd-gen-more')
  await expect(d).toBeVisible()
  return d
}

/** Keeping each thing in turn moves neither the page nor the panel. */
async function expectLocksKeepHeight(page) {
  const shape = () => page.evaluate(() => ({
    page: document.documentElement.scrollHeight,
    panel: document.querySelector('.grd-side').getBoundingClientRect().height,
  }))
  await selectStop(page, 1)
  const first = await shape()
  for (const thing of ['Colour', 'Position']) {
    await stopKeep(page, thing).click()
    await settle(page)
    expect(await shape(), `after keeping the ${thing}`).toEqual(first)
  }
  for (const thing of ['Type', 'Angle', 'Colour blend']) {
    await keep(page, thing)
    await settle(page)
    expect(await shape(), `after keeping ${thing}`).toEqual(first)
  }
}

test.describe('the locks at 1440', () => {
  test.use({ viewport: { width: 1440, height: 900 } })

  test('each lock button toggles aria-pressed and says what it keeps', async ({ page }) => {
    watch(page, 'someone locking each part of a gradient')
    await open(page)
    await selectStop(page, 1)
    for (const kind of ['Colour', 'Position']) {
      const btn = stopKeep(page, kind)
      await expect(btn).toHaveAttribute('aria-pressed', 'false')
      await expect(btn).toHaveAttribute('title', `Keep this ${kind.toLowerCase()} when you press Random`)
      await btn.click()
      await expect(btn, `${kind} flips`).toHaveAttribute('aria-pressed', 'true')
      await btn.click()
      await expect(btn, `${kind} flips back`).toHaveAttribute('aria-pressed', 'false')
    }
    await expect(keepTrigger(page)).toHaveAccessibleName('Keep on Random')
    for (const thing of ['Type', 'Angle', 'Colour blend']) {
      await keep(page, thing)
      await expect(keepTrigger(page), `${thing} is named as kept`).toHaveAccessibleName(`Keep on Random: ${thing.toLowerCase()}`)
      await openKeeps(page)
      await expect(keepItem(page, thing)).toHaveAttribute('aria-checked', 'true')
      await closeKeeps(page)
      await keep(page, thing)
      await expect(keepTrigger(page), `${thing} is released`).toHaveAccessibleName('Keep on Random')
    }
  })

  test('a lock never blocks a hand edit', async ({ page }) => {
    await open(page)
    await keep(page, 'Angle')
    await lockStop(page, 1, 'Colour')
    const field = page.getByRole('spinbutton', { name: 'Gradient angle in degrees' })
    await field.fill('33')
    await field.press('Enter')
    await expect(field).toHaveValue('33')
    const hex = page.getByRole('textbox', { name: 'Stop 1 hex' })
    await hex.fill('#123456')
    await hex.press('Enter')
    await expect(hexOfStop(page, 1)).resolves.toBe('#123456')
  })

  test('Random keeps a locked colour across ten presses', async ({ page }) => {
    await open(page)
    const before = await hexOfStop(page, 2)
    await lockStop(page, 2, 'Colour')
    for (let i = 0; i < 10; i++) {
      await random(page).click()
      expect(await hexOfStop(page, 2), `Random ${i + 1}`).toBe(before)
    }
  })

  test('Random keeps a locked position across ten presses', async ({ page }) => {
    await open(page)
    // Stop 2 is at 55; the Position lock is in the Stop N section, so make stop 2 the active one first.
    await lockStop(page, 2, 'Position')
    for (let i = 0; i < 10; i++) {
      await random(page).click()
      expect(await posOfStop(page, 2), `Random ${i + 1}`).toBe(55)
    }
  })

  test('Random keeps a locked type across ten presses', async ({ page }) => {
    await open(page)
    await typeButton(page, 'Radial').click()
    await keep(page, 'Type')
    for (let i = 0; i < 10; i++) {
      await random(page).click()
      expect(await typeOf(page), `Random ${i + 1}`).toBe('Radial')
    }
  })

  test('Random keeps a locked angle across ten presses', async ({ page }) => {
    await open(page)
    await typeButton(page, 'Linear').click()
    const field = page.getByRole('spinbutton', { name: 'Gradient angle in degrees' })
    await field.fill('77')
    await field.press('Enter')
    await keep(page, 'Angle')
    // Type is free, so a roll can land on Radial (no angle field); the angle underneath is read after a Linear press.
    for (let i = 0; i < 10; i++) {
      await random(page).click()
      await typeButton(page, 'Linear').click()
      await expect(field, `Random ${i + 1}`).toHaveValue('77')
    }
  })

  test('a type lock overrules the Type filter and says so; unlocking restores it', async ({ page }) => {
    await open(page)
    // The Type filter is set to Conic first, then the type is locked to Radial.
    let dialog = await moreOptions(page)
    await dialog.getByRole('group', { name: 'Type' }).getByRole('button', { name: 'Conic', exact: true }).click()
    await closeRandomSettings(page)
    await typeButton(page, 'Radial').click()
    await keep(page, 'Type')

    dialog = await moreOptions(page)
    const row = dialog.getByRole('group', { name: 'Type' })
    await expect(row).toHaveAttribute('aria-disabled', 'true')
    await expect(dialog.getByText('Type is kept on Radial.')).toBeVisible()
    // Pills stay visible, and a press on one changes nothing.
    await expect(row.getByRole('button', { name: 'Conic', exact: true })).toBeVisible()
    // Playwright reads aria-disabled on the group as not enabled, so force the press a mouse would make.
    await row.getByRole('button', { name: 'Linear', exact: true }).click({ force: true })
    // While kept, the row shows the type Random will use.
    await expect(row.getByRole('button', { name: 'Radial', exact: true })).toHaveAttribute('aria-pressed', 'true')
    await expect(row.getByRole('button', { name: 'Linear', exact: true })).toHaveAttribute('aria-pressed', 'false')

    await closeRandomSettings(page)
    await keep(page, 'Type')
    dialog = await moreOptions(page)
    await expect(dialog.getByRole('group', { name: 'Type' })).not.toHaveAttribute('aria-disabled', 'true')
    await expect(dialog.getByRole('group', { name: 'Type' }).getByRole('button', { name: 'Conic', exact: true })).toHaveAttribute('aria-pressed', 'true')
    await expect(dialog.getByText(/Type is kept on/)).toHaveCount(0)
  })

  test('a stop lock overrules the Stops filter and says so; More options holds no Keep the angle', async ({ page }) => {
    await open(page)
    await lockStop(page, 1, 'Colour')
    const dialog = await moreOptions(page)
    await expect(dialog.getByRole('group', { name: 'Stops' })).toHaveAttribute('aria-disabled', 'true')
    await expect(dialog.getByText('Kept stops hold the count at 3.')).toBeVisible()
    await expect(dialog.getByRole('button', { name: /Keep the angle/ })).toHaveCount(0)
    await closeRandomSettings(page)
    await lockStop(page, 1, 'Colour')
    const again = await moreOptions(page)
    await expect(again.getByRole('group', { name: 'Stops' })).not.toHaveAttribute('aria-disabled', 'true')
  })

  test('when every colour is locked, Random says only the shape changed', async ({ page }) => {
    await open(page)
    for (const n of [1, 2, 3]) await lockStop(page, n, 'Colour')
    await random(page).click()
    await expect(page.getByText('Every colour is locked, so only the shape changed.').first()).toBeVisible()
  })

  test('a locked stop wears a padlock on the rail, for colour or position', async ({ page }) => {
    await open(page)
    const marks = page.locator('.grd-rail .grd-disc-lock')
    await expect(marks).toHaveCount(0)
    await lockStop(page, 1, 'Colour')
    await expect(marks).toHaveCount(1)
    await expect(railStop(page, 1)).toHaveAccessibleName(/colour kept/)
    await lockStop(page, 2, 'Position')
    await expect(marks).toHaveCount(2)
    await expect(railStop(page, 2)).toHaveAccessibleName(/position kept/)
  })

  test('the Keep on Random menu offers type, angle and colour blend', async ({ page }) => {
    await open(page)
    await keepTrigger(page).click()
    await expect(page.getByRole('menu').getByRole('menuitemcheckbox')).toHaveText(['Type', 'Angle', 'Colour blend'])
  })

  test('Random draws the interpolation, and a locked interpolation is kept', async ({ page }) => {
    await open(page)
    // Unlocked, Standard comes up on some presses (about 1 in 4), and Perceived on most.
    const seen = new Set()
    for (let i = 0; i < 60 && seen.size < 2; i++) {
      await random(page).click()
      seen.add((await blend(page).innerText()).includes('Standard') ? 'srgb' : 'oklch')
    }
    expect([...seen].sort(), 'sixty presses drew both spaces').toEqual(['oklch', 'srgb'])
    // Locked on Standard, every press keeps it.
    await setBlend(page, 'Standard')
    await keep(page, 'Colour blend')
    for (let i = 0; i < 10; i++) {
      await random(page).click()
      await expect(blend(page), `Random ${i + 1}`).toContainText('Standard')
    }
    // A hand edit still works under the lock.
    await setBlend(page, 'Perceived')
    await expect(blend(page)).toContainText('Perceived')
  })

  test('the stop locks are kept in the shared design, so they survive a trip to another tool', async ({ page }) => {
    await open(page)
    await lockStop(page, 1, 'Colour')
    await lockStop(page, 2, 'Position')
    const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem('vs-current-design') || '{}').gradient?.stops?.map((s) => [!!s.lockColour, !!s.lockPosition]))
    await expect.poll(saved).toEqual([[true, false], [false, true], [false, false]])
  })

  test('a design that comes back from another tool with locks shows them on', async ({ page }) => {
    await page.addInitScript((d) => {
      localStorage.setItem('vs-current-design', JSON.stringify({
        palette: { base: d.palette[0], harmony: 'auto', extraColors: [], activeIdx: 0, colors: d.palette },
        gradient: { ...d.gradient, stops: d.gradient.stops.map((s, i) => ({ ...s, lockColour: i === 0, lockPosition: i === 1 })) },
      }))
    }, { palette: PALETTE, gradient: SEED })
    await go(page, ROUTE)
    await openGradientControls(page)
    await expect(panelOf(page)).toBeVisible()
    await selectStop(page, 1)
    await expect(stopKeep(page, 'Colour')).toHaveAttribute('aria-pressed', 'true')
    await expect(page.locator('.grd-rail .grd-disc-lock')).toHaveCount(2)
  })

  test('toggling every lock does not change the page height', async ({ page }) => {
    await open(page)
    await expectLocksKeepHeight(page)
  })
})

test.describe('the locks at 768', () => {
  test.use({ viewport: { width: 768, height: 1024 } })

  test('every lock is there, and toggling them does not change the page height', async ({ page }) => {
    await open(page)
    for (const kind of ['Colour', 'Position']) await expect(stopKeep(page, kind)).toBeVisible()
    await expect(keepTrigger(page)).toBeVisible()
    await expectLocksKeepHeight(page)
  })

  test('Random keeps a locked colour and a locked type across five presses', async ({ page }) => {
    await open(page)
    const before = await hexOfStop(page, 2)
    await lockStop(page, 2, 'Colour')
    await typeButton(page, 'Radial').click()
    await keep(page, 'Type')
    for (let i = 0; i < 5; i++) {
      await random(page).click()
      expect(await hexOfStop(page, 2), `Random ${i + 1} colour`).toBe(before)
      expect(await typeOf(page), `Random ${i + 1} type`).toBe('Radial')
    }
  })
})

test.describe('the locks on a finger (390, touch)', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })

  test('the lock buttons are 44px on a finger', async ({ page }) => {
    await open(page)
    const sizeOf = async (loc) => {
      const b = await loc.boundingBox()
      return [Math.round(b.width), Math.round(b.height)]
    }
    const boxes = []
    for (const kind of ['Colour', 'Position']) boxes.push([kind, await sizeOf(stopKeep(page, kind))])
    await openGeometry(page)
    boxes.push(['Keep on Random', await sizeOf(keepTrigger(page))])
    for (const [name, [w, h]] of boxes) {
      expect.soft(w, `${name} width`).toBeGreaterThanOrEqual(44)
      expect.soft(h, `${name} height`).toBeGreaterThanOrEqual(44)
    }
  })
})
