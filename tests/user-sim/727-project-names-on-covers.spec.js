// PROJECT NAMES ON COVERS: no ordinary word is cut in two, and nothing is cut off with large text.
//
// MUTATION: in cover.css put `font-size: var(--s)` back on `.cv-field b`, or give `.cover-art` a fixed
// `aspect-ratio` in place of its ::before: the matching test goes red.
import { test, expect } from './base.js'
import { go, signIn, watch } from './helpers.js'
import { DEFAULT_DESIGN } from '../../src/data/designDefaults.js'

const NAMES = ['Restaurant rebrand', 'Architecture Studio', 'Woodworkers Guild', 'Photography Portfolio', 'Independent Cinema', 'Marketing website']
// Capitals and wide faces need more room than the same letters in lower case.
const WIDE = ['WOODWORKERS GUILD', 'COMMONWEALTH BANK', 'WWW MAMMOTH', 'Commonwealth Games', 'Übersetzung Büro', '\u6771\u4eac\u30c7\u30b6\u30a4\u30f3\u30b9\u30bf\u30b8\u30aa\u5efa\u7bc9\u90e8\u9580']
const FONTS = ['Fraunces', 'Space Grotesk', 'Playfair Display', 'Manrope', 'Archivo', 'Sora']
const projects = (names) => names.map((name, i) => {
  const design = structuredClone(DEFAULT_DESIGN)
  design.palette.colors = ['#2F6F5E', '#F2C14E', '#8FB8A8', '#F4F1EA', '#1D2B27']
  design.fonts.heading.family = FONTS[i % FONTS.length]
  const at = new Date(Date.now() - i * 3600e3).toISOString()
  return { id: `cover${i}`, name, design, cover: ['letter', 'split', 'fields'][i % 3], createdAt: at, updatedAt: at }
})
const open = async (page, width, names) => {
  await page.setViewportSize({ width, height: 800 })
  await signIn(page, { plan: 'pro', projects: projects(names) })
  await go(page, '/projects')
  await expect(page.locator('.ws-work .cover-art')).toHaveCount(names.length)
}
const double = (page, sel) => page.evaluate((root) => {
  const all = [...document.querySelectorAll(`${root} *`)].map((el) => { const c = getComputedStyle(el); return [el, parseFloat(c.fontSize), parseFloat(c.lineHeight)] })
  for (const [el, size, line] of all) {
    el.style.setProperty('font-size', `${size * 2}px`, 'important')
    if (line) el.style.setProperty('line-height', `${line * 2}px`, 'important')
  }
}, sel)
const splitWords = (page) => page.locator('.ws-work .cv-field b').evaluateAll((names) => names.flatMap((el) => {
  const node = el.firstChild
  const top = (i) => { const r = document.createRange(); r.setStart(node, i); r.setEnd(node, i + 1); return r.getBoundingClientRect().top }
  return [...node.data].flatMap((letter, i, all) => (i && /[\p{Script=Latin}]/u.test(letter) && /\p{L}/u.test(all[i - 1]) && top(i) > top(i - 1) + 4 ? [`${node.data.slice(0, i)}|${node.data.slice(i)}`] : []))
}))

for (const width of [320, 390, 768, 1024, 1440]) {
  test(`at ${width} every word of a project's name stays whole on its cover`, async ({ page }) => {
    watch(page, 'someone looking for their project')
    for (const names of [NAMES, WIDE]) {
      await open(page, width, names)
      await expect.poll(() => splitWords(page)).toEqual([])
    }
  })
}

for (const width of [320, 390, 768]) {
  test(`text at double size at ${width}: the cover grows, so the name is not cut off`, async ({ page }) => {
    watch(page, 'someone who reads with large text')
    await open(page, width, [...NAMES, WIDE[2], WIDE[5]])
    await double(page, '.ws-work')
    const cut = await page.locator('.ws-work .cover-art').evaluateAll((covers) => covers.filter((cover) => { const name = cover.querySelector('b'); return name.scrollHeight > name.clientHeight + 4 || name.getBoundingClientRect().bottom > cover.getBoundingClientRect().bottom + 1 }).map((cover) => cover.querySelector('b').textContent))
    expect(cut).toEqual([])
  })
}

test('a long file name stops after two lines, clear of the details under it', async ({ page }) => {
  watch(page, 'someone looking for a file they exported')
  await page.setViewportSize({ width: 390, height: 800 })
  await page.addInitScript(() => localStorage.setItem('vs-design-analytics', JSON.stringify({ toolOpens: { palette: 1 } })))
  await page.addInitScript(() => localStorage.setItem('vs-recent-exports', JSON.stringify([{ id: 'e0', tool: 'palette', toolLabel: 'Palette Builder', format: 'JSON', filename: 'a-very-long-export-file-name-for-the-northumberland-harbour-restaurant-rebrand.json', bytes: 2048, at: Date.now() - 3600e3, projectId: null }])))
  await signIn(page, { plan: 'free', projects: 0 })
  await go(page, '/projects')
  const name = page.locator('.ws-files .ws-nm')
  await expect(name).toBeVisible()
  expect(await name.evaluate((el) => ({ hidden: getComputedStyle(el).overflowY, lines: Math.round(el.clientHeight / parseFloat(getComputedStyle(el).lineHeight)) }))).toEqual({ hidden: 'hidden', lines: 2 })
})
