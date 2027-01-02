// The Palette preview on the shared frame (tool-previews/PreviewStage): UI L4B's own App screen,
// scene switching, the roles layer, dark, the phone sheet, and chrome sizes.
//
// The Palette preview opens on the Kettlebird website scene (tab "Website"), so a test of another scene picks it by
// tab name first. Kettlebird's own checks are in 613-palette-kettlebird.spec.js.
//
// Seen to fail (make each break, watch the named test fail, restore):
//   1  in scenes.jsx rename the `pp-krow` class back to `pp-kit`: "the App screen shows its kit table and the chart" fails
//   2  in PreviewStage.jsx start rolesOn as true: "roles start off, then rings and the footer trace appear" fails
//   3  in stage.css set `.ps-seg button` height to 36px: "chrome targets are 44px and text is 12px or more" fails
//   4  in tokens.js drop the `settle(` calls: "dark repaints the scene on a dark page" fails
import { test, expect } from './base.js'
import { go, signIn, watch } from './helpers.js'
import { clickPaletteAction } from './palette-helpers.js'

const COLORS = ['#20838d', '#2994c7', '#5b89d7', '#8a9fea', '#0f3a4a']

async function open(page, extra, colors = COLORS) {
  await page.addInitScript((cols) => {
    const raw = localStorage.getItem('vs-current-design')
    const design = raw ? JSON.parse(raw) : {}
    design.palette = {
      ...(design.palette || {}),
      base: cols[0], harmony: 'auto', extraColors: [], activeIdx: 0,
      colors: cols, baseColors: cols,
      globalAdjust: { h: 0, s: 0, b: 0, temp: 0 }, locked: [],
    }
    localStorage.setItem('vs-current-design', JSON.stringify(design))
  }, colors)
  await signIn(page, { plan: 'pro' })
  await go(page, '/create/palette')
  if (extra) await extra(page)
  await clickPaletteAction(page, 'Preview')
  const dialog = page.getByRole('dialog', { name: 'Palette preview' })
  await expect(dialog).toBeVisible()
  return dialog
}

// Opens a scene by its tab name: the tab on desktop, the Previews sheet on a phone.
async function pick(dialog, name) {
  const re = new RegExp(`^${name}`)
  const tab = dialog.getByRole('tab', { name: re })
  if (await tab.isVisible()) {
    await tab.click()
    await expect(tab).toHaveAttribute('aria-selected', 'true')
    return
  }
  // The phone sheet closes on a pick, so the caller checks the scene itself.
  const sheet = dialog.getByRole('dialog', { name: 'Previews' })
  await dialog.locator('.ps-pick').click()
  await sheet.getByRole('tab', { name: re }).click()
  await expect(sheet).toHaveCount(0)
}

