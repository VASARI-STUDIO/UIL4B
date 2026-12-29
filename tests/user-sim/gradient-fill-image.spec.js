import { readFile } from 'node:fs/promises'
import { test, expect } from './base.js'
import { go, overlaysSettled, signIn } from './helpers.js'
import { savePanel } from './save-panel.js'

const pngRow = (page) => savePanel(page).getByRole('button', { name: /^Download PNG/ })

const finishes = {
  plain: 'Plain', fresnel: 'Fresnel lens', riso: 'Risograph', aperture: 'Aperture', satin: 'Satin', folds: 'Folded paper',
  halftone: 'Halftone', grain: 'Grain', fluted: 'Fluted glass', ring: 'Glow ring',
  streak: 'Streak', glow: 'Soft glow', fade: 'Fade', mesh: 'Mesh', waves: 'Waves',
}

const cases = Object.entries(finishes).map(([id, label]) => ({ id, label }))
cases.push({ id: 'mesh', label: 'Mesh', mobile: true })

cases.push({ id: 'riso', label: 'Risograph', strength: 42 })

for (const { id, label, mobile, strength } of cases) {
  test(`${label} PNG reproduces the active fill${strength ? ' at ' + strength + '%' : ''}${mobile ? ' on mobile' : ''}`, async ({ page }, testInfo) => {
    if (mobile) await page.setViewportSize({ width: 390, height: 844 })
    await signIn(page, { plan: 'pro' })
    await page.addInitScript(style => sessionStorage.setItem('vs-gradient-fill', style), id)
    if (strength) await page.addInitScript(value => sessionStorage.setItem('vs-gradient-finish-strength', String(value)), strength)
    await go(page, '/create/gradient?gs=F5AB66-0_D84674-38_403174-68_173E50-100&gt=' + (id === 'mesh' ? 'mesh' : 'conic') + '&ga=48')
    await expect(page.getByRole('button', { name: `Fill style: ${id === 'mesh' ? 'Plain' : label}` })).toBeVisible()
    // The file is laid out at 960x540 whatever the window, so the preview is compared at that size.
    const stage = page.locator('.grd-stage')
    const preview = await stage.screenshot({ style: '.grd-fx-cap, .grd-over { visibility:hidden } .grd-stage { position:fixed !important; inset:0 auto auto 0 !important; z-index:9999; width:960px !important; height:540px !important; max-width:none !important; min-height:0 !important }' })
    await page.getByRole('button', { name: 'Save or share' }).click()
    const pending = page.waitForEvent('download')
    await pngRow(page).click()
    const download = await pending
    expect(download.suggestedFilename()).toMatch(new RegExp(`-gradient-${id}\\.png$`))
    const file = testInfo.outputPath(`${id}.png`)
    await download.saveAs(file)
    const png = await readFile(file)
    // Aperture's grooves are finer than the coarse grid can see. BREAK: force the flutes' 24px spacing onto every fill.
    const [cols, rows] = id === 'aperture' ? [480, 270] : [64, 40]
    const error = await page.evaluate(async ([before, after, cols, rows]) => {
      async function sample(data) {
        const bitmap = await createImageBitmap(await (await fetch('data:image/png;base64,' + data)).blob())
        const ctx = new OffscreenCanvas(cols, rows).getContext('2d')
        ctx.imageSmoothingQuality = 'high'
        ctx.drawImage(bitmap, 0, 0, cols, rows)
        return { pixels: ctx.getImageData(0, 0, cols, rows).data, w: bitmap.width, h: bitmap.height }
      }
      const [a, b] = await Promise.all([sample(before), sample(after)])
      let difference = 0
      for (let y = 1; y < rows - 1; y++) {
        for (let x = 1; x < cols - 1; x++) {
          const offset = (y * cols + x) * 4
          for (let c = 0; c < 4; c++) difference += Math.abs(a.pixels[offset + c] - b.pixels[offset + c])
        }
      }
      return { edge: Math.max(b.w, b.h), ratio: (b.w / b.h) / (a.w / a.h), difference: difference / ((rows - 2) * (cols - 2) * 4) }
    }, [preview.toString('base64'), png.toString('base64'), cols, rows])
    expect(error.edge).toBe(2048)
    expect(error.ratio).toBeCloseTo(1, 1)
    expect(error.difference).toBeLessThan(id === 'aperture' ? 2 : 5)
  })
}

async function downloadSize(page) {
  const pending = page.waitForEvent('download')
  await pngRow(page).click()
  const png = await readFile(await (await pending).path())
  return [png.readUInt32BE(16), png.readUInt32BE(20)]
}

test('the PNG has the shape the person picks, the same from a phone and a desktop', async ({ page }) => {
  await signIn(page, { plan: 'pro' })
  for (const [width, height] of [[390, 664], [1440, 900]]) {
    await page.setViewportSize({ width, height })
    await go(page, '/create/gradient')
    for (const [shape, size] of [['Wide', [2048, 1152]], ['Square', [2048, 2048]], ['Tall', [1152, 2048]]]) {
      // The panel stays open after a download.
      if (!await savePanel(page).isVisible()) await page.getByRole('button', { name: 'Save or share' }).click()
      const shapes = savePanel(page).getByRole('radiogroup', { name: 'Download PNG: shape' })
      const pill = shapes.locator('label').filter({ hasText: shape })
      const tops = await shapes.locator('label').evaluateAll((els) => els.map((el) => el.getBoundingClientRect().top))
      expect(new Set(tops).size, `shapes on one row at ${width}`).toBe(1)
      await pill.click()
      await expect(shapes.getByRole('radio', { name: shape })).toBeChecked()
      expect(await downloadSize(page), `${shape} at ${width}`).toEqual(size)
    }
    await savePanel(page).getByRole('button', { name: 'Close', exact: true }).click()
    // On a phone the menu is a sheet with its own history entry. Opening a page
    // while that entry is being given back fails with net::ERR_ABORTED.
    await overlaysSettled(page, 'the Save or share sheet')
  }
})

test('the image action identifies the Pro export on a free account', async ({ page }) => {
  await signIn(page, { plan: 'free' })
  await go(page, '/create/gradient')
  await page.getByRole('button', { name: 'Save or share' }).click()
  await expect(pngRow(page)).toContainText('Pro')
  await pngRow(page).click()
  await expect(page.getByRole('heading', { name: 'Save it as a PNG with Pro' })).toBeVisible()
})
