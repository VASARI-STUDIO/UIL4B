// /create/gradient: Random settings (the caret beside Random on a desktop, the Colours tab's
// "Random settings" button on a phone): Hue, Tone and Stops pills, a base colour (Pro), and Roll.
//
// Hue and Tone are judged on the stop hexes the page paints, with a colour conversion written
// out here (sRGB to OKLab to OKLCH), not by importing the product's own. A stop with chroma under
// 0.02 has no hue worth judging; a run must still have judged some stops, so a page that paints
// only greys cannot pass Warm or Cool. The control run (Hue Any) must leave the warm arc, or the
// arc check proves nothing.
//
// A Free account tries Random from a base colour: one roll shows, and the next press puts the
// gradient back and opens the Pro prompt.
//
// Retired with the old page: the Use chips, Back to the previous gradient (Undo, in the undo spec,
// is the page's one way back), the lock marks Back restored, and the old toolbar's Random-narrowed row.
//
// MUTATIONS (each turns the tests named red):
//   gradientRandom.js RANDOM_HUE_SPAN warm: [18, 72] -> [200, 260]    -> "Hue Warm ..."
//   gradientRandom.js RANDOM_CHROMA mono: [0.006, 0.012] -> [0.1, 0.14] -> "Hue Mono ..."
//   gradientRandom.js RANDOM_LIGHTNESS pale: [0.84, 0.95] -> [0.2, 0.4] -> "Tone Pale ..."
//   RandomMenu.jsx Stops pills: onPick no-op                           -> "Stops 2 and 4 ..."
//   GradientUseFirst.jsx onBase: `if (!gated('base'))` -> `if (true)`  -> "a Free account pressing Base colour ..."
import { test, expect } from './base.js'
import { signIn, watch } from './helpers.js'
import { controls, handles, openGradient, openRandomSettings, randomButton, showTab, stopHexes } from './gradient-controls.js'

// sRGB hex to OKLCH, from Ottosson's published matrices.
function oklch(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
  const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s
  const a = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s
  const bb = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s
  return { L, C: Math.hypot(a, bb), H: ((Math.atan2(bb, a) * 180) / Math.PI + 360) % 360 }
}
const inArc = ([from, to], H) => { let h = H; if (h < from) h += 360; return h <= to }
// OKLCH hue arcs. Random keeps blue and violet out of every roll, so Cool runs teal to green;
// the promise of each word is that it never paints the other's family.
const WARM = [345, 455] // reds, oranges and yellows: 345 up through 0 to 95
const COOL = [130, 230] // greens, teals and cyans
const PRESSES = 20

const pill = (menu, group, name) => menu.getByRole('group', { name: group, exact: true }).getByRole('button', { name, exact: true })

/** Choose a pill in Random settings, then put the popover away so Random can be pressed. */
async function choose(page, group, name) {
  const menu = await openRandomSettings(page)
  await pill(menu, group, name).click()
  await expect(pill(menu, group, name)).toHaveAttribute('aria-pressed', 'true')
  await page.keyboard.press('Escape')
  await expect(menu).toBeHidden()
}

/** Press Random `n` times and return every stop's OKLCH, with the press it came from. */
async function rolled(page, n) {
  const out = []
  for (let i = 0; i < n; i++) {
    await randomButton(page).click()
    for (const s of await stopHexes(page)) out.push({ press: i + 1, hex: s.hex, ...oklch(s.hex) })
  }
  return out
}

