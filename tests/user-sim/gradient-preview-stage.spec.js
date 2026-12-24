// /create/gradient: the Preview dialog on the shared PreviewStage frame.
//
//   - Hero is the default scene and the footer flag carries the lowest white-text ratio. "Check text"
//     is off while the text passes and on when it fails: the text block is ringed and the tag explains;
//   - when the check fails, "Move text up" and "Add scrim" are offered; each changes the preview
//     scene only (the page's own CSS is untouched), and the scrim rides along in the copied CSS;
//   - Social card, App icon and Spec card are the other scenes; the old thumbnails are gone;
//   - Dark swaps the scene's theme; at 390 the dialog is the phone sheet;
//   - no chrome text is under 12px and every control is at least 44px.
// Captures go to .claude/scratch/gradient/<scene>-<width>-<theme>.png.
//
// MUTATIONS (each turns the tests named red):
//   the check defaulting to on                                 -> "opens on the Hero uncovered, with the result in the footer"
//   the footer flag using the error colour when it passes      -> "opens on the Hero uncovered, with the result in the footer"
//   textCheck ignoring the scrim                               -> "Add scrim lifts the ratio ..."
//   the scrim rule left out of the copied CSS                  -> "Add scrim lifts the ratio ..."
//   Move text up not moving the block                          -> "Move text up moves the block ..."
//   a retired thumbnail back in the scene list                 -> "the scenes are Hero, Social card, App icon and Spec card"
//   a control under 44px or chrome text under 12px             -> "the chrome keeps its floors"
//   a Mesh or orb load calling setPreview (opening the dialog) -> "loading a ... link leaves the dialog closed"
//   Copy CSS dropped from the phone dock                       -> "Copy CSS sits in the dock at 390 x 844 and copies"
import fs from 'node:fs'
import path from 'node:path'
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'

const ROUTE = '/create/gradient'
// Dark at the top, bright at the bottom: the hero's text starts on the dark end and runs into the bright.
const FAILING = {
  type: 'Linear', angle: 180, space: 'oklch', source: 'own',
  stops: [{ color: '#0F0F10', position: 0 }, { color: '#E9FF64', position: 55 }, { color: '#FFFFFF', position: 100 }],
}
const PASSING = {
  type: 'Linear', angle: 160, space: 'oklch', source: 'own',
  stops: [{ color: '#0F0F10', position: 0 }, { color: '#2A60E8', position: 60 }, { color: '#1E2A78', position: 100 }],
}
const SCRATCH = path.resolve(process.cwd(), '.claude/scratch/gradient')

const seed = (page, gradient) => page.addInitScript((g) => { localStorage.setItem('vs-current-design', JSON.stringify({ gradient: g })) }, gradient)

async function openPreview(page, gradient) {
  await seed(page, gradient)
  await go(page, ROUTE)
  await expect(page.getByRole('heading', { level: 1, name: 'Gradient' })).toBeVisible()
  await page.getByRole('button', { name: 'Preview' }).click()
  const dialog = page.getByRole('dialog', { name: 'Gradient preview' })
  await expect(dialog).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
  await expect(dialog.locator('.ps-flag').first()).toBeVisible()
  return dialog
}

const flagRatio = async (dialog) => {
  const text = await dialog.locator('.ps-flag').first().innerText()
  return { text, value: Number(/(\d+\.\d):1/.exec(text)[1]) }
}
const shot = async (page, name) => { fs.mkdirSync(SCRATCH, { recursive: true }); await page.screenshot({ path: path.join(SCRATCH, `${name}.png`) }) }

