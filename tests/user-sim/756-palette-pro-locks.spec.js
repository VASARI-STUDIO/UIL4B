// What each person gets on the Palette page: signed out, on Free, and on Pro. Each Pro feature is tried by press, by keyboard, from saved
// data and from a link, and the page's own code is searched for what it should not hold.
import { test, expect } from './base.js'
import { go, signIn, watch } from './helpers.js'
import { openColourMenu, openPaletteTools } from './palette-helpers.js'

const TEN = ['14224A', '249EAF', 'F2C14E', '2563EB', 'C0392B', '6B7280', '10B981', 'F97316', 'D651A6', '7C3AED']
const link = (n) => `/create/palette?c=${TEN.slice(0, n).join(',')}`
const PRO_SYSTEMS = ['Analogous', 'Complementary', 'Split', 'Triadic', 'Tetradic', 'Custom']
const cols = (page) => page.locator('.pal-col')
const codes = (page) => page.locator('.pal-hex').allTextContents()
const saved = (page) => page.evaluate(() => (JSON.parse(localStorage.getItem('vs-current-design') || '{}').palette?.colors || []).length)
const start = async (page, who, path) => {
  watch(page, `${who} on the Palette page`)
  if (who !== 'signed out') await signIn(page, { plan: who })
  await go(page, path)
  await expect(cols(page).first()).toBeVisible()
}
const systemMenu = async (page) => {
  await page.locator('.pal-bar').getByRole('button', { name: /^System|Colour system/ }).click()
  return page.getByRole('menu', { name: 'Colour system' })
}

