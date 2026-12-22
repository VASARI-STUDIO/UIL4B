// A long brand name in a kit: whole, with its accents, and inside its box, on every page of the four books (wide and A4) and on the four
// websites at desktop, tablet and phone width. Two names: sixty letters with accents, and one word of 34 letters that has nowhere to break.
//
// MUTATION: drop the fitNames call in api/_lib/exportThemes/v2/index.js -> "pages" goes red; drop withFittedName from assemble() in
//   v2/brandData.js -> "website" goes red; set NAME_MAX back to 40 in brandFromProject.js -> "whole" goes red.
import { test, expect } from './base.js'
import { v2Theme } from '../../api/_lib/exportThemes/v2/index.js'
import { loadEngine } from '../../api/_lib/exportThemeRoute.js'
import { buildDoc } from '../../api/_lib/exportThemes/fonts/v2/08_v2_book/lib/doc.js'
import { buildKitSitePreview } from '../../api/_lib/exportThemes/v2/brandData.js'
import { DESIGN, KITS } from '../../scripts/kit-zip-trees.mjs'

const NAMES = { sixty: 'Brûlée & Crème Étoilée Pâtisserie Française de Montréal Ltée', word: 'Donaudampfschifffahrtsgesellschaft Wien' }
const PARTS = Object.values(NAMES).flatMap((n) => n.split(' ')).filter((w) => w.length > 3)
const themeOf = async (kit, name) => {
  const E = await loadEngine()
  const brand = E.projectToBrand({ design: DESIGN, projectName: name, fit: true })
  return { brand, theme: await v2Theme(kit, brand, DESIGN) }
}

/** Text that leaves its page, or sits on other text, in each page of the open book. */
const faults = (page) => page.evaluate(() => [...document.querySelectorAll('section.pg')].map((s) => {
  const B = s.getBoundingClientRect()
  const items = [...s.querySelectorAll('.t,svg text')].map((e) => {
    const g = document.createRange(); g.selectNodeContents(e)
    const q = g.getBoundingClientRect(), fs = parseFloat(getComputedStyle(e).fontSize) || 12
    const pad = Math.max(0, (q.height / Math.max(1, g.getClientRects().length) - fs * 0.72) / 2)
    return { t: e.textContent.trim().slice(0, 30), l: q.left - B.left, r: q.right - B.left, a: q.top - B.top + pad, b: q.bottom - B.top - pad }
  }).filter((x) => x.t.length > 2 && x.r > x.l)   // a big cropped initial is the kits' own artwork
  const out = items.filter((x) => x.r > B.width + 1 || x.b > B.height + 1 || x.l < -1 || x.a < -1).map((x) => `off the page: ${x.t}`)
  items.forEach((x, i) => items.slice(i + 1).forEach((y) => { if (x.l < y.r - 2 && y.l < x.r - 2 && x.a < y.b - 1.5 && y.a < x.b - 1.5) out.push(`${x.t} over ${y.t}`) }))
  return { id: s.dataset.id, out }
}))

for (const kit of KITS) {
  test(`${kit}: pages hold a long name whole and inside its box`, async ({ page }) => {
    test.setTimeout(180_000)
    for (const [size, width, height] of [['wide', 1280, 720], ['a4', 794, 1123]]) {
      await page.setViewportSize({ width, height })
      const draw = async (name) => { await page.setContent(buildDoc((await themeOf(kit, name)).theme, { size, edition: 'pro' }).html); await page.evaluate(() => document.fonts.ready); return faults(page) }
      const plain = await draw('Plain Co')
      for (const [key, name] of Object.entries(NAMES)) {
        const drawn = await draw(name)
        expect(await page.evaluate(() => document.body.textContent), `${size} ${key}: whole`).toContain(name)
        const worse = drawn.flatMap((p, i) => (p.out.length > (plain[i]?.out.length ?? 0) ? [`${p.id}: ${p.out.slice(-2).join('; ')}`] : []))
        expect(worse, `${size} ${key}`).toEqual([])
      }
    }
  })

  test(`${kit}: the website holds a long name at every width`, async ({ page }) => {
    test.setTimeout(120_000)
    for (const [key, name] of Object.entries(NAMES)) {
      const { brand, theme } = await themeOf(kit, name)
      const { html } = buildKitSitePreview({ themeId: kit, theme, brand: { ...brand, name: theme.brand.name }, design: DESIGN, free: false })
      for (const [width, height] of [[1440, 900], [768, 1024], [390, 664]]) {
        await page.setViewportSize({ width, height })
        await page.setContent(html)
        const over = () => page.evaluate((parts) => {
          const scrolls = (e) => { for (let c = e.parentElement; c; c = c.parentElement) if (/auto|scroll/.test(getComputedStyle(c).overflowX)) return true; return false }
          return [`${document.documentElement.scrollWidth - innerWidth > 1 ? 'the page scrolls sideways' : ''}`, ...[...document.querySelectorAll('body *')]
            .filter((e) => !e.children.length && !e.closest('svg') && parts.some((w) => e.textContent.includes(w)) && !scrolls(e))
            .filter((e) => { const g = document.createRange(); g.selectNodeContents(e); const q = g.getBoundingClientRect(); return q.width && getComputedStyle(e).visibility !== 'hidden' && q.right > innerWidth + 1 })
            .map((e) => `${e.tagName}.${e.className} ${getComputedStyle(e).fontSize}`)].filter(Boolean)
        }, PARTS)
        await expect.poll(over, { message: `${key} at ${width}` }).toEqual([])
      }
      expect(await page.title(), key).toContain(name)
    }
  })
}