test.describe('Gradient preview at 1440', () => {
  test.beforeEach(({ page }) => { watch(page, 'a designer checking their gradient as a hero, a card and an icon') })

  test('opens on the Hero uncovered, with the result in the footer', async ({ page }) => {
    const dialog = await openPreview(page, PASSING)
    await expect(dialog.getByRole('tab', { name: /^Hero/ })).toHaveAttribute('aria-selected', 'true')
    const toggle = dialog.getByRole('button', { name: 'Check text' })
    await expect(toggle).toHaveAttribute('aria-pressed', 'false')
    await expect(dialog.locator('.gpv-ring')).toHaveCount(0)
    await expect(dialog.getByRole('heading', { name: 'Colour, type and icons in one brand kit.' })).toBeAttached()
    await expect(dialog.getByText('Start free').first()).toBeAttached()
    await expect(dialog.getByText('See the tools')).toBeAttached()
    const { text } = await flagRatio(dialog)
    expect(text).toMatch(/^Hero text \d+\.\d:1$/)
    const colour = await dialog.locator('.ps-flag').first().evaluate((el) => getComputedStyle(el).color)
    const ok = await page.evaluate(() => { const p = document.createElement('i'); p.style.color = 'var(--ok-strong)'; document.body.appendChild(p); const c = getComputedStyle(p).color; p.remove(); return c })
    expect(colour).toBe(ok)
    await shot(page, 'hero-1440-light')
    await toggle.click()
    await expect(dialog.locator('.gpv-tag')).toContainText('White text: lowest')
    await expect(dialog.locator('.gpv-tag')).toContainText('Approximate')
  })

  test('a failing check opens by itself, and can be switched off and on again', async ({ page }) => {
    const dialog = await openPreview(page, FAILING)
    await expect(dialog.locator('.gpv-ring')).toBeVisible()
    const toggle = dialog.getByRole('button', { name: 'Check text' })
    await toggle.click()
    await expect(dialog.locator('.gpv-ring')).toHaveCount(0)
    await expect(dialog.locator('.ps-flag').first(), 'the result stays in the footer').toBeVisible()
    await toggle.click()
    await expect(dialog.locator('.gpv-ring')).toBeVisible()
  })

  test('Add scrim lifts the ratio, changes only the preview and rides along in the copied CSS', async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write'])
    const dialog = await openPreview(page, FAILING)
    await expect(dialog.locator('.ps-flag:not(.is-ok)')).toBeVisible()
    const before = await flagRatio(dialog)
    expect(before.value).toBeLessThan(4.5)
    const pageCss = await page.evaluate(() => document.querySelector('.grd-canvas').style.background)
    await shot(page, 'hero-fail-1440-light')
    const scrim = dialog.getByRole('button', { name: 'Add scrim' })
    await scrim.click()
    await expect(scrim).toHaveAttribute('aria-pressed', 'true')
    await expect(dialog.locator('[data-scrim]')).toBeAttached()
    const after = await flagRatio(dialog)
    expect(after.value).toBeGreaterThan(before.value)
    await shot(page, 'hero-scrim-1440-light')
    await dialog.getByRole('button', { name: 'Copy CSS' }).click()
    await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toContain('Scrim behind the hero text')
    const copied = await page.evaluate(() => navigator.clipboard.readText())
    expect(copied).toContain('linear-gradient')
    expect(copied).toContain('.hero-text::before')
    // The page's own gradient is not touched.
    await page.keyboard.press('Escape')
    expect(await page.evaluate(() => document.querySelector('.grd-canvas').style.background)).toBe(pageCss)
    await page.getByRole('button', { name: 'Preview' }).click()
    await dialog.getByRole('tab', { name: /^Spec card/ }).click()
    await dialog.getByRole('button', { name: 'Copy CSS' }).click()
    await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).not.toContain('Scrim')
  })

  test('Move text up moves the block to a better place', async ({ page }) => {
    const dialog = await openPreview(page, FAILING)
    const block = () => dialog.locator('.gp-text').evaluate((el) => el.getBoundingClientRect().top)
    const was = await block()
    const before = await flagRatio(dialog)
    const move = dialog.getByRole('button', { name: 'Move text up' })
    await move.click()
    await expect(move).toHaveAttribute('aria-pressed', 'true')
    const after = await flagRatio(dialog)
    expect(after.value).toBeGreaterThanOrEqual(before.value)
    expect(await block()).toBeLessThan(was)
    await shot(page, 'hero-moved-1440-light')
    await move.click()
    await expect(move).toHaveAttribute('aria-pressed', 'false')
    expect(Math.abs(await block() - was)).toBeLessThan(2)
  })

  test('the scenes are Hero, Social card, App icon and Spec card', async ({ page }) => {
    const dialog = await openPreview(page, PASSING)
    await expect(dialog.getByRole('tab')).toHaveText([/^Hero/, /^Social card/, /^App icon/, /^Spec card/])
    await dialog.getByRole('tab', { name: /^Social card/ }).click()
    await expect(dialog.getByText('UI L4B Learn')).toBeAttached()
    await expect(dialog.getByText('Colour contrast and the WCAG thresholds')).toBeAttached()
    const social = await dialog.locator('.gp-social').boundingBox()
    expect(social.width / social.height).toBeCloseTo(1200 / 630, 1)
    await shot(page, 'social-1440-light')
    await dialog.getByRole('tab', { name: /^App icon/ }).click()
    await expect(dialog.locator('.gp-icons figure')).toHaveCount(6)
    // 60 px icons are drawn at true size when the stage does not scale (1000 wide fits at 1440).
    await expect(dialog.locator('.gp-wall .gp-ic')).toHaveCount(2)
    await shot(page, 'icon-1440-light')
    await dialog.getByRole('tab', { name: /^Spec card/ }).click()
    await expect(dialog.locator('.gp-spec tbody tr')).toHaveCount(5)
    await expect(dialog.locator('.gp-spec pre')).toContainText('linear-gradient')
    await shot(page, 'spec-1440-light')
    await expect(page.getByRole('group', { name: 'Preview as' })).toHaveCount(0)
  })

  test('Dark swaps the scene theme', async ({ page }) => {
    const dialog = await openPreview(page, PASSING)
    await dialog.getByRole('tab', { name: /^Spec card/ }).click()
    const bg = () => dialog.locator('.gp-spec').evaluate((el) => getComputedStyle(el).backgroundColor)
    const light = await bg()
    await dialog.getByRole('group', { name: 'Preview theme' }).getByRole('button', { name: 'Dark' }).click()
    expect(await bg()).not.toBe(light)
    await shot(page, 'spec-1440-dark')
    await dialog.getByRole('tab', { name: /^Hero/ }).click()
    await shot(page, 'hero-1440-dark')
  })

  test('the chrome keeps its floors', async ({ page }) => {
    const dialog = await openPreview(page, FAILING)
    const bad = await dialog.evaluate((root) => {
      const out = []
      for (const el of root.querySelectorAll('*')) {
        if (el.closest('.tp-viewport') || el.closest('svg')) continue
        const own = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())
        if (own && parseFloat(getComputedStyle(el).fontSize) < 12) out.push(`${el.className || el.tagName}: text under 12px`)
      }
      for (const el of root.querySelectorAll('button')) {
        if (el.closest('.tp-viewport')) continue
        const r = el.getBoundingClientRect()
        if (r.height && r.height < 43.5) out.push(`${el.textContent.trim() || el.ariaLabel}: ${r.height}px high`)
      }
      return out
    })
    expect(bad).toEqual([])
  })
})

