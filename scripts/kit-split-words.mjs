// Walks every page of the four v2 kits for a brand whose name holds a very long word, and lists any page where that word
// shows up broken into pieces (a text node that holds a piece of the word but not the word whole).
//   node scripts/kit-split-words.mjs [name ...]     exit 1 when any word is split
//   node scripts/kit-split-words.mjs --sample        the default sample brand's own text (name, tagline, lead) on every page, wide and
//                                                    A4, all four kits: a word set only in pieces (text nodes) and, when Playwright's
//                                                    Chromium is installed, any text that runs past its own box or the page (drawn)
import { loadEngine, siteBrand } from '../api/_lib/exportThemeRoute.js'
import { v2Theme } from '../api/_lib/exportThemes/v2/index.js'
import { buildDoc } from '../api/_lib/exportThemes/fonts/v2/08_v2_book/lib/doc.js'
import { pages as pageList } from '../api/_lib/exportThemes/fonts/v2/08_v2_book/lib/pagelist.js'
import { DESIGN, KITS } from './kit-zip-trees.mjs'
import { uil4bBrand, UIL4B_DESIGN } from './export-templates/uil4b-project.mjs'
import { BRAND, SAMPLE_PAGE } from '../src/components/home/uil4bKit.js'

export const LONG_NAMES = ['Internationalisation', 'Wollongong Electrical', 'Bundaberg Rum Distillery Tours']
const decode = (s) => s.replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&#0?39;|&apos;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>')

// Every text node on a page, in order. A <br> or any tag ends a node, so a word cut across two rows is two nodes.
export function textNodes(html) {
  return html.replace(/<(style|script)\b[\s\S]*?<\/\1>/gi, '').split(/<[^>]*>/).map((t) => decode(t).trim()).filter(Boolean)
}
// The words of `name` that appear in a page only as pieces: a token of 4+ letters that is a proper piece of a word of the name.
export function splitWordsOnPage(html, name) {
  const words = name.split(/\s+/).filter(Boolean), out = new Set()
  for (const node of textNodes(html)) {
    for (const tok of node.split(/[\s\-\u2010\u2011\u00ad]+/).map((x) => x.replace(/^[^\p{L}]+|[^\p{L}]+$/gu, '')).filter((x) => x.length >= 4)) {
      const low = tok.toLowerCase()
      for (const w of words) if (w.length > tok.length && w.toLowerCase().includes(low) && !words.some((o) => o.toLowerCase() === low)) out.add(`${tok} (of ${w})`)
    }
  }
  return [...out]
}

export async function walk(name, kits = KITS) {
  const E = await loadEngine(), brand = siteBrand(E.projectToBrand({ design: DESIGN, projectName: name })), found = []
  for (const kit of kits) {
    const theme = await v2Theme(kit, brand, DESIGN)
    for (const size of ['wide', 'a4']) {
      const doc = buildDoc(theme, { size, edition: 'pro' }), ids = pageList(theme).PRO
      const sections = doc.html.match(/<section\b[^>]*\bclass="(?:[^"]*\s)?pg(?:\s[^"]*)?"[\s\S]*?(?=<section\b[^>]*\bclass="(?:[^"]*\s)?pg|<script>)/g) || []
      sections.forEach((sec, i) => { const bad = splitWordsOnPage(sec, name); if (bad.length) found.push({ kit, size, page: ids[i] || `#${i}`, bad }) })
    }
  }
  return found
}

// The words of a text with 5+ letters, lower case, punctuation off.
const wordsOf = (text) => [...new Set(String(text).replace(/[^\p{L}\p{N}\s]/gu, ' ').split(/\s+/).filter((w) => w.length >= 5).map((w) => w.toLowerCase()))]
const lastTok = (n) => n.split(/\s+/).pop().replace(/[\u00ad\-\u2010\u2011]+$/, '').replace(/[^\p{L}]+$/u, '')
const firstTok = (n) => n.split(/\s+/)[0].replace(/^[^\p{L}]+/u, '').replace(/[^\p{L}]+$/u, '')
/** Words of `words` that a page draws only in pieces: neighbouring text nodes (2 to 4) that join into a word, none of them the word whole. */
export function brokenWords(html, words) {
  const nodes = textNodes(html), out = new Set()
  for (let i = 0; i < nodes.length; i++) for (let span = 2; span <= 4 && i + span <= nodes.length; span++) {
    const parts = nodes.slice(i, i + span).map((n, k, a) => (k === 0 ? lastTok(n) : k === a.length - 1 ? firstTok(n) : n.replace(/[^\p{L}]/gu, '')))
    const joined = parts.join('').toLowerCase()
    if (parts.every((x) => x) && words.includes(joined) && !parts.some((x) => x.toLowerCase() === joined)) out.add(`${parts.join(' | ')} (of ${joined})`)
  }
  return [...out]
}

