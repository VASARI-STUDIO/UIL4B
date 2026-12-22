// Fits each community piece's own picture onto a 1200x630 share card:
// public/previews/pieces/<id>.jpg. Nothing is drawn: the whole picture is
// centred and the space left over takes the picture's own corner colour.
// Run again when a sample piece's picture changes:  node scripts/og-piece-cards.mjs
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'
import { createServer } from 'vite'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const out = path.join(root, 'public', 'previews', 'pieces')

const server = await createServer({
  root, configFile: false, appType: 'custom', logLevel: 'error', server: { middlewareMode: true, hmr: false, watch: null },
})
const { SHOWCASE_PIECES } = await server.ssrLoadModule('/src/data/communityShowcase.js')
await server.close()

const browser = await chromium.launch()
try {
  const page = await browser.newPage()
  await mkdir(out, { recursive: true })
  for (const piece of SHOWCASE_PIECES) {
    const file = await readFile(path.join(root, 'public', piece.image.large.webp))
    const jpeg = await page.evaluate(async (src) => {
      const img = new Image()
      img.src = src
      await img.decode()
      const canvas = Object.assign(document.createElement('canvas'), { width: 1200, height: 630 })
      const ctx = canvas.getContext('2d')
      ctx.imageSmoothingQuality = 'high'
      ctx.drawImage(img, 2, 2, 1, 1, 0, 0, 1200, 630)
      const scale = Math.min(1200 / img.width, 630 / img.height)
      const w = Math.round(img.width * scale)
      const h = Math.round(img.height * scale)
      ctx.drawImage(img, Math.round((1200 - w) / 2), Math.round((630 - h) / 2), w, h)
      return canvas.toDataURL('image/jpeg', 0.86).split(',')[1]
    }, `data:image/webp;base64,${file.toString('base64')}`)
    await writeFile(path.join(out, `${piece.id}.jpg`), Buffer.from(jpeg, 'base64'))
    console.log(`${piece.id}.jpg`)
  }
} finally {
  await browser.close()
}
