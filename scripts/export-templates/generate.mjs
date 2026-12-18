// Regenerate sample book pages for the four kits (requires local Playwright Chromium).
// Websites are generated separately by scripts/build-export-kit-samples.mjs from their sample brands.
import fs from 'node:fs/promises'
import { chromium } from 'playwright'
import { KIT_MENU, KIT_SHAPES, bookFor } from '../../src/config/exportKitMenu.js'
import { uil4bBrand, UIL4B_DESIGN } from './uil4b-project.mjs'
import { renderV2Book } from '../../api/_lib/exportThemes/v2/index.js'
import { buildDoc } from '../../api/_lib/exportThemes/fonts/v2/08_v2_book/lib/doc.js'

const themes = {
  '45-uil4b': () => import('../../api/_lib/exportThemes/fonts/v2/03_themes/45_uil4b/index.js'),
  '38-foundry': () => import('../../api/_lib/exportThemes/fonts/v2/03_themes/38_foundry/index.js'),
  '42-fieldwork': () => import('../../api/_lib/exportThemes/fonts/v2/03_themes/42_fieldwork/index.js'),
  '43-daybook': () => import('../../api/_lib/exportThemes/fonts/v2/03_themes/43_daybook/index.js'),
}
const checkOnly = process.argv.includes('--check')
const kitArg = process.argv.indexOf('--kit')
const onlyKit = kitArg > 0 ? process.argv[kitArg + 1] : null
const brand = uil4bBrand()
const browser = checkOnly ? null : await chromium.launch({ headless: true })
try {
  for (const kit of KIT_MENU) {
    if (onlyKit && kit.slug !== onlyKit) continue
    const theme = (await themes[kit.id]()).default
    for (const [shape, spec] of Object.entries(KIT_SHAPES)) {
      let doc
      if (kit.slug === 'toolbook') doc = buildDoc(theme, { size: shape === 'a4-portrait' ? 'a4' : 'wide', edition: 'pro' })
      else {
        doc = await renderV2Book({ theme: kit.id, brand, design: UIL4B_DESIGN, page: shape, free: false })
        // The menu's names, lead and picks must describe the pages drawn here, in order.
        if (JSON.stringify(bookFor(kit, doc.ids).names) !== JSON.stringify(kit.sample.names)) throw new Error(`${kit.name}: sample names no longer match the book (${doc.ids.join(',')})`)
      }
      if (doc.count !== kit.sample.names.length) throw new Error(`${kit.name}: sample page count changed`)
      if (checkOnly) { console.log(`${kit.name} ${shape}: ${doc.count} pages`); continue }
      const page = await browser.newPage({ viewport: { width: spec.w, height: spec.h }, deviceScaleFactor: 1 })
      try {
        await page.setContent(doc.html, { waitUntil: 'networkidle' })
        await page.evaluate(() => document.fonts.ready)
        const pages = page.locator('.pg')
        if (await pages.count() !== kit.sample.names.length) throw new Error(`${kit.name}: sample page count changed`)
        const dir = new URL(`../../public/export-kits/${kit.slug}/${spec.folder}/`, import.meta.url)
        await fs.mkdir(dir, { recursive: true })
        for (const f of await fs.readdir(dir)) if (/^p\d+\.webp$/.test(f)) await fs.rm(new URL(f, dir)) // a shorter book leaves no old pages behind
        for (let n = 0; n < await pages.count(); n++) {
          const png = await pages.nth(n).screenshot({ type: 'png' })
          const webp = await page.evaluate(async (base64) => {
            const blob = await (await fetch(`data:image/png;base64,${base64}`)).blob()
            const bitmap = await createImageBitmap(blob)
            const canvas = document.createElement('canvas')
            canvas.width = bitmap.width; canvas.height = bitmap.height
            canvas.getContext('2d').drawImage(bitmap, 0, 0)
            bitmap.close()
            return canvas.toDataURL('image/webp', 0.88).split(',')[1]
          }, png.toString('base64'))
          await fs.writeFile(new URL(`p${String(n + 1).padStart(2, '0')}.webp`, dir), Buffer.from(webp, 'base64'))
        }
      } finally { await page.close() }
    }
  }
} finally { await browser?.close() }
