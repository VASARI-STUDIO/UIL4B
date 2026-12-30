import fs from 'node:fs'
import path from 'node:path'
import { expect } from './base.js'

export const SIZES = [{ width: 390, height: 664 }, { width: 390, height: 600 }, { width: 360, height: 640 }]
export const shown = (page) => page.locator('.fc-mode:not([hidden])')
export const add = (page, files) => shown(page).locator('input[type=file]').first().setInputFiles(files)

export async function png(page, name, width, height, colour = '#22bb66') {
  const data = await page.evaluate(([w, h, fill]) => {
    const c = document.createElement('canvas')
    c.width = w
    c.height = h
    const x = c.getContext('2d')
    x.fillStyle = fill
    x.fillRect(0, 0, w, h)
    return c.toDataURL('image/png').split(',')[1]
  }, [width, height, colour])
  return { name, mimeType: 'image/png', buffer: Buffer.from(data, 'base64') }
}

export async function makeFrames(page) {
  return [
    await png(page, 'a.png', 64, 48, '#ff0000'),
    await png(page, 'b.png', 64, 48, '#0000ff'),
  ]
}

export async function clip(page, width = 160, height = 90) {
  const data = await page.evaluate(async ([w, h]) => {
    const c = document.createElement('canvas')
    c.width = w
    c.height = h
    const x = c.getContext('2d')
    const rec = new MediaRecorder(c.captureStream(20), { mimeType: 'video/webm' })
    const parts = []
    rec.ondataavailable = e => parts.push(e.data)
    const done = new Promise(r => { rec.onstop = r })
    rec.start()
    for (let i = 0; i < 30; i++) {
      x.fillStyle = i % 2 ? '#c33' : '#33c'
      x.fillRect(0, 0, w, h)
      await new Promise(r => setTimeout(r, 60))
    }
    rec.stop()
    await done
    const bytes = new Uint8Array(await new Blob(parts).arrayBuffer())
    return btoa(String.fromCharCode(...bytes))
  }, [width, height])
  return { name: 'clip.webm', mimeType: 'video/webm', buffer: Buffer.from(data, 'base64') }
}

// The pinned engine, answered from node_modules.
export async function serveCore(page, { delayMs = 0 } = {}) {
  const dir = path.join(process.cwd(), 'node_modules', '@ffmpeg', 'core', 'dist', 'esm')
  await page.route((u) => u.href.startsWith('https://cdn.jsdelivr.net/'), async (route) => {
    const name = route.request().url().split('/').pop()
    const file = path.join(dir, name)
    if (!fs.existsSync(file)) return route.fulfill({ status: 404, body: '' })
    if (delayMs && name.endsWith('.wasm')) await new Promise((r) => setTimeout(r, delayMs))
    return route.fulfill({
      status: 200,
      headers: { 'content-type': name.endsWith('.wasm') ? 'application/wasm' : 'text/javascript', 'access-control-allow-origin': '*' },
      body: fs.readFileSync(file),
    })
  })
}

// Inside the viewport, with nothing over its top or bottom edge.
export async function expectWhollyShown(button) {
  await expect.poll(() => button.evaluate((el) => {
    const r = el.getBoundingClientRect()
    return r.left >= 0 && r.right <= window.innerWidth
      && [r.top + 2, r.bottom - 2].every(y => el.contains(document.elementFromPoint(r.left + r.width / 2, y)))
  }), { timeout: 12000 }).toBe(true)
}

export async function expectLeads(primary, secondary) {
  await expect(primary).toHaveClass(/fc-btn--primary/)
  await expect(secondary).not.toHaveClass(/fc-btn--primary/)
  const [a, b] = [await primary.boundingBox(), await secondary.boundingBox()]
  expect(Math.round(a.y), 'one row').toBe(Math.round(b.y))
  expect(a.height).toBeGreaterThanOrEqual(44)
  expect(b.height).toBeGreaterThanOrEqual(44)
}
