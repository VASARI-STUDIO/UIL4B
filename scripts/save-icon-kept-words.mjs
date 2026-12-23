// Saves which real words and icon names the icon search would take for a misspelling, so it leaves
// them alone. The words are only checked against, not kept: the file holds a Bloom filter of them.
// Run it after changing the correction rule or its word lists, naming one or more hunspell .dic files.
//   node scripts/save-icon-kept-words.mjs path/to/en_US.dic path/to/en_GB.dic
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { RIGHT_SPELLING } from '../src/data/iconSpellings.js'
import * as lists from '../src/data/iconLexicon.js'
import { buildLexicon, keptWordBits, planSearch, stemWord } from '../src/utils/iconSearch.js'

const BITS_PER_WORD = 8
const lexicon = buildLexicon({
  groups: lists.ICON_SYNONYM_GROUPS, vocabulary: lists.ICON_VOCABULARY, curated: lists.ICON_CURATED_WORDS,
  everyday: lists.ICON_EVERYDAY_WORDS, realWords: lists.ICON_REAL_WORDS,
})
// The common endings the English dictionaries mark by letter: plural, past, -ing, -er, un-.
function forms(word, flags) {
  const soft = word.endsWith('e') ? word.slice(0, -1) : word
  const y = /[^aeiou]y$/.test(word) ? word.slice(0, -1) : ''
  const out = [word]
  if (flags.includes('S')) out.push(y ? `${y}ies` : /(s|x|z|ch|sh)$/.test(word) ? `${word}es` : `${word}s`)
  if (flags.includes('D')) out.push(y ? `${y}ied` : `${soft}ed`)
  if (flags.includes('G')) out.push(`${soft}ing`)
  if (flags.includes('R')) out.push(y ? `${y}ier` : `${soft}er`)
  const base = [...out]
  if (flags.includes('U')) out.push(...base.map(form => `un${form}`))
  return out
}

const words = new Set()
for (const file of process.argv.slice(2)) {
  for (const line of readFileSync(file, 'latin1').split(/\r?\n/).slice(1)) {
    const [entry, flags = ''] = line.split('/')
    for (const form of forms(entry.toLowerCase(), flags)) words.add(form)
  }
}
// An icon's whole name is a name to keep, most of all a brand's.
const dir = new URL('../public/iconify/collections/', import.meta.url)
for (const file of readdirSync(dir)) {
  const d = JSON.parse(readFileSync(new URL(file, dir), 'utf8'))
  for (const name of [...(d.uncategorized ?? []), ...Object.values(d.categories ?? {}).flat()]) words.add(name)
}
const changed = new Set([...words].filter(word => /^[a-z]{3,}$/.test(word) && !RIGHT_SPELLING.has(word) && planSearch(word, lexicon).query !== word))
// A plural is covered by its singular.
const kept = [...changed].filter(word => stemWord(word) === word || !changed.has(stemWord(word)))
// About one other word in forty is kept by chance, so the pattern is the first that keeps none of the common slips.
const slips = readFileSync(new URL('../tests/fixtures/icon-common-slips.txt', import.meta.url), 'utf8').trim().split(/\r?\n/)
  .map(line => line.split(' ')[0]).flatMap(slip => [...new Set([slip, stemWord(slip)])]).filter(slip => !kept.includes(slip))
const size = Math.ceil(kept.length * BITS_PER_WORD / 8)
let bytes
let salt = 0
for (; ; salt++) {
  if (salt > 20_000) throw new Error('no pattern leaves every common slip out')
  bytes = new Uint8Array(size)
  for (const word of kept) for (const bit of keptWordBits(word, size * 8, salt)) bytes[bit >> 3] |= 1 << (bit & 7)
  if (!slips.some(slip => keptWordBits(slip, size * 8, salt).every(bit => bytes[bit >> 3] & (1 << (bit & 7))))) break
}
writeFileSync(new URL('../src/data/iconKeptWords.js', import.meta.url),
  `// Real words and icon names that look like a misspelling. Written by scripts/save-icon-kept-words.mjs.\nexport const ICON_KEPT_WORDS = '${Buffer.from(bytes).toString('base64')}'\nexport const ICON_KEPT_SALT = ${salt}\n`)
console.log(`${kept.length} words, ${bytes.length} bytes`)