test.describe('Gradient preview at 390', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })
  test.beforeEach(({ page }) => { watch(page, 'a designer checking their gradient on a phone') })

  test('Copy CSS sits in the dock at 390 x 844 and copies', async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write'])
    const dialog = await openPreview(page, PASSING)
    const copy = dialog.locator('.ps-dock').getByRole('button', { name: 'Copy CSS' })
    await expect(copy).toBeVisible()
    expect((await copy.boundingBox()).height).toBeGreaterThanOrEqual(44)
    await expect(dialog.getByRole('button', { name: 'Copy CSS' })).toHaveCount(1)
    await copy.click()
    await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toContain('linear-gradient')
  })

  test('the phone sheet opens on the Hero with the check on and 44px targets', async ({ page }) => {
    const dialog = await openPreview(page, FAILING)
    const toggle = dialog.getByRole('button', { name: 'Check text' })
    await expect(toggle).toHaveAttribute('aria-pressed', 'true')
    expect((await toggle.boundingBox()).height).toBeGreaterThanOrEqual(44)
    await expect(dialog.locator('.ps-flag')).toBeVisible()
    // The fixes open from the dock, so the warning never covers the headline.
    const open = dialog.locator('.ps-dock').getByRole('button', { name: 'Fix text' })
    expect((await open.boundingBox()).height).toBeGreaterThanOrEqual(44)
    await expect(dialog.getByRole('button', { name: 'Add scrim' })).toHaveCount(0)
    await open.click()
    const fix = dialog.getByRole('button', { name: 'Add scrim' })
    expect((await fix.boundingBox()).height).toBeGreaterThanOrEqual(44)
    await shot(page, 'hero-390-light')
    await dialog.getByRole('group', { name: 'Preview theme' }).getByRole('button', { name: 'Dark' }).click()
    await shot(page, 'hero-390-dark')
    const sideways = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)
    expect(sideways).toBe(false)
  })
})

