// Makes the blurred still a locked Pro preview scene shows.
//
//   node scripts/library/scene-still.mjs <picture of the scene> <out.webp>
//
// The picture is shrunk to STILL_W px wide and blurred before it is saved, so the file that is
// public holds no sharp version of the scene. Keep the picture itself out of this repository.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

export const STILL_W = 64

export async function makeStill(input, output) {
  const { chromium } = await import('playwright')
  const type = path.extname(input).toLowerCase() === '.png' ? 'png' : path.extname(input).toLowerCase() === '.webp' ? 'webp' : 'jpeg'
  const src = `data:image/${type};base64,${fs.readFileSync(input).toString('base64')}`
  const browser = await chromium.launch()
  try {
    const page = await browser.newPage()
    const out = await page.evaluate(async ({ src: url, width }) => {
      const img = new Image()
      img.src = url
      await img.decode()
      const height = Math.max(1, Math.round((img.naturalHeight / img.naturalWidth) * width))
      const canvas = Object.assign(document.createElement('canvas'), { width, height })
      const ctx = canvas.getContext('2d')
      ctx.imageSmoothingQuality = 'high'
      ctx.drawImage(img, 0, 0, width, height)
      ctx.filter = 'blur(2px)'
      ctx.drawImage(canvas, -4, -4, width + 8, height + 8)
      return canvas.toDataURL('image/webp', 0.8)
    }, { src, width: STILL_W })
    fs.writeFileSync(output, Buffer.from(out.split(',')[1], 'base64'))
  } finally {
    await browser.close()
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [input, output] = process.argv.slice(2)
  if (!input || !output) { console.error('Usage: node scripts/library/scene-still.mjs <picture> <out.webp>'); process.exit(1) }
  await makeStill(input, output)
  console.log(`wrote ${output}, ${fs.statSync(output).size} bytes`)
}
