// THE GRADIENT TOOL'S OPENING LOOK AND ITS PRESETS.
//
// 1. A first visit opens on the first preset: a mesh with Grain, its points shown without the chosen
//    one's ring and tag until a point is pointed at, focused or tapped. Reset brings it back.
// 2. The fill style is part of the gradient: it survives a reload, and Undo gives the last one back.
// 3. A link made before the soft mesh or saved fills draws as it did: straight fades, no fill.
// 4. Copy CSS with Grain carries the grain, and draws what the tool draws.
// 5. Every preset can be picked at each size, in both themes, and is then marked chosen.
// 6. On a phone on its side Remove sits beside the colour bar, down to two points, and says why there.
// 7. With no SVG for a mesh, the panel says how to get one and does it in a press.
//
// BREAK: OPENING_GRADIENT = PRESETS[4] (1); drop `quiet` (1); drop fill from savedGradient (2) or
// snapshotLook (2); drop the `soft` test in meshBackground (3); drop grainCssText (4); drop
// `sideways` (6); drop the Switch row (7).
import { test, expect } from './base.js'
import { go, watch } from './helpers.js'
import { PRESETS } from '../../src/data/gradientPresets.js'

const OPEN = '/create/gradient'
const discs = (page) => page.locator('.grd-stage .grd-disc')
const paint = (page) => page.locator('.grd-stage .grd-fx').first().evaluate((el) => el.style.getPropertyValue('--fx-paint') || getComputedStyle(el).getPropertyValue('--fx-paint'))
const points = (page) => page.locator('.grd-points button')
const arrive = async (page, who, url = OPEN) => {
  watch(page, who)
  await go(page, url)
  await expect(page.locator('.grd-stage')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
}
const openPresets = async (page, phone) => {
  if (phone) {
    await page.getByRole('button', { name: 'More', exact: true }).first().click()
    await page.getByRole('menuitem', { name: 'Presets' }).click()
  } else await page.getByRole('button', { name: 'Presets', exact: true }).click()
  await expect(page.locator('.grd-ps')).toBeVisible()
}

test.describe('the opening', () => {
  test.use({ viewport: { width: 1440, height: 900 } })

  test('is a quiet mesh with grain, and a pointer on a point brings its controls', async ({ page }) => {
    await arrive(page, 'a first-time visitor')
    await expect(page.locator('.grd-tabs').getByRole('button', { name: 'Mesh' })).toHaveAttribute('aria-pressed', 'true')
    await expect(page.locator('.grd-stage .grd-fx[data-fx="grain"]')).toBeVisible()
    await expect(discs(page)).toHaveCount(5)
    await expect(page.locator('.grd-stage .grd-tag')).toHaveCount(0)
    await expect(page.locator('.grd-stage .grd-ring')).toHaveCount(0)
    await discs(page).first().hover()
    await expect(page.locator('.grd-stage .grd-tag')).toBeVisible()
    await expect(page.locator('.grd-stage .grd-ring')).toHaveCount(1)
  })

  test('comes back with Reset after a change', async ({ page }) => {
    await arrive(page, 'someone who made a mess')
    const first = await paint(page)
    await page.locator('.grd-tabs').getByRole('button', { name: 'Linear' }).click()
    await expect(points(page)).toHaveCount(0)
    await page.getByRole('button', { name: 'More', exact: true }).first().click()
    await page.getByRole('menuitem', { name: /^Reset/ }).click()
    await expect(points(page)).toHaveCount(5)
    expect(await paint(page)).toBe(first)
  })

  test('the fill is kept on reload and Undo brings the last one back', async ({ page }) => {
    await arrive(page, 'someone choosing a fill style')
    await openPresets(page)
    await page.locator('.grd-ps').getByRole('button', { name: /Citrus Glow/ }).click()
    await expect(page.locator('.grd-stage .grd-fx[data-fx="grain"]')).toHaveCount(0)
    await page.getByRole('button', { name: 'Undo', exact: true }).click()
    await expect(page.locator('.grd-stage .grd-fx[data-fx="grain"]')).toBeVisible()
    await page.locator('.grd-ps').getByRole('button', { name: /Carbon/ }).click()
    await expect(page.locator('.grd-tabs')).toHaveCount(0)
    await page.reload()
    await expect(page.locator('.grd-tabs').getByRole('button', { name: 'Linear' })).toHaveAttribute('aria-pressed', 'true')
    await expect(page.locator('.grd-stage .grd-fx[data-fx="grain"]')).toBeVisible()
  })

  // BREAK: leave a Plain fill out of savedGradient.
  test('a plain preset is still plain after a reload', async ({ page }) => {
    await arrive(page, 'someone picking a preset with no grain')
    await openPresets(page)
    await page.locator('.grd-ps').getByRole('button', { name: /Citrus Glow/ }).click()
    await expect(page.locator('.grd-stage .grd-fx[data-fx="grain"]')).toHaveCount(0)
    await page.reload()
    await expect(page.locator('.grd-tabs').getByRole('button', { name: 'Linear' })).toHaveAttribute('aria-pressed', 'true')
    await expect(page.locator('.grd-stage .grd-fx[data-fx="grain"]')).toHaveCount(0)
  })

  test('an older mesh link keeps its straight fade and has no fill', async ({ page }) => {
    const mesh = encodeURIComponent(JSON.stringify([{ x: 20, y: 24, size: 100 }, { x: 80, y: 70, size: 90 }]))
    await arrive(page, 'someone opening an old link', `${OPEN}?gs=FF7A5C-0_14234F-100&gt=mesh&ga=135&gi=oklch&sp=${mesh}&src=link`)
    await expect(points(page)).toHaveCount(2)
    await expect(page.locator('.grd-stage .grd-fx[data-fx="grain"]')).toHaveCount(0)
    const code = await page.locator('.grd-code-text').textContent()
    expect(code).toContain('transparent 100%')
    expect(code).not.toMatch(/#[0-9A-F]{8}/)
  })

  test('the copied CSS holds the grain and draws the same picture', async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write'])
    await arrive(page, 'a developer taking the CSS')
    await page.getByRole('toolbar', { name: 'Gradient' }).getByRole('button', { name: 'Copy CSS' }).click()
    const css = await page.evaluate(() => navigator.clipboard.readText())
    expect(css).toMatch(/^background: url\("data:image\/svg\+xml,/)
    expect(css).toContain('background-blend-mode: overlay, normal')
    // Both drawn at one size, then compared as average colour over a 24 by 16 grid.
    const shot = async (setup) => {
      await page.evaluate(setup.fn, setup.arg)
      const png = (await page.locator('#probe').screenshot()).toString('base64')
      return page.evaluate(async (data) => {
        const img = new Image(); img.src = `data:image/png;base64,${data}`; await img.decode()
        const c = document.createElement('canvas'); c.width = 24; c.height = 16
        const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(img, 0, 0, 24, 16)
        return [...x.getImageData(0, 0, 24, 16).data]
      }, png)
    }
    const box = 'position:fixed;inset:0 auto auto 0;width:600px;height:400px;z-index:99999;'
    const tool = await shot({ arg: box, fn: (style) => {
      const wrap = document.createElement('div'); wrap.id = 'probe'; wrap.className = 'grd'; wrap.style.cssText = style
      const fx = document.querySelector('.grd-stage .grd-fx').cloneNode(true)
      fx.style.border = '0'; fx.style.borderRadius = '0'; wrap.append(fx); document.body.append(wrap)
    } })
    const pasted = await shot({ arg: box + css.replaceAll('\n', ''), fn: (style) => {
      const el = document.getElementById('probe'); el.replaceChildren(); el.className = ''; el.style.cssText = style
    } })
    const worst = Math.max(...tool.map((v, i) => Math.abs(v - pasted[i])))
    expect(worst).toBeLessThanOrEqual(8)
  })

  test('Preview draws the grain it copies, and its text check has a fix that passes', async ({ page }) => {
    await arrive(page, 'someone seeing the opening gradient under a headline')
    await page.getByRole('button', { name: /^Preview/ }).first().click()
    const dialog = page.getByRole('dialog', { name: 'Gradient preview' })
    expect(await dialog.locator('.gp-hero').evaluate((el) => getComputedStyle(el).backgroundBlendMode)).toMatch(/^overlay, normal/)
    await expect(dialog.locator('.ps-flag').first()).toContainText('needs 4.5:1')
    await dialog.getByRole('button', { name: 'Add scrim' }).click()
    await expect(dialog.locator('.ps-flag').first()).not.toContainText('needs')
    await dialog.getByRole('tab', { name: /^Spec card/ }).click()
    await expect(dialog.locator('.gp-spec pre')).toContainText('url("data:…")')
  })

  test('a mesh has no SVG, so the panel offers the switch that gives one', async ({ page }) => {
    await arrive(page, 'someone looking for a free picture file')
    await page.getByRole('button', { name: 'Save or share' }).first().click()
    await page.getByRole('button', { name: /^Switch to Linear for SVG/ }).click()
    await expect(page.getByRole('button', { name: /^Download .*SVG/ })).toBeVisible()
    await page.keyboard.press('Escape')
    await page.getByRole('button', { name: 'Undo', exact: true }).click()
    await expect(points(page)).toHaveCount(5)
  })
})

for (const [w, h] of [[390, 664], [390, 600], [844, 390], [768, 1024], [1440, 900]]) {
  for (const colorScheme of ['light', 'dark']) {
    test.describe(`${w}x${h} ${colorScheme}`, () => {
      test.use({ viewport: { width: w, height: h }, colorScheme })
      test('every preset can be picked and is then the chosen one', async ({ page }) => {
        const phone = w < 768
        await arrive(page, 'someone trying every preset')
        await openPresets(page, phone)
        const tiles = page.locator('.grd-ps-tile')
        await expect(tiles).toHaveCount(PRESETS.length)
        for (const p of PRESETS) {
          const tile = tiles.filter({ hasText: p.n })
          await tile.click()
          await expect(tile).toHaveAttribute('aria-pressed', 'true')
          await expect(page.locator('.grd-ps-tile[aria-pressed="true"]')).toHaveCount(1)
          const r = await tile.boundingBox()
          expect(r.height).toBeGreaterThanOrEqual(44)
        }
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
      })
    })
  }
}

test.describe('a phone on its side', () => {
  test.use({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true })
  test('Remove follows the chosen point down to two, then says why', async ({ page }) => {
    await arrive(page, 'a person holding the phone sideways')
    const remove = page.locator('.grd-rail-wrap .grd-rm')
    await expect(remove).toBeInViewport({ ratio: 1 })
    await expect(remove).toHaveText('Remove point 1')
    expect((await remove.boundingBox()).height).toBeGreaterThanOrEqual(44)
    await points(page).nth(2).tap()
    await expect(remove).toHaveText('Remove point 3')
    for (const left of [4, 3, 2]) {
      await remove.tap()
      await expect(points(page)).toHaveCount(left)
    }
    await expect(remove).toHaveAttribute('aria-disabled', 'true')
    await remove.tap({ force: true })
    await expect(page.locator('.grd-msg')).toContainText('A gradient needs at least two points')
    await expect(points(page)).toHaveCount(2)
  })
})

test.describe('a mouse on the panel', () => {
  test.use({ viewport: { width: 1440, height: 900 } })
  // BREAK: drop any of the panel's hover rules, or paint the point numbers white on every colour.
  test('what can be pressed answers the pointer, and each number reads on its colour', async ({ page }) => {
    await arrive(page, 'a person moving the mouse over the panel')
    const look = (part) => part.evaluate((el) => { const s = getComputedStyle(el); return [s.backgroundColor, s.outlineStyle, s.boxShadow].join() })
    for (const [over, shows] of [['.grd-bar-copy'], ['.grd-side .grd-tabs button:not(.is-on)'], ['.grd-side .grd-chip:not([aria-pressed="true"])'], ['.grd-side .grd-fill-trigger', '.grd-side .grd-fillrow-face']]) {
      const part = page.locator(shows || over).first()
      await page.mouse.move(400, 400)
      const rest = await look(part)
      await page.locator(over).first().hover()
      await expect.poll(() => look(part), over).not.toBe(rest)
    }
    await expect(page.locator('.grd-side .grd-sw span').first()).toHaveCSS('color', 'rgb(18, 20, 24)')
  })
})