for (const who of ['signed out', 'free']) {
  test.describe(who, () => {
    // MUTATION: let a shared link through the trim, as it once was.
    test('a link with ten colours opens the free eight, says so, and nothing brings the other two back', async ({ page }) => {
      await start(page, who, link(10))
      await expect(cols(page)).toHaveCount(8)
      const note = page.locator('.plb-trimmed')
      await expect(note).toContainText('The first 8 of 10 colours are here. Pro shows all 10.')
      await expect.poll(() => saved(page), 'ten colours stayed saved').toBe(8)
      await note.getByRole('button', { name: 'See what Pro adds' }).click()
      await expect(page.getByRole('dialog', { name: /Room for 10 colours/ })).toBeVisible()
      await page.keyboard.press('Escape')
      await page.locator('.pal-bar').getByRole('button', { name: /^Randomise/ }).click()
      await expect(note, 'the line stays after the palette has changed').toHaveCount(0)
      await expect(cols(page)).toHaveCount(8)
      await page.keyboard.press('Control+z')
      await expect(cols(page), 'Undo gave back more than eight').toHaveCount(8)
      await (await openPaletteTools(page)).getByRole('menuitem', { name: 'History' }).click()
      const history = page.getByRole('menu', { name: 'Palette history' })
      await history.getByRole('menuitem').last().click()
      await expect(cols(page), 'History gave back more than eight').toHaveCount(8)
    })

    for (const how of ['press', 'keyboard']) {
      test(`a Pro colour system by ${how}: shown behind the offer, no code to read or copy, and gone on closing`, async ({ page }) => {
        await start(page, who, link(5))
        const before = await codes(page)
        const item = (await systemMenu(page)).getByRole('menuitemradio', { name: /^Triadic/ })
        if (how === 'press') await item.click()
        else { await item.focus(); await page.keyboard.press('Enter') }
        const offer = page.getByRole('dialog', { name: /Keep your Triadic palette/ })
        await expect(offer).toBeVisible()
        await expect(page.getByLabel('Code comes with Pro').first()).toBeAttached()
        const shown = await codes(page)
        expect(shown.filter((c) => /^#[0-9A-F]{6}/.test(c)).every((c) => before.includes(c)), 'a Pro colour shows its code').toBe(true)
        // The words, labels and titles of the page behind hold none of the tried colours either.
        const own = new Set(before.map((c) => c.slice(0, 7)))
        const said = await page.locator('.plb').evaluate((el) => [el.innerText, ...[...el.querySelectorAll('[aria-label],[title]')].flatMap((n) => [n.getAttribute('aria-label') || '', n.title || ''])].join(' ').match(/#[0-9A-Fa-f]{6}\b/g) || [])
        expect(said.map((c) => c.toUpperCase()).filter((c) => !own.has(c)), 'a tried code is in the page').toEqual([])
        await page.keyboard.press('Space')
        await page.waitForTimeout(1200)
        expect(await page.evaluate(() => JSON.parse(localStorage.getItem('vs-current-design')).palette.harmony), 'the trial was saved').toBe('auto')
        await page.keyboard.press('Escape')
        await expect(offer).toHaveCount(0)
        await expect.poll(() => codes(page)).toEqual(before)
      })
    }

    test('a ninth colour is offered with Pro, and its code waits too', async ({ page }) => {
      await start(page, who, link(8))
      await page.getByRole('button', { name: 'Add a colour' }).click()
      const offer = page.getByRole('dialog', { name: /Keep all 9 colours/ })
      await expect(offer).toBeVisible()
      expect((await codes(page)).at(-1)).not.toMatch(/[0-9A-F]{6}/)
      await page.keyboard.press('Escape')
      await expect(cols(page)).toHaveCount(8)
      expect(await saved(page)).toBeLessThanOrEqual(8)
    })

    test('a Pro system put into saved data opens in Auto, and Randomise stays on the free engine', async ({ page }) => {
      await page.addInitScript((c) => localStorage.setItem('vs-current-design', JSON.stringify({ palette: { base: c[0], harmony: 'triadic', extraColors: [], locked: [], activeIdx: 0, colors: c } })), TEN.slice(0, 5).map((h) => `#${h}`))
      await start(page, who, '/create/palette')
      await expect(page.locator('.plb-collapsed')).toContainText('Your saved palette is safe')
      await page.getByRole('button', { name: /^Randomise/ }).first().click()
      await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('vs-current-design')).palette.harmony)).toBe('auto')
    })

    test('Explore: three variations, the free library, and no locked colours in the page', async ({ page }) => {
      const asked = []
      page.on('request', (r) => { if (/library=/.test(r.url())) asked.push(r.url()) })
      await start(page, who, link(5))
      await page.getByRole('button', { name: /^Explore/ }).first().click()
      const tiles = page.locator('.pal-tile')
      await expect(tiles).toHaveCount(3)
      await expect(page.locator('.pal-expro')).toContainText('7 more ways to shift it')
      await page.getByRole('tab', { name: 'Palettes' }).click()
      await expect(tiles).toHaveCount(40)
      await expect(page.locator('.pal-exmore')).toContainText('more palettes with Pro')
      await page.getByRole('tab', { name: 'Brands' }).click()
      await expect(tiles).toHaveCount(7)
      await page.locator('.pal-exsearch input').fill('slack')
      await expect(tiles).toHaveCount(0)
      const row = page.getByRole('button', { name: 'Slack, comes with Pro' })
      await expect(row).toBeVisible()
      expect(await row.evaluate((el) => el.outerHTML), 'a locked brand carries a colour').not.toMatch(/#[0-9a-f]{6}|rgb\(/i)
      await row.focus()
      await page.keyboard.press('Enter')
      await expect(page.getByRole('dialog', { name: /Load Slack’s colours/ })).toBeVisible()
      expect(asked, 'the Pro library was asked for').toEqual([])
    })

    test('Nearest: one line and no match, and the colour lists are never asked for', async ({ page }) => {
      const asked = []
      page.on('request', (r) => { if (/tailwind|munsell|iscc|material.*json|nearest.*json/i.test(r.url())) asked.push(r.url()) })
      await start(page, who, link(5))
      await (await openColourMenu(page, 1)).getByRole('menuitem', { name: /^Nearest/ }).click()
      const dock = page.locator('.pal-dock')
      await expect(dock).toContainText('With Pro, match #249EAF')
      await expect(dock.getByRole('link', { name: 'See what Pro adds' })).toHaveAttribute('href', '/plans')
      await expect(dock.locator('.pal-near')).toHaveCount(0)
      expect(asked).toEqual([])
    })
  })
}

test.describe('Pro', () => {
  test('ten colours from a link, every system, every variation, every brand and Nearest are open, with no offers', async ({ page }) => {
    await start(page, 'pro', link(10))
    await page.waitForTimeout(1500)
    await expect(cols(page)).toHaveCount(10)
    await expect(page.locator('.plb-trimmed')).toHaveCount(0)
    for (const name of PRO_SYSTEMS) {
      await (await systemMenu(page)).getByRole('menuitemradio', { name: new RegExp(`^${name}`) }).click()
      await expect(page.locator('.pal-hex').first()).toHaveText(/^#[0-9A-F]{6}/)
      await expect(page.getByRole('dialog')).toHaveCount(0)
    }
    await page.getByRole('button', { name: /^Explore/ }).first().click()
    await expect(page.locator('.pal-tile')).toHaveCount(10)
    await page.getByRole('tab', { name: 'Brands' }).click()
    await expect(page.locator('.pal-tile')).toHaveCount(37)
    await expect(page.locator('.pal-exlocked')).toHaveCount(0)
    await page.keyboard.press('Escape')
    await (await openColourMenu(page, 1)).getByRole('menuitem', { name: /^Nearest/ }).click()
    await expect(page.locator('.pal-near button')).toHaveCount(5)
    await expect(page.getByText('See what Pro adds')).toHaveCount(0)
  })
})