const lum = (rgb) => {
  const [r, g, b] = rgb.match(/\d+(\.\d+)?/g).slice(0, 3).map((v) => { const c = v / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4 })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

test.describe('desktop', () => {
  test.use({ viewport: { width: 1440, height: 900 } })

  test('the App screen shows its kit table and the chart, and fills the stage', async ({ page }) => {
    watch(page, 'someone opening the palette preview')
    const dialog = await open(page)
    await expect(dialog.getByRole('tab', { name: /^Website/ }), 'Kettlebird opens first').toHaveAttribute('aria-selected', 'true')
    await pick(dialog, 'App screen')
    await expect(dialog.getByRole('tab', { name: /App screen/ })).toHaveAttribute('aria-selected', 'true')
    const scene = dialog.locator('.pps')
    await expect(scene).toBeVisible()
    const table = scene.locator('.pp-k')
    await expect(table.locator('tbody tr')).toHaveCount(4)
    const [tw, cw] = await Promise.all([table.boundingBox(), scene.locator('.pp-krows').boundingBox()])
    expect(tw.width, 'the kit table collapsed').toBeGreaterThan(300)
    expect(tw.width, 'the table spills out of its card').toBeLessThanOrEqual(cw.width + 1)
    await expect(scene.locator('[data-chart]')).toBeVisible()
    const stage = await dialog.locator('.ps-panes').boundingBox()
    const sc = await scene.boundingBox()
    expect(sc.height, 'blank canvas under the scene').toBeGreaterThanOrEqual(stage.height - 2)
  })

  test('the scene paints the palette, not the app: Primary is the palette primary', async ({ page }) => {
    const dialog = await open(page)
    await pick(dialog, 'App screen')
    const bg = await dialog.locator('.pps .pp-pri').first().evaluate((el) => getComputedStyle(el).backgroundColor)
    expect(bg).toBe('rgb(32, 131, 141)')
  })

  test('switching scenes swaps the scene and keeps the theme', async ({ page }) => {
    const dialog = await open(page)
    for (const [name, cls] of [['Website', '.kb'], ['Hotel site', '.tm'], ['Orders dashboard', '.tr'], ['Poster', '.lt'], ['Social post', '.mg'], ['Web page', '.pp-web'], ['Social card', '.pp-soc'], ['App screen', '.pp-app']]) {
      await dialog.getByRole('tab', { name: new RegExp(name) }).click()
      await expect(dialog.locator(`.pps${cls}`)).toBeVisible()
    }
  })

  test('roles start off, then rings and the footer trace appear', async ({ page }) => {
    const dialog = await open(page)
    await expect(dialog.locator('.ps-ring')).toHaveCount(0)
    await expect(dialog.locator('.ps-rtag')).toHaveCount(0)
    await expect(dialog.locator('.ps-trace .ps-vh')).toHaveCount(0)
    await dialog.locator('.ps-tog').click()
    await expect(dialog.locator('.ps-tog')).toHaveAttribute('aria-pressed', 'true')
    await dialog.locator('.ps-lg').first().click()
    await expect(dialog.locator('.ps-rtag')).toHaveCount(0)
    await expect(dialog.locator('.ps-trace[role="status"]')).toHaveCount(1)
    await expect(dialog.locator('.ps-trace .ps-vh')).toContainText(/used in \d+ places?/)
    await expect(dialog.locator('.ps-trace [aria-hidden="true"]')).toHaveText(/^\d+ places?$/)
    expect(await dialog.locator('.ps-ring').count()).toBeGreaterThan(0)
  })

  // Palette passes none of the frame's new optional props (checkLabel, defaultCheck, check, overlay,
  // footerActions, inline), so it keeps those defaults. Its flag is the ok flag when every brand colour passes as text.
  test('Palette keeps the frame defaults: a titled dialog with Close, "Show roles" off, no overlay, and the ok flag when the brand colours pass', async ({ page }) => {
    const dialog = await open(page, null, ['#0f3a4a', '#1d4f6f', '#2a4d8f', '#3b3b7a', '#10304a'])
    await expect(dialog.getByRole('heading', { name: 'Preview' })).toBeVisible()
    await expect(dialog.getByRole('button', { name: 'Close preview' })).toBeVisible()
    await expect(dialog.locator('.ps--inline')).toHaveCount(0)
    const toggle = dialog.locator('.ps-tog')
    await expect(toggle).toHaveText('Show roles')
    await expect(toggle).toHaveAttribute('aria-pressed', 'false')
    await expect(dialog.locator('.ps-flag.is-ok')).toHaveText(/Brand colours pass as text/)
    await expect(dialog.locator('.ps-overlay')).toHaveCount(0)
    await expect(dialog.locator('.ps-foot .ps-acts')).toHaveCount(0)
  })

  // The flag now reads the pairs the scene paints (worstText): Primary as the lifted text colour, Secondary and Accent as
  // the ink on the can fill. A pale brand colour is lifted until it reads, so it passes; the failing sentence cannot be reached
  // from the UI with a real palette (3000 random palettes found none), so the unit file palette-legend-pairs holds it.
  test('a palette of pale brand colours still gets the ok flag, because the scene lifts the Primary text colour', async ({ page }) => {
    const dialog = await open(page, null, ['#f6e58d', '#f9ebb0', '#fbe6a2', '#f3f0c0', '#fdf5d0'])
    await expect(dialog.locator('.ps-flag.is-ok')).toHaveText(/Primary lifted for text/)
    await expect(dialog.locator('.ps-note [role="status"]')).toHaveText(/^Primary is lifted to #[0-9a-f]{6} for text; as picked it's \d\.\d:1 on /)
    const ratios = await dialog.locator('.ps-chips .ps-lg em').allTextContents()
    expect(ratios.length, 'chips show a ratio').toBeGreaterThanOrEqual(2)
    for (const r of ratios) expect(parseFloat(r.replace(/^\w+\s/, '')), `chip ${r}`).toBeGreaterThanOrEqual(4.5)
  })

  test('dark repaints the scene on a dark page', async ({ page }) => {
    const dialog = await open(page)
    const bg = () => dialog.locator('.pps').evaluate((el) => getComputedStyle(el).backgroundColor)
    const light = await bg()
    await dialog.getByRole('group', { name: 'Preview theme' }).getByRole('button', { name: /dark/i }).click()
    const dark = await bg()
    expect(light).not.toBe(dark)
    expect(lum(dark)).toBeLessThan(0.05)
    // Kettlebird's page is the palette's Subtle washed toward white (about 0.70 here), not white.
    expect(lum(light)).toBeGreaterThan(0.5)
  })

  test('chrome targets are 44px and text is 12px or more', async ({ page }) => {
    const dialog = await open(page)
    // It opens with a small zoom: measure once that has finished. What follows the scroll has no end to wait for.
    await dialog.evaluate((el) => Promise.all(el.getAnimations({ subtree: true }).filter((a) => a.timeline === document.timeline && a.effect?.getTiming().iterations !== Infinity).map((a) => a.finished.catch(() => {}))))
    const bad = await dialog.evaluate((root) => {
      const out = []
      for (const el of root.querySelectorAll('.ps button, .ps [role="tab"]')) {
        const b = el.getBoundingClientRect()
        // Inside a scene is a sample site drawn to scale, not the app's own chrome: a mouse needs 24px there.
        const floor = el.closest('.pps') ? 24 : 43.5
        if (b.width && b.height < floor) out.push(`${el.className || el.tagName} ${Math.round(b.height)}px`)
      }
      for (const el of root.querySelectorAll('.ps *:not(.pps):not(.pps *)')) {
        if (![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue
        const fs = parseFloat(getComputedStyle(el).fontSize)
        if (fs < 12) out.push(`${el.className || el.tagName} text ${fs}px`)
      }
      return out
    })
    expect(bad).toEqual([])
  })
})

test.describe('phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })

  test('the App screen lists three kits, the chart and the sheet picks a scene', async ({ page }) => {
    // clickPaletteAction opens More tools itself when the Preview button is not inline.
    const dialog = await open(page)
    await pick(dialog, 'App screen')
    const scene = dialog.locator('.pps')
    await expect(scene.locator('.pp-krow')).toHaveCount(3)
    const rows = await scene.locator('.pp-krow').evaluateAll((els) => els.map((e) => e.getBoundingClientRect().top))
    expect(new Set(rows.map(Math.round)).size, 'kit rows stacked on top of each other').toBe(3)
    await expect(scene.locator('[data-chart]')).toBeAttached()
    await dialog.locator('.ps-pick').click()
    const sheet = dialog.getByRole('dialog', { name: 'Previews' })
    await expect(sheet).toBeVisible()
    for (const row of await sheet.locator('[role="tab"]').all()) expect((await row.boundingBox()).height).toBeGreaterThanOrEqual(44)
    await sheet.getByRole('tab', { name: /Web page/ }).click()
    await expect(dialog.locator('.pps.pp-web')).toBeVisible()
  })
})