test.describe('Loading a link', () => {
  test.use({ viewport: { width: 1440, height: 900 } })
  const STOPS = 'gs=F5AB66-0_D84674-38_403174-68_173E50-100&ga=48'

  for (const [name, query] of [['Mesh gradient', 'gt=mesh'], ['orb style', 'gt=conic&st=orb']]) {
    test(`loading a ${name} link leaves the dialog closed`, async ({ page }) => {
      watch(page, 'a designer opening a shared gradient link')
      await go(page, `${ROUTE}?${STOPS}&${query}`)
      await expect(page.getByRole('heading', { level: 1, name: 'Gradient' })).toBeVisible()
      await expect(page.getByRole('button', { name: 'Fill style: Plain' })).toBeVisible()
      // The dialog is a lazy chunk: let the load toast show and the network settle, so an
      // opened dialog would already be on screen when this checks.
      await expect(page.getByText(/^Loaded /).first()).toBeVisible()
      await page.waitForLoadState('networkidle')
      await expect(page.getByRole('dialog')).toHaveCount(0)
    })
  }
})

test.describe('Spec card stops', () => {
  test.use({ viewport: { width: 1440, height: 900 } })
  const stopsOf = (colors) => ({
    type: 'Linear', angle: 90, space: 'oklch', source: 'own',
    stops: colors.map((color, i) => ({ color, position: Math.round((i * 100) / (colors.length - 1)) })),
  })
  const FIVE = ['#FFD84D', '#F0436A', '#6E6BFF', '#22C55E', '#0EA5E9']

  test('a five-stop gradient lists all five hexes on the Spec card, inside the line', async ({ page }) => {
    watch(page, 'a designer reading the stops off the spec card')
    const dialog = await openPreview(page, stopsOf(FIVE))
    await dialog.getByRole('tab', { name: /^Spec card/ }).click()
    await expect(dialog.getByText(`Stops: ${FIVE.join(', ')}`)).toBeVisible()
    await expect(dialog.locator('.gp-sw--hex span')).toHaveText(FIVE)
    const fits = await page.evaluate(() => { const l = document.querySelector('.gp-sw--hex'); return l.scrollWidth <= l.clientWidth })
    expect(fits, 'the hex line does not overflow').toBe(true)
  })

  test('nine stops stay inside the Spec card line', async ({ page }) => {
    watch(page, 'a designer with a many-stop gradient')
    const nine = Array.from({ length: 9 }, (_, i) => `#${(i * 28).toString(16).padStart(2, '0').repeat(3)}`.toUpperCase())
    const dialog = await openPreview(page, stopsOf(nine))
    await dialog.getByRole('tab', { name: /^Spec card/ }).click()
    expect(await dialog.locator('.gp-sw--hex span').count()).toBeGreaterThanOrEqual(5)
    const fits = await page.evaluate(() => { const l = document.querySelector('.gp-sw--hex'); return l.scrollWidth <= l.clientWidth })
    expect(fits, 'the hex line does not overflow').toBe(true)
  })
})
