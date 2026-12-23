// /create/tint and a project's saved ramp: it reopens on its own step, step count and hexes, opening it writes
// nothing, and the tints page draws the ramp on screen.
//
// Seen to fail: without openedRamp (the reopen cases) and with `from` left on the tints page request (the page case).
// The seenKeyRef guard only matters under StrictMode, which the built site does not double: to see that one fail,
// run the "writes nothing" case against `vite --mode test` (dev).
import { test, expect } from './base.js'
import { go, watch, signIn, openTintControls, openProjectFromDashboard } from './helpers.js'
import { routeKitPage } from './kit-page-route.js'
import { DEFAULT_DESIGN } from '../../src/data/designDefaults.js'
import { tintRampForHex } from '../../src/utils/tintRamp.js'

const OWN = '#1D3557'
const OTHER = '#249EAF'
const hexes = (hex, curve, at = '500') => tintRampForHex(hex, 11, curve, { at }).map((s) => s.hex.toLowerCase())
const withRamp = (tints) => ({
  ...DEFAULT_DESIGN,
  palette: { base: OWN, harmony: 'auto', colors: [OWN] },
  tints: { ...DEFAULT_DESIGN.tints, ...tints },
})

const trigger = (page) => page.getByRole('button', { name: /^Your colour: \d+$/ })
const onScreen = (page) => page.locator('.tt-cell').evaluateAll((els) => els.map((el) => el.getAttribute('title').split(' · ')[1].toLowerCase()))
const stored = (page, key) => page.evaluate((k) => JSON.parse(localStorage.getItem(k) || 'null'), key)

/** Start on this working design. Once per tab, so a reload keeps what the app wrote. */
const seed = (page, design) => page.addInitScript((d) => {
  if (sessionStorage.getItem('tint-seeded')) return
  sessionStorage.setItem('tint-seeded', '1')
  localStorage.setItem('vs-current-design', d)
}, JSON.stringify(design))

test.describe('Tint: a saved ramp on reopening', () => {
  test('a saved High contrast ramp shows its own hexes, writes nothing, and a control redraws it', async ({ page }) => {
    watch(page, 'designer reopening a saved ramp')
    const saved = hexes(OWN, 2, '300')
    const design = withRamp({ scale: saved, from: OWN })
    await signIn(page, { projects: [{ id: 'p1', name: 'Kept', design, createdAt: '2026-09-01T09:00:00.000Z', updatedAt: '2026-09-01T09:00:00.000Z' }] })
    await seed(page, { ...design, source: { projectId: 'p1' } })
    await go(page, '/create/tint')

    await expect(trigger(page)).toHaveAccessibleName('Your colour: 300')
    expect(await onScreen(page)).toEqual(saved)
    // Past the tool's own write delay (200 ms), so a write that is going to happen has.
    await page.waitForTimeout(700)
    expect((await stored(page, 'vs-current-design')).tints).toEqual(design.tints)
    const projects = Object.values(await stored(page, 'vs-projects'))[0]
    expect(projects[0].design.tints).toEqual(design.tints)
    expect(projects[0].updatedAt).toBe('2026-09-01T09:00:00.000Z')

    await page.getByRole('button', { name: 'Soft ends' }).click()
    await expect.poll(() => onScreen(page)).toEqual(hexes(OWN, 1, '300'))
  })

  for (const [name, from] of [['no record of its colour', undefined], ['another colour recorded', OTHER]]) {
    test(`a saved ramp with ${name} opens at 500 with 11 steps`, async ({ page }) => {
      watch(page, 'designer with an old ramp')
      await seed(page, withRamp({ scale: tintRampForHex(OWN, 9, 0, { at: '300' }).map((s) => s.hex.toLowerCase()), from }))
      await go(page, '/create/tint')
      await expect(trigger(page)).toHaveAccessibleName('Your colour: 500')
      await expect(page.locator('.tt-cell')).toHaveCount(11)
    })
  }

  for (const [width, height] of [[390, 844], [1440, 900]]) {
    test(`at ${width}: move to 300, save, leave and reopen, and the project page shows the same ramp`, async ({ page }) => {
      watch(page, `designer saving a ramp at ${width}px`)
      await page.setViewportSize({ width, height })
      await signIn(page, {})
      await seed(page, withRamp({}))
      await go(page, '/create/tint')
      await openTintControls(page)
      await page.getByRole('textbox', { name: 'Base colour 1 hex' }).fill(OWN)
      await trigger(page).click()
      await page.getByRole('option', { name: '300', exact: true }).click()
      await expect(trigger(page)).toHaveAccessibleName('Your colour: 300')
      const shown = await onScreen(page)
      expect(shown).toEqual(hexes(OWN, 0, '300'))
      if (width < 768) await page.keyboard.press('Escape')

      await page.locator('.tl-export-btn').click()
      await page.getByRole('menuitem', { name: 'Save to project', exact: true }).click()
      const dialog = page.getByRole('dialog', { name: 'Save tints to a project' })
      await dialog.getByRole('textbox', { name: 'Project name' }).fill('Brand tints')
      await dialog.getByRole('button', { name: 'Save', exact: true }).click()
      await expect(dialog).toHaveCount(0)

      // Leave, and forget the working copy, so what reopens comes from the saved project.
      await page.evaluate((d) => localStorage.setItem('vs-current-design', d), JSON.stringify(DEFAULT_DESIGN))
      await go(page, '/projects')
      await openProjectFromDashboard(page, 'Brand tints')
      const strip = page.locator('.pjv-tn > span')
      await expect(strip).toHaveCount(11)
      const drawn = await strip.evaluateAll((els) => els.map((el) => `#${getComputedStyle(el).backgroundColor.match(/\d+/g).slice(0, 3).map((n) => Number(n).toString(16).padStart(2, '0')).join('')}`))
      expect(drawn).toEqual(shown)

      await page.locator('a.pjv-go').first().click()
      await expect.poll(async () => (await stored(page, 'vs-current-design')).tints?.scale?.map((h) => h.toLowerCase())).toEqual(shown)
      await go(page, '/create/tint')
      await openTintControls(page)
      await expect(trigger(page)).toHaveAccessibleName('Your colour: 300')
      expect(await onScreen(page)).toEqual(shown)
    })
  }
})

