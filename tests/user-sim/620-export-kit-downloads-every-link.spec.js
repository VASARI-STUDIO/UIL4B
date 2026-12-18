// Every Downloads link and button on a kit website really downloads: a download event, a non-empty file, the name the link promises,
// and for a file link the same bytes as the file in the zip. All four kits, Free and Pro. The zip is built through the download's own
// path, unzipped, and served over local HTTP (not file://, where relative links and `download` behave differently).
// The Free site must offer no Figma, Tokens Studio, .ase or .aco link (it says they come with Pro); the Pro site must offer them.
//
// Each link is clicked on a freshly loaded page. Chromium counts automatic downloads per page and, from about the eleventh,
// stops starting them and shows a "download multiple files" prompt, so a headless run saw no download event for the 11th font link
// onwards (every kit, local and CI). A navigation clears the count; reloading before each click is what a person who opens the site
// and presses one button does anyway.
//
// Per-link results go to testInfo.outputPath('link-proof-<kit>-<edition>.txt'), and to LINK_PROOF_DIR as well when that is set.
//
// MUTATION: drop `download` from `fileLinks` in api/_lib/exportThemes/fonts/v2/sites/<kit>.html (the page then opens the file instead of
//   saving it) -> "a download event" goes red for that kit; or make buildKitSite keep figma/ in the Free zip -> the Free "no app-ready link" goes red.
import fs from 'node:fs'
import path from 'node:path'
import http from 'node:http'
import { inflateRawSync } from 'node:zlib'
import { test, expect } from './base.js'
import { buildKit, zipEntries, KITS } from '../../scripts/kit-zip-trees.mjs'

const TYPES = { '.html': 'text/html', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.txt': 'text/plain', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.ase': 'application/octet-stream', '.aco': 'application/octet-stream', '.pdf': 'application/pdf' }
const APP_READY = /(?:^|\/)(?:figma|adobe)\/|tokens-studio|\.ase$|\.aco$/i

function unzipTo(buf, dir) {
  const files = new Map()
  for (const e of zipEntries(buf)) {
    if (e.name.endsWith('/')) continue
    const nl = buf.readUInt16LE(e.off + 26), xl = buf.readUInt16LE(e.off + 28), start = e.off + 30 + nl + xl
    const rel = e.name.split('/').slice(1).join('/'), data = inflateRawSync(buf.subarray(start, start + e.comp))
    fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true }); fs.writeFileSync(path.join(dir, rel), data); files.set(rel, data)
  }
  return files
}
function serve(dir) {
  return new Promise((resolve) => {
    const srv = http.createServer((req, res) => {
      const p = path.join(dir, decodeURIComponent(new URL(req.url, 'http://x').pathname).replace(/^\/+/, '') || 'index.html')
      if (!p.startsWith(dir) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404).end(); return }
      res.writeHead(200, { 'content-type': TYPES[path.extname(p)] || 'application/octet-stream' }).end(fs.readFileSync(p))
    }).listen(0, '127.0.0.1', () => resolve(srv))
  })
}

for (const kit of KITS) for (const edition of ['free', 'pro']) {
  test(`${kit} ${edition}: every Downloads link and button downloads a real file`, async ({ page }, testInfo) => {
    test.setTimeout(180000)
    const dir = testInfo.outputPath(`site-${kit}-${edition}`); fs.mkdirSync(dir, { recursive: true })
    const files = unzipTo((await buildKit(kit, { free: edition === 'free' })).zip, dir)
    const srv = await serve(dir)
    try {
      await page.mainFrame().goto(`http://127.0.0.1:${srv.address().port}/index.html`)  // a site this test serves, not an app route: go() has no route to wait for; the section wait below is the readiness
      const section = page.locator('#downloads')
      await section.scrollIntoViewIfNeeded()
      const items = section.locator('a[href], button')
      const n = await items.count()
      const siteUrl = page.url()
      expect(n, 'the Downloads section has links').toBeGreaterThan(10)
      const lines = [`${kit} ${edition}: ${n} link(s) and button(s) in Downloads`]
      const offered = []
      for (let i = 0; i < n; i++) {
        if (i > 0) await page.mainFrame().goto(siteUrl)  // same served site; clears Chromium's per-page download count
        const el = items.nth(i)
        await el.scrollIntoViewIfNeeded()
        const info = await el.evaluate((e) => ({ tag: e.tagName, href: e.getAttribute('href'), dl: e.getAttribute('download'), get: e.getAttribute('data-get'), text: e.textContent.trim() }))
        offered.push(info)
        const [d] = await Promise.all([page.waitForEvent('download', { timeout: 15000 }), el.click()])
        const saved = testInfo.outputPath(`dl-${kit}-${edition}-${i}-${d.suggestedFilename()}`)
        await d.saveAs(saved)
        const bytes = fs.readFileSync(saved), name = d.suggestedFilename()
        expect(bytes.length, `${info.text}: the file is not empty`).toBeGreaterThan(0)
        if (info.tag === 'A' && info.href && !info.href.startsWith('data:')) {
          const rel = decodeURIComponent(info.href)
          expect(files.has(rel), `${info.text}: ${rel} is in the zip`).toBe(true)
          expect(name, `${info.text}: the file name matches the link`).toBe(info.dl || path.posix.basename(rel))
          expect(bytes.equals(files.get(rel)), `${info.text}: the bytes are the zip's own`).toBe(true)
        } else if (info.tag === 'A') {
          expect(name, `${info.text}: the font's file name`).toBe(info.dl)
        } else {
          expect(name, `${info.text}: a button's file has a name with an extension`).toMatch(/\.[a-z0-9]{2,5}$/i)
        }
        lines.push(`ok  ${info.tag === 'A' ? (info.href.startsWith('data:') ? 'data:' : info.href) : `button[data-get=${info.get}]`}  ->  ${name}  (${bytes.length} bytes)  "${info.text}"`)
      }
      const proLinks = offered.filter((o) => APP_READY.test(o.href || '') || APP_READY.test(o.text))
      if (edition === 'free') {
        expect(proLinks, 'no Figma, Tokens Studio, .ase or .aco link in the Free site').toEqual([])
        await expect(section, 'the Free site says they come with Pro').toContainText(/come with Pro/)
        lines.push('free: 0 Figma / Tokens Studio / .ase / .aco links; page says they come with Pro')
      } else {
        expect(offered.some((o) => /\.aco$/.test(o.href || '')) && offered.some((o) => /^figma\//.test(o.href || '')), 'the Pro site offers the Figma and Adobe files').toBe(true)
        lines.push(`pro: ${proLinks.length} app-ready link(s), all downloaded`)
      }
      const out = lines.join('\n') + '\n'
      fs.writeFileSync(testInfo.outputPath(`link-proof-${kit}-${edition}.txt`), out)
      if (process.env.LINK_PROOF_DIR) { fs.mkdirSync(process.env.LINK_PROOF_DIR, { recursive: true }); fs.writeFileSync(path.join(process.env.LINK_PROOF_DIR, `link-proof-${kit}-${edition}.txt`), out) }
    } finally { srv.close() }
  })
}
