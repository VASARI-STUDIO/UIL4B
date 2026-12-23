// Saves the icon service's answers (ids only) for the search order tests, which run offline.
//   node scripts/icon-search-fixtures.mjs            every curated or saved word
//   node scripts/icon-search-fixtures.mjs --fresh    ask everything again
// Answers are trimmed to the first few sets per name, so the file stays small and keeps every name.
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { expandQuery } from '../src/data/iconConcepts.js'
import { MAIN_SHAPE_WORDS } from '../src/data/iconMainShapes.js'
import { clearSearchCache, searchIcons, tokenise } from '../src/utils/iconSearch.js'

const FILE = new URL('../tests/fixtures/icon-search-answers.json', import.meta.url)
const PER_NAME = 3
const page = readFileSync(new URL('../src/pages/IconLibrary.jsx', import.meta.url), 'utf8')
const prefixes = [...page.match(/const INTERFACE_PACKS = \[(.*)\]/)[1].matchAll(/'([^']+)'/g)].map(m => m[1])
  .concat('simple-icons', 'logos', 'flat-color-icons', 'twemoji', 'noto', 'fluent-emoji', 'openmoji', 'devicon', 'skill-icons', 'vscode-icons')
const PREFERRED = ['lucide', 'tabler', 'ph', 'heroicons', 'iconoir', 'mdi', 'material-symbols', 'solar']

const saved = existsSync(FILE) && !process.argv.includes('--fresh') ? JSON.parse(readFileSync(FILE, 'utf8')) : { words: {}, answers: {} }
// Extra words may be named after the script: node scripts/icon-search-fixtures.mjs kitten pasword
const words = [...new Set([...MAIN_SHAPE_WORDS, ...Object.keys(saved.words), ...process.argv.slice(2).filter(arg => !arg.startsWith('--'))])]

function trim(ids) {
  const perName = new Map()
  const rank = id => (PREFERRED.indexOf(id.split(':')[0]) + 1 || PREFERRED.length + 1)
  const keep = new Set([...ids].sort((a, b) => rank(a) - rank(b)).filter((id) => {
    const name = id.split(':')[1]
    perName.set(name, (perName.get(name) ?? 0) + 1)
    return perName.get(name) <= PER_NAME
  }))
  return ids.filter(id => keep.has(id))
}

async function ask(term) {
  if (saved.answers[term]) return saved.answers[term]
  const url = `https://api.iconify.design/search?${new URLSearchParams({ prefixes: prefixes.join(','), query: term, limit: '999' })}`
  for (let attempt = 0; attempt < 4; attempt++) {
    const res = await fetch(url)
    if (res.ok) {
      await new Promise(resolve => setTimeout(resolve, 120))
      return (saved.answers[term] = trim((await res.json()).icons ?? []))
    }
    await new Promise(resolve => setTimeout(resolve, 3000 * (attempt + 1)))
  }
  throw new Error(`no answer for ${term}`)
}

const started = Date.now()
for (const word of words) {
  // Every word is worked out again, so a change in what is asked is picked up; saved answers are reused.
  // Stop before a long run is cut off; run again to carry on.
  if (Date.now() - started > 75_000) break
  clearSearchCache()
  const { terms } = expandQuery(word)
  const asked = new Set()
  await searchIcons({
    query: word,
    scopeKey: word,
    fetchIds: async (q) => {
      const list = q === tokenise(word).join(' ') ? terms : [q]
      list.forEach(term => asked.add(term))
      return [...new Set((await Promise.all(list.map(ask))).flat())]
    },
  })
  saved.words[word] = [...asked]
}
// One word per line, so a change to one answer shows as one line.
const lines = table => Object.entries(table).map(([key, list]) => `${JSON.stringify(key)}:${JSON.stringify(list)}`).join(',\n')
writeFileSync(FILE, `{"words":{\n${lines(saved.words)}\n},"answers":{\n${lines(saved.answers)}\n}}\n`)
const left = words.filter(word => !saved.words[word]).length
console.log(`${Object.keys(saved.words).length} words saved, ${left} to go, most requests for one word: ${Math.max(...Object.values(saved.words).map(list => list.length))}`)