test('the tints page draws a typed colour that is not in the palette, in Foundry, Fieldwork and Daybook', async ({ page }) => {
  test.setTimeout(120000) // the kit renderer draws every look in this process
  watch(page, 'Pro designer trying a colour before adding it')
  await signIn(page, { plan: 'pro' })
  await seed(page, withRamp({ scale: hexes(OWN, 0), from: OWN }))
  await routeKitPage(page, { plan: { id: 'pro' } })
  const sent = {}
  page.on('response', async (res) => {
    if (!res.url().includes('export=document')) return
    const asked = res.request().postDataJSON()
    if (res.status() !== 200) console.log('kit page', asked.theme, res.status())
    const answer = await res.json()
    sent[asked.theme] = { from: asked.design.tints?.from, html: String(answer.html || '').toLowerCase() }
  })
  await go(page, '/create/tint')
  await page.getByRole('textbox', { name: 'Base colour 1 hex' }).fill(OTHER)
  await expect(page.locator('.tt-cell[data-yours="true"]')).toHaveAttribute('title', `500 · ${OTHER}`)
  // the working copy now records the typed colour, which the palette does not hold
  await expect.poll(async () => (await stored(page, 'vs-current-design')).tints.from.toUpperCase()).toBe(OTHER)
  const shown = await onScreen(page)

  await page.getByRole('button', { name: 'Copy or save' }).click()
  await page.getByRole('menuitem', { name: 'Download tints page', exact: true }).click()
  const kits = ['38-foundry', '42-fieldwork', '43-daybook']
  await expect.poll(() => kits.filter((k) => sent[k]?.html).length, { timeout: 90000 }).toBe(3)
  for (const kit of kits) {
    expect(sent[kit].from?.toUpperCase(), `${kit}: the request names the colour its ramp was made from`).toBe(OTHER)
    const found = shown.filter((h) => sent[kit].html.includes(h))
    expect(found.length, `${kit} draws the typed ramp, found ${found.join(' ')}`).toBeGreaterThanOrEqual(5)
  }
})

// MUTATION: TintTool.jsx saving without `tune` -> red.
test('a ramp saved with its sliders moved reopens with them, and a control keeps them', async ({ page }) => {
  watch(page, 'designer coming back to a tuned ramp')
  await page.setViewportSize({ width: 390, height: 664 })
  await signIn(page, {})
  await seed(page, withRamp({}))
  await go(page, '/create/tint')
  await openTintControls(page)
  const slider = (name) => page.getByRole('slider', { name })
  for (let i = 0; i < 5; i += 1) await slider(/^Lightness/).press('ArrowRight')
  for (let i = 0; i < 5; i += 1) await slider(/^Saturation/).press('ArrowLeft')
  const set = [await slider(/^Lightness/).inputValue(), await slider(/^Saturation/).inputValue()]
  expect(set).not.toEqual(['0', '100'])
  const shown = await onScreen(page)
  await page.keyboard.press('Escape')
  await page.locator('.tl-export-btn').click()
  await page.getByRole('menuitem', { name: 'Save to project', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: 'Save tints to a project' })
  await dialog.getByRole('textbox', { name: 'Project name' }).fill('Tuned tints')
  await dialog.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(dialog).toHaveCount(0)

  // Forget this tab's own copy, so what reopens comes from the saved project.
  await page.evaluate((d) => { localStorage.setItem('vs-current-design', d); sessionStorage.removeItem('vs-tint-working') }, JSON.stringify(DEFAULT_DESIGN))
  await go(page, '/projects')
  await openProjectFromDashboard(page, 'Tuned tints')
  await page.locator('a.pjv-go').first().click()
  await expect.poll(async () => (await stored(page, 'vs-current-design')).tints?.scale?.map((h) => h.toLowerCase())).toEqual(shown)
  await go(page, '/create/tint')
  await openTintControls(page)
  expect(await onScreen(page)).toEqual(shown)
  expect([await slider(/^Lightness/).inputValue(), await slider(/^Saturation/).inputValue()]).toEqual(set)
})
