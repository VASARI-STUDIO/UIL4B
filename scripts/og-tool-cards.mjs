// Draw one share card per tool page. `npm run og:tool-cards`.
//
// Same contract as scripts/og-cards.mjs, which draws the section cards: the
// output is a committed artefact (public/previews/tools/<slug>.png, 1200x630),
// Chromium lives here and not on the build path, and the tokens come from the
// app's own files through og-cards.mjs's readTokens(). A tool's card is its
// section's card with the tool's own name and one-line promise in place of the
// section name, so the unfurl says which tool the link is, not just which area.
//
// The names, promises and sections are read from scripts/shell-copy.mjs
// (TOOL_CONTENT) and scripts/share-cards.mjs (SECTIONS); nothing is typed here.
// tools/cards.json records what each card was drawn from.
import { chromium } from '@playwright/test'
import { mkdir, readFile, stat, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { logoSvg } from '../src/config/brandLogo.js'
import { readTokens } from './og-cards.mjs'
import { SECTIONS } from './share-cards.mjs'
import { TOOL_CONTENT, toolRoute } from './shell-copy.mjs'
import { COMPARE } from './compare-copy.mjs'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const out = path.join(root, 'public', 'previews', 'tools')
const W = 1200
const H = 630
const MAX_BYTES = 80 * 1024

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

const sectionOf = (slug) => {
  const s = SECTIONS.find((x) => x.routes.includes(toolRoute(slug)))
  if (!s) throw new Error(`og-tool-cards: ${toolRoute(slug)} is in no share-card section`)
  return s
}

function cardHtml(tool, section, tokens, fontDataUri) {
  const hue = tokens.hues[section.hue]
  return `<!doctype html><html><head><meta charset="utf-8"><style>
@font-face{font-family:Manrope;src:url(${fontDataUri}) format('woff2');font-weight:200 800;font-display:block}
*{margin:0;padding:0;box-sizing:border-box}
html,body{width:${W}px;height:${H}px}
body{background:${tokens.ground};color:${tokens.ink};font-family:Manrope,system-ui,sans-serif;
  display:grid;grid-template-columns:78px 1fr;overflow:hidden}
.rail{background:${hue}}
.body{padding:72px 76px 64px;display:flex;flex-direction:column;justify-content:space-between}
.mark svg{display:block;height:30px;width:auto}
h1{font-size:96px;line-height:.96;font-weight:800;letter-spacing:-.045em;max-width:12ch}
.promise{margin-top:28px;font-size:32px;line-height:1.3;font-weight:500;opacity:.7;max-width:28ch}
.foot{display:flex;align-items:center;justify-content:space-between;gap:32px}
.tag{font-size:19px;font-weight:600;letter-spacing:-.01em;padding:9px 18px;border-radius:999px;
  border:2px solid ${hue};color:${hue}}
.url{font-size:19px;font-weight:700;letter-spacing:-.01em;opacity:.5}
</style></head><body>
<div class="rail"></div>
<div class="body">
  <div class="mark">${logoSvg({ colour: tokens.ink })}</div>
  <div>
    <h1>${esc(tool.name)}</h1>
    <p class="promise">${esc(tool.promise)}.</p>
  </div>
  <div class="foot"><span class="tag">${esc(section.label)}</span><span class="url">uil4b.com</span></div>
</div>
</body></html>`
}

async function main() {
  const tokens = await readTokens()
  const font = await readFile(path.join(root, 'public', 'fonts', 'manrope-latin.woff2'))
  const fontDataUri = `data:font/woff2;base64,${font.toString('base64')}`
  await mkdir(out, { recursive: true })
  const browser = await chromium.launch()
  const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 })
  const drawn = []
  for (const [slug, tool] of Object.entries(TOOL_CONTENT)) {
    const section = sectionOf(slug)
    await page.setContent(cardHtml(tool, section, tokens, fontDataUri), { waitUntil: 'load' })
    await page.evaluate(() => document.fonts.ready)
    const file = path.join(out, `${slug}.png`)
    await page.screenshot({ path: file, type: 'png' })
    const { size } = await stat(file)
    if (size > MAX_BYTES) throw new Error(`og-tool-cards: ${slug}.png is ${size} bytes, over ${MAX_BYTES}`)
    drawn.push({ slug, name: tool.name, promise: tool.promise, section: section.id, bytes: size })
    console.log(`og:tool-cards — wrote public/previews/tools/${slug}.png (${size} bytes)`)
  }
  // The comparison pages wear the Colour section's hue, tagged Compare.
  const colour = SECTIONS.find((x) => x.id === 'colour')
  for (const [slug, c] of Object.entries(COMPARE)) {
    const name = `compare-${slug}`
    await page.setContent(cardHtml(c.card, { ...colour, label: 'Compare' }, tokens, fontDataUri), { waitUntil: 'load' })
    await page.evaluate(() => document.fonts.ready)
    const file = path.join(out, `${name}.png`)
    await page.screenshot({ path: file, type: 'png' })
    const { size } = await stat(file)
    if (size > MAX_BYTES) throw new Error(`og-tool-cards: ${name}.png is ${size} bytes, over ${MAX_BYTES}`)
    drawn.push({ slug: name, name: c.card.name, promise: c.card.promise, section: colour.id, bytes: size })
    console.log(`og:tool-cards — wrote public/previews/tools/${name}.png (${size} bytes)`)
  }
  await browser.close()
  await writeFile(path.join(out, 'cards.json'), `${JSON.stringify({
    note: 'Generated by `npm run og:tool-cards`. Do not hand-edit.',
    tokens,
    cards: drawn.map(({ bytes, ...rest }) => rest),
  }, null, 2)}\n`, 'utf8')
}

if (process.argv[1]?.endsWith('og-tool-cards.mjs')) {
  main().catch((err) => { console.error('og:tool-cards failed:', err); process.exit(1) })
}
