// Walks every page of the four v2 kits for a brand whose name holds a very long word, and lists any page where that word
// shows up broken into pieces (a text node that holds a piece of the word but not the word whole).
//   node scripts/kit-split-words.mjs [name ...]     exit 1 when any word is split
import { loadEngine, siteBrand } from '../api/_lib/exportThemeRoute.js'
import { v2Theme } from '../api/_lib/exportThemes/v2/index.js'
import { buildDoc } from '../api/_lib/exportThemes/fonts/v2/08_v2_book/lib/doc.js'
import { pages as pageList } from '../api/_lib/exportThemes/fonts/v2/08_v2_book/lib/pagelist.js'
import { DESIGN, KITS } from './kit-zip-trees.mjs'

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

if (process.argv[1]?.endsWith('kit-split-words.mjs')) {
  let n = 0
  for (const name of process.argv.length > 2 ? process.argv.slice(2) : LONG_NAMES) {
    const f = await walk(name); n += f.length
    console.log(`${name}: ${f.length} page(s) split a word`)
    for (const x of f) console.log(`  ${x.kit} ${x.size} ${x.page}: ${x.bad.join(', ')}`)
  }
  process.exit(n ? 1 : 0)
}
