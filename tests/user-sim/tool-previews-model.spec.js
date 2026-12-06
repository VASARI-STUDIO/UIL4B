// Status: not run. Chromium cannot be launched in this batch sandbox.
import { test, expect } from './base.js'
import { go, signIn, watch, chooseMenuOption } from './helpers.js'

const tetrahedron = Buffer.from(`solid tetrahedron
facet normal 0 0 0
outer loop
vertex 0 0 0
vertex 2 0 0
vertex 0 1 0
endloop
endfacet
facet normal 0 0 0
outer loop
vertex 0 0 0
vertex 0 0 1
vertex 2 0 0
endloop
endfacet
facet normal 0 0 0
outer loop
vertex 0 0 0
vertex 0 1 0
vertex 0 0 1
endloop
endfacet
facet normal 0 0 0
outer loop
vertex 2 0 0
vertex 0 0 1
vertex 0 1 0
endloop
endfacet
endsolid tetrahedron`)

async function interceptDownload(page) {
  await page.addInitScript(() => {
    const click = HTMLAnchorElement.prototype.click
    HTMLAnchorElement.prototype.click = function () {
      if (this.download) {
        window.modelDownload = fetch(this.href).then(r => r.arrayBuffer()).then(buffer => ({ name: this.download, bytes: Array.from(new Uint8Array(buffer)) }))
        return
      }
      return click.call(this)
    }
  })
}

for (const width of [390, 1440]) {
  test(`3D destinations retain one canvas and export current geometry at ${width}px`, async ({ page }) => {
    watch(page, 'a designer handing a model to another tool')
    await page.setViewportSize({ width, height: 900 })
    await signIn(page, { plan: 'free' })
    await interceptDownload(page)
    await go(page, '/create/3d-converter')
    await page.getByTestId('v3d-input').setInputFiles({ name: 'tetrahedron.stl', mimeType: 'model/stl', buffer: tetrahedron })
    await expect(page.locator('[data-fact="triangles"]')).toHaveText('4')
    const preview = page.locator('[data-tool-id="model"]')
    await page.getByTestId('v3d-canvas').evaluate(canvas => { canvas.dataset.retained = 'yes' })
    const select = async name => {
      if (width < 768 && await preview.getByRole('button', { name: 'Back to uses' }).isVisible()) await preview.getByRole('button', { name: 'Back to uses' }).click()
      await preview.getByRole('navigation').getByRole('button', { name, exact: true }).focus()
      await page.keyboard.press('Enter')
    }
    for (const [name, w, h] of [['Web model', 1200, 900], ['Blender handoff', 1440, 900], ['Print geometry', 1000, 1000]]) {
      await select(name)
      const viewport = preview.locator('.tp-viewport')
      await expect(viewport).toHaveAttribute('data-logical-width', String(w))
      await expect(viewport).toHaveAttribute('data-logical-height', String(h))
      await expect(page.getByTestId('v3d-canvas')).toHaveAttribute('data-retained', 'yes')
      const bounds = await viewport.boundingBox()
      expect(Math.abs(bounds.width / bounds.height - w / h)).toBeLessThan(0.002)
    }
    const canvas = page.getByTestId('v3d-canvas')
    await canvas.focus()
    await page.keyboard.press('ArrowLeft')
    await page.keyboard.press('f')
    await chooseMenuOption(page, page.getByRole('button', { name: 'Model units' }), 'cm')
    await expect(preview.locator('.mp-dimensions')).toContainText('2 x 1 x 1 cm')
    await preview.getByRole('button', { name: 'Convert and download STL' }).click()
    await expect.poll(() => page.evaluate(async () => (await window.modelDownload)?.name)).toBe('tetrahedron.stl')
    const stl = await page.evaluate(() => window.modelDownload)
    const buffer = Buffer.from(stl.bytes)
    expect(buffer.readUInt32LE(80)).toBe(4)
    const numbers = Array.from({ length: 4 }, (_, i) => Array.from({ length: 9 }, (_, j) => buffer.readFloatLE(84 + i * 50 + 12 + j * 4))).flat()
    expect(Math.max(...numbers)).toBeCloseTo(20) // cm source, mm STL output
    await select('Web model')
    await expect(page.getByTestId('v3d-download')).toHaveCount(0)
    await preview.getByRole('button', { name: 'Convert and download GLB' }).click()
    await expect.poll(() => page.evaluate(async () => (await window.modelDownload)?.name)).toBe('tetrahedron.glb')
    const glb = await page.evaluate(() => window.modelDownload)
    expect(Buffer.from(glb.bytes).subarray(0, 4).toString()).toBe('glTF')
    expect(Buffer.from(glb.bytes).readUInt32LE(4)).toBe(2)
    await page.evaluate(() => {
      HTMLAnchorElement.prototype.click = function () { if (this.download) throw new Error('Download unavailable') }
    })
    await preview.getByRole('button', { name: 'Convert and download GLB' }).click()
    await expect(preview.locator('.tp-status')).toContainText('Export failed')
    await expect(page.locator('[data-fact="triangles"]')).toHaveText('4')
  })
}

test('a point cloud has no print destination and signed-out download keeps its gate', async ({ page }) => {
  watch(page, 'a visitor inspecting a point cloud')
  await interceptDownload(page)
  await go(page, '/create/3d-converter')
  const points = Buffer.from('ply\nformat ascii 1.0\nelement vertex 2\nproperty float x\nproperty float y\nproperty float z\nend_header\n0 0 0\n1 1 1\n')
  await page.getByTestId('v3d-input').setInputFiles({ name: 'points.ply', mimeType: 'application/octet-stream', buffer: points })
  await expect(page.locator('[data-fact="points"]')).toHaveText('2')
  await expect(page.getByRole('navigation', { name: 'Preview uses' }).getByRole('button', { name: 'Print geometry' })).toHaveCount(0)
  const web = page.getByRole('navigation', { name: 'Preview uses' }).getByRole('button', { name: 'Web model' })
  await web.click()
  await page.getByRole('button', { name: 'Convert and download GLB' }).click()
  await expect(page.getByRole('dialog')).toBeVisible()
  expect(await page.evaluate(() => window.modelDownload)).toBeUndefined()
})