test.describe('Hue and Tone narrow what Random paints, at 1440', () => {
  test.use({ viewport: { width: 1440, height: 900 } })
  test.beforeEach(async ({ page }) => {
    watch(page, 'a designer asking Random for a kind of colour')
    await openGradient(page, { use: 'css' })
  })

  for (const [word, other, otherWord] of [['Warm', COOL, 'cool'], ['Cool', WARM, 'warm']]) {
    test(`Hue ${word}: no coloured stop of ${PRESSES} Randoms is ${otherWord}`, async ({ page }) => {
      await choose(page, 'Hue', word)
      const stops = await rolled(page, PRESSES)
      const judged = stops.filter((s) => s.C >= 0.02)
      expect(judged.length, 'enough stops had a hue to judge').toBeGreaterThan(PRESSES)
      const off = judged.filter((s) => inArc(other, s.H)).map((s) => `press ${s.press}: ${s.hex} hue ${s.H.toFixed(0)}`)
      expect(off, `${word} stops in the ${otherWord} arc`).toEqual([])
    })
  }

  test('Hue Mono: every stop of the Randoms is nearly grey', async ({ page }) => {
    await choose(page, 'Hue', 'Mono')
    const stops = await rolled(page, PRESSES)
    const vivid = stops.filter((s) => s.C >= 0.03).map((s) => `press ${s.press}: ${s.hex} chroma ${s.C.toFixed(3)}`)
    expect(vivid, 'stops with real colour in a Mono roll').toEqual([])
  })

  for (const [word, ok, why] of [['Pale', (s) => s.L >= 0.75, 'light (L 0.75 or more)'], ['Deep', (s) => s.L <= 0.5, 'dark (L 0.5 or less)']]) {
    test(`Tone ${word}: every stop of the Randoms is ${why}`, async ({ page }) => {
      await choose(page, 'Tone', word)
      const stops = await rolled(page, PRESSES)
      expect(stops.length).toBeGreaterThan(PRESSES)
      const off = stops.filter((s) => !ok(s)).map((s) => `press ${s.press}: ${s.hex} lightness ${s.L.toFixed(2)}`)
      expect(off, `stops that are not ${why}`).toEqual([])
    })
  }

  test('control: with Hue Any the same count of presses paints both warm and cool hues (so both checks can fail)', async ({ page }) => {
    const stops = (await rolled(page, PRESSES)).filter((s) => s.C >= 0.02)
    expect(stops.filter((s) => inArc(WARM, s.H)).length, 'Random with no Hue paints warm hues').toBeGreaterThan(0)
    expect(stops.filter((s) => inArc(COOL, s.H)).length, 'Random with no Hue paints cool hues').toBeGreaterThan(0)
  })
})

for (const screen of [{ w: 1440, h: 900, touch: false }, { w: 390, h: 844, touch: true }]) {
  test.describe(`Random settings at ${screen.w}px`, () => {
    test.use({ viewport: { width: screen.w, height: screen.h }, hasTouch: screen.touch, isMobile: screen.touch })

    test('the popover holds Hue, Tone and Stops pills, a Pro base colour and Roll', async ({ page }) => {
      watch(page, 'a designer opening Random settings')
      await openGradient(page, { use: 'css' })
      const menu = await openRandomSettings(page)
      for (const [group, names] of [['Hue', ['Any', 'Warm', 'Earth', 'Cool', 'Mono']], ['Tone', ['Any', 'Pale', 'Mid', 'Deep']], ['Stops', ['2', '3', '4']]]) {
        for (const name of names) await expect(pill(menu, group, name), `${group} ${name}`).toBeVisible()
      }
      await expect(menu.getByText('Base colour')).toBeVisible()
      await expect(menu.locator('.gu-pro').first()).toHaveText('Pro')
      await expect(menu.getByRole('button', { name: 'Roll', exact: true })).toBeVisible()
    })

    test('Stops 2 and 4 give two and four stops, and Roll rolls', async ({ page }) => {
      watch(page, 'a designer choosing how many stops Random makes')
      await openGradient(page, { use: 'css', type: 'linear' })
      // Keep shape holds the type: a roll that turned the gradient conic would need three stops.
      await showTab(page, 'Shape')
      const keep = controls(page).getByRole('button', { name: 'Keep shape', exact: true })
      await keep.click()
      await expect(keep).toHaveAttribute('aria-pressed', 'true')
      for (const n of [4, 2]) {
        const menu = await openRandomSettings(page)
        await pill(menu, 'Stops', String(n)).click()
        await expect(pill(menu, 'Stops', String(n))).toHaveAttribute('aria-pressed', 'true')
        await menu.getByRole('button', { name: 'Roll', exact: true }).click()
        await expect(menu, 'Roll puts the popover away').toBeHidden()
        await expect(handles(page)).toHaveCount(n)
        await randomButton(page).click()
        await expect(handles(page), 'Random keeps the count').toHaveCount(n)
      }
    })

    test('a Free account tries one roll from a base colour; the next press puts it back and opens the prompt', async ({ page }) => {
      watch(page, 'a free designer trying Random from a base colour')
      await signIn(page, { plan: 'free' })
      await openGradient(page, { use: 'css' })
      const before = await stopHexes(page)
      const menu = await openRandomSettings(page)
      await menu.getByLabel('Pick a base colour for Random').fill('#2F6BFF')
      await menu.getByRole('button', { name: 'Roll', exact: true }).click()
      await expect(menu).toBeHidden()
      const rolled = await stopHexes(page)
      expect(rolled, 'the try shows one roll').not.toEqual(before)
      const prompt = page.getByRole('dialog')
      await expect(prompt, 'no prompt until the next press').toHaveCount(0)
      await randomButton(page).click()
      await expect(prompt).toBeVisible()
      await expect(prompt).toContainText('You just tried Random from a base colour. Keep it with Pro.')
      await prompt.getByRole('button', { name: 'Maybe later' }).click()
      await expect(prompt).toBeHidden()
      expect(await stopHexes(page), 'the gradient is put back').toEqual(before)
    })
  })
}
