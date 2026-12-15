// Render the sign-in dialog's kit panel: four WebPs, written to public/auth-panel.
//
//   node scripts/auth-panel/generate.mjs [--kit=path/to/uil4bKit.js]
//
// The colour strip runs 32px past the 672 minimum height, so a taller dialog
// (an error line) never uncovers the ground. One page of UI L4B's own brand kit (logo symbol, one specimen line, the four
// kit colours), drawn from uil4bKit.js and rendered at 2x. The kit file is read,
// never re-typed. Run by hand; not part of CI. The outputs are committed.
import fs from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { chromium } from 'playwright'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..')
const arg = process.argv.find((a) => a.startsWith('--kit='))
const kitPath = arg ? arg.slice(6) : path.join(root, 'src/components/home/uil4bKit.js')
const kit = await import(pathToFileURL(path.resolve(kitPath)).href)
const font = async (f) => (await fs.readFile(path.join(root, 'public/fonts', f))).toString('base64')
const sans = await font('instrument-sans-latin.woff2')
const mono = await font('geist-mono-latin.woff2')

const H = 704
const LOGO_W = 582
const LOGO_H = Math.round((LOGO_W * 200) / 323.6068)
const THEMES = {
  light: { ground: kit.IVORY, ink: kit.INK, hair: kit.STONE, inkHair: kit.INK },
  dark: { ground: kit.INK, ink: kit.IVORY, hair: 'rgba(245,245,242,.16)', inkHair: 'rgba(245,245,242,.16)' },
}
const cols = kit.KIT_COLOURS
const onBlue = (h) => (h === kit.BLUE || h === kit.INK ? kit.WHITE : kit.INK)

function page(w, theme, spec) {
  const t = THEMES[theme]
  const strip = cols.map((c, i) => {
    const edge = c.hex === kit.IVORY ? `border-top:1px solid ${kit.STONE};border-left:1px solid ${kit.STONE};` : c.hex === kit.INK && theme === 'dark' ? `border-top:1px solid ${t.inkHair};` : ''
    return `<div class="c" style="background:${c.hex};color:${onBlue(c.hex)};${edge}"><b>${c.name}</b><span>${c.role}</span><code>${c.hex}</code></div>`
  }).join('')
  const [l1, l2] = kit.SAMPLE_PAGE.tagline.split('. ').map((s, i) => (i ? s : s + '.'))
  return `<!doctype html><meta charset=utf-8><style>
@font-face{font-family:IS;src:url(data:font/woff2;base64,${sans});font-weight:400 700}
@font-face{font-family:GM;src:url(data:font/woff2;base64,${mono});font-weight:300 600}
*{box-sizing:border-box;margin:0}html,body{width:${w}px;height:${H}px;overflow:hidden;background:${t.ground}}
.logo{position:absolute;left:40px;top:80px;width:${LOGO_W}px;height:${LOGO_H}px}
h1{position:absolute;left:40px;top:472px;font:600 ${spec}px/${spec + 4}px IS;letter-spacing:-.02em;color:${t.ink}}
.s{position:absolute;left:0;right:0;bottom:0;height:136px;display:grid;grid-template-columns:repeat(4,1fr)}
.c{position:relative;padding:12px;font-family:IS}.c b{display:block;font:600 13px/16px IS}.c span{display:block;font:400 12px/16px IS}
.c code{position:absolute;left:12px;bottom:44px;font:400 12px/16px GM}
</style><svg class=logo viewBox="${kit.LOGO_VIEWBOX}" fill="${kit.BLUE}">${kit.LOGO_PATHS.map((d) => `<path d="${d}"/>`).join('')}</svg>
<h1>${l1}<br>${l2}</h1><div class=s>${strip}</div>`
}

const browser = await chromium.launch()
const ctx = await browser.newContext({ deviceScaleFactor: 2 })
const p = await ctx.newPage()
const out = path.join(root, 'public/auth-panel')
const sizes = [['wide', 480, 32], ['narrow', 320, 24]]
for (const [name, w, spec] of sizes) {
  for (const theme of Object.keys(THEMES)) {
    await p.setViewportSize({ width: w, height: H })
    await p.setContent(page(w, theme, spec))
    await p.evaluate(() => document.fonts.ready)
    // Encode in the browser, as the auth-wall generator does (no native encoder needed).
    const png = (await p.screenshot({ type: 'png' })).toString('base64')
    const b64 = await p.evaluate(async (data) => {
      const img = new Image()
      img.src = 'data:image/png;base64,' + data
      await img.decode()
      const c = document.createElement('canvas')
      c.width = img.width; c.height = img.height
      c.getContext('2d').drawImage(img, 0, 0)
      const blob = await new Promise((r) => c.toBlob(r, 'image/webp', 0.8))
      return await new Promise((r) => { const f = new FileReader(); f.onload = () => r(f.result.split(',')[1]); f.readAsDataURL(blob) })
    }, png)
    const file = path.join(out, `kit-${name}-${theme}.webp`)
    await fs.writeFile(file, Buffer.from(b64, 'base64'))
    console.log(file, (await fs.stat(file)).size)
  }
}
await browser.close()