const PAGE_SECTIONS = /<section\b[^>]*\bclass="(?:[^"]*\s)?pg(?:\s[^"]*)?"[\s\S]*?(?=<section\b[^>]*\bclass="(?:[^"]*\s)?pg|<script>)/g

/** Every page of every kit for the default sample brand: [{ kit, size, ids, html (the whole document) , sections }]. */
export async function sampleBooks(kits = KITS) {
  const theme = (kit) => v2Theme(kit, siteBrand(uil4bBrand()), UIL4B_DESIGN), out = []
  for (const kit of kits) {
    const th = await theme(kit)
    for (const size of ['wide', 'a4']) {
      const doc = buildDoc(th, { size, edition: 'pro' })
      out.push({ kit, size, ids: pageList(th).PRO, html: doc.html, sections: doc.html.match(PAGE_SECTIONS) || [] })
    }
  }
  return out
}

/** Pages where a word of the sample brand's text shows only in pieces. */
export async function walkSample(kits = KITS) {
  const words = wordsOf([BRAND, SAMPLE_PAGE.tagline, SAMPLE_PAGE.lead].join(' ')), found = []
  for (const b of await sampleBooks(kits)) b.sections.forEach((sec, i) => { const bad = brokenWords(sec, words); if (bad.length) found.push({ kit: b.kit, size: b.size, page: b.ids[i] || `#${i}`, bad }) })
  return found
}

/** Drawn check: text that runs past its own box or past its page (needs Playwright's Chromium). A one or two character specimen (an "Aa" cut by the page edge) is a deliberate bleed and is skipped. Returns null when there is none to launch. */
export async function overflowSample(kits = KITS) {
  let browser
  try { browser = await (await import('playwright')).chromium.launch({ headless: true }) } catch { return null }
  const found = []
  try {
    for (const b of await sampleBooks(kits)) {
      const page = await browser.newPage({ viewport: { width: b.size === 'a4' ? 794 : 1280, height: 900 } })
      try {
        await page.setContent(b.html, { waitUntil: 'networkidle' })
        await page.evaluate(() => document.fonts.ready)
        const rows = await page.evaluate(() => [...document.querySelectorAll('section.pg')].map((sec, i) => {
          const sr = sec.getBoundingClientRect(), bad = new Set(), walker = document.createTreeWalker(sec, NodeFilter.SHOW_TEXT)
          for (let n = walker.nextNode(); n; n = walker.nextNode()) {
            const text = n.textContent.trim(); if (!text || !n.parentElement || /^(STYLE|SCRIPT)$/.test(n.parentElement.tagName)) continue
            const r = document.createRange(); r.selectNodeContents(n)
            const t = r.getBoundingClientRect(), el = n.parentElement.getBoundingClientRect()
            if (!t.width) continue
            const pastBox = el.width > 0 && t.right > el.right + 1.5, pastPage = t.right > sr.right + 1 || t.left < sr.left - 1 || t.bottom > sr.bottom + 1
            if (pastBox || (pastPage && text.length > 2)) bad.add(`${text.slice(0, 40)} (${pastBox ? 'past its box' : 'past the page'})`)
          }
          return { i, bad: [...bad] }
        }))
        for (const r of rows) if (r.bad.length) found.push({ kit: b.kit, size: b.size, page: b.ids[r.i] || `#${r.i}`, bad: r.bad })
      } finally { await page.close() }
    }
  } finally { await browser.close() }
  return found
}

if (process.argv[1]?.endsWith('kit-split-words.mjs') && process.argv.includes('--sample')) {
  const split = await walkSample(), drawn = await overflowSample()
  console.log(`sample brand: ${split.length} page(s) show a word only in pieces`)
  for (const x of split) console.log(`  ${x.kit} ${x.size} ${x.page}: ${x.bad.join(', ')}`)
  if (drawn === null) console.log('sample brand: text past its box NOT checked (no Playwright Chromium)')
  else {
    console.log(`sample brand: ${drawn.length} page(s) draw text past its box or the page`)
    for (const x of drawn) console.log(`  ${x.kit} ${x.size} ${x.page}: ${x.bad.join('; ')}`)
  }
  process.exit(split.length || drawn?.length ? 1 : 0)
} else if (process.argv[1]?.endsWith('kit-split-words.mjs')) {
  let n = 0
  for (const name of process.argv.length > 2 ? process.argv.slice(2) : LONG_NAMES) {
    const f = await walk(name); n += f.length
    console.log(`${name}: ${f.length} page(s) split a word`)
    for (const x of f) console.log(`  ${x.kit} ${x.size} ${x.page}: ${x.bad.join(', ')}`)
  }
  process.exit(n ? 1 : 0)
}
