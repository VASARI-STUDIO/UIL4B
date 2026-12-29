// The downloaded SVG and the downloaded PNG are the same picture. SVG can only blend in
// sRGB, so a Perceived gradient goes out as many stops read from the browser's own paint.
import { readFile } from 'node:fs/promises'
import { test, expect } from './base.js'
import { go, signIn } from './helpers.js'
import { savePanel } from './save-panel.js'

const GRADIENTS = [
  { name: 'the opening gradient', gs: '0F0F10-0_2A60E8-60_E9FF64-100' },
  { name: 'white to blue', gs: 'FFFFFF-0_2F6BFF-100' },
  { name: 'grey to red', gs: '808080-0_FF0000-100' },
  { name: 'off-white to violet', gs: 'F2F1EC-0_7A4BC2-100' },
  { name: 'stops set apart from the ends', gs: 'FF2E93-20_00E5FF-55_FFD400-85' },
  { name: 'two stops at one position', gs: '0F0F10-0_2A60E8-50_E9FF64-50_FF6A3D-100', edge: true },
]

const download = async (page, row) => {
  const pending = page.waitForEvent('download')
  await savePanel(page).getByRole('button', { name: row }).click()
  return readFile(await (await pending).path())
}

// Both files drawn at one size, so only their colours can differ.
const compare = (page, png, svg) => page.evaluate(async ([png, svg]) => {
  const W = 480, H = 320
  const draw = async (src) => {
    const image = new Image()
    image.src = src
    await image.decode()
    const canvas = document.createElement('canvas')
    canvas.width = W
    canvas.height = H
    const ctx = canvas.getContext('2d')
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(image, 0, 0, W, H)
    return ctx.getImageData(0, 0, W, H).data
  }
  const [a, b] = await Promise.all([draw('data:image/png;base64,' + png), draw('data:image/svg+xml;base64,' + svg)])
  let sum = 0, far = 0, worst = 0
  for (let i = 0; i < a.length; i += 4) {
    const off = Math.max(Math.abs(a[i] - b[i]), Math.abs(a[i + 1] - b[i + 1]), Math.abs(a[i + 2] - b[i + 2]))
    sum += off
    if (off > 6) far++
    if (off > worst) worst = off
  }
  return { mean: sum / (W * H), far: far / (W * H), worst }
}, [png.toString('base64'), svg.toString('base64')])

for (const { name, gs, edge } of GRADIENTS) {
  for (const type of ['linear', 'radial']) {
    test(`${name}, ${type}: the SVG matches the PNG`, async ({ page }, testInfo) => {
      await signIn(page, { plan: 'pro' })
      await go(page, `/create/gradient?gs=${gs}&gt=${type}&ga=90&gi=oklch&src=link`)
      await page.getByRole('button', { name: 'Save or share' }).click()
      const svg = await download(page, /^Download SVG/)
      const png = await download(page, /^Download PNG/)
      // The person's own colours are in the file, exactly as they chose them.
      for (const stop of gs.split('_')) expect(svg.toString()).toContain(`#${stop.slice(0, 6)}`)
      const off = await compare(page, png, svg)
      testInfo.annotations.push({ type: 'difference', description: JSON.stringify(off) })
      console.log(name, type, JSON.stringify(off))
      expect(off.mean).toBeLessThan(1.5)
      // A hard edge is smoothed differently by each, along the edge only.
      expect(off.far).toBeLessThan(edge ? 0.02 : 0.001)
    })
  }
}

test('the SVG code on the page is the SVG that downloads', async ({ page }) => {
  await signIn(page, { plan: 'pro' })
  await go(page, '/create/gradient?gs=FFFFFF-0_2F6BFF-100&gt=linear&ga=90&gi=oklch&src=link')
  await page.getByRole('button', { name: 'Save or share' }).click()
  const svg = (await download(page, /^Download SVG/)).toString()
  await page.keyboard.press('Escape')
  await page.getByRole('tab', { name: 'SVG' }).click()
  await expect.poll(async () => (await page.locator('.grd-code-text').innerText()).replace(/\s+/g, '')).toBe(svg.replace(/\s+/g, ''))
})

test('a copy straight after opening the SVG code is that same SVG', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await signIn(page, { plan: 'pro' })
  await go(page, '/create/gradient?gs=FFFFFF-0_2F6BFF-100&gt=linear&ga=90&gi=oklch&src=link')
  // Both presses in one go, before the page can read the painted colours.
  await page.evaluate(async () => {
    const tab = [...document.querySelectorAll('.grd-fmt-btn')].find((b) => b.textContent.trim() === 'SVG')
    tab.click()
    await new Promise((done) => { setTimeout(done, 0) })
    document.querySelector('.grd-code button[aria-label^="Copy"], .grd-code-copy').click()
  })
  await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toContain('<svg')
  // Windows hands the clipboard back with its own line ends.
  const copied = (await page.evaluate(() => navigator.clipboard.readText())).replace(/\r\n/g, '\n')
  await page.getByRole('button', { name: 'Save or share' }).click()
  expect(copied).toBe((await download(page, /^Download SVG/)).toString())
})
