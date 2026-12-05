// The icon search's matching and ranking: src/utils/iconSearch.js and its word lists.
//
// Pure functions and a stand-in for the /search request, so no network and no DOM. The real
// word lists are loaded, so a synonym or vocabulary change that breaks a headline query shows here.
//
// MUTATION: stemWord stops dropping -ies                 -> "plurals become singulars" fails.
// MUTATION: editDistance counts a swap as two edits      -> "a swap is one edit" fails.
// MUTATION: typoLimit returns 2 for every length         -> "the typo limit follows the word length" fails.
// MUTATION: synonymVariants returns []                   -> "a synonym always expands" and the `dustbin` test fail.
// MUTATION: tierFor puts the literal substring above the synonym exact name -> "bin finds trash before binary" fails.
// MUTATION: rankIds drops the round-robin (sort by pack only) -> "the sets take turns" fails.
// MUTATION: raise OPEN_SEARCH_REQUESTS to 4                -> "a query costs at most three requests" fails.
// MUTATION: remove the cache lookup in asker()            -> "the same query is asked once" fails.
// MUTATION: import iconLexicon.js statically from iconSearch.js -> "the word lists stay out of the app shell" fails.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import zlib from 'node:zlib'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'
import {
  OPEN_SEARCH_REQUESTS, buildLexicon, clearSearchCache, correctQuery, editDistance, localMatches,
  rankIds, searchIcons, stemWord, stemVariant, synonymVariants, tokenise, typoLimit,
} from '../../src/utils/iconSearch.js'
import { ICON_SYNONYM_GROUPS } from '../../src/data/iconSynonymGroups.js'
import { ICON_VOCABULARY } from '../../src/data/iconVocabulary.js'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..')
const lexicon = buildLexicon({ groups: ICON_SYNONYM_GROUPS, vocabulary: ICON_VOCABULARY })
const PACKS = ['lucide', 'tabler', 'iconoir', 'heroicons', 'ph', 'mdi']

// A stand-in /search: the ids whose name holds every word, from a small catalogue.
const CATALOGUE = [
  'lucide:calendar', 'tabler:calendar', 'lucide:calendars', 'mdi:calendars', 'mdi:calendar',
  'lucide:settings', 'tabler:settings', 'lucide:home', 'tabler:home', 'ph:house', 'mdi:home', 'mdi:home-outline',
  'tabler:arrows-sort', 'lucide:arrow-up', 'tabler:arrow-up', 'tabler:arrow-up-right',
  'lucide:trash', 'tabler:trash', 'tabler:binary', 'lucide:binoculars', 'lucide:trash-2',
  'lucide:shopping-cart', 'tabler:shopping-cart', 'ph:shopping-cart', 'mdi:cart', 'mdi:cart-outline',
]
function service() {
  const asked = []
  const fetchIds = async (words) => {
    asked.push(words)
    const parts = words.split(' ')
    return CATALOGUE.filter((id) => parts.every((w) => id.split(':')[1].includes(w)))
  }
  return { asked, fetchIds }
}
const run = async (query, extra = {}) => {
  clearSearchCache()
  const s = service()
  const out = await searchIcons({ query, scopeKey: 't', fetchIds: s.fetchIds, packOrder: PACKS, lexicon, ...extra })
  return { ...out, asked: s.asked }
}

// ── Words ───────────────────────────────────────────────────────────────────

test('tokenise lowercases, splits on space, hyphen and underscore, drops filler and keeps four words', () => {
  assert.deepEqual(tokenise('  Shopping_Cart '), ['shopping', 'cart'])
  assert.deepEqual(tokenise('the home icon'), ['home'])
  assert.deepEqual(tokenise('arrow-up   right'), ['arrow', 'up', 'right'])
  assert.deepEqual(tokenise('a b c d e f'), ['b', 'c', 'd', 'e'])
  assert.deepEqual(tokenise('icon'), ['icon'], 'a query of only filler keeps its words')
  assert.deepEqual(tokenise(''), [])
})

test('plurals become singulars', () => {
  assert.equal(stemWord('homes'), 'home')
  assert.equal(stemWord('arrows'), 'arrow')
  assert.equal(stemWord('cookies'), 'cooky')
  assert.equal(stemWord('boxes'), 'box')
  assert.equal(stemWord('glasses'), 'glass')
  assert.equal(stemWord('matches'), 'match')
})

test('words that only look plural, and short words, keep their form', () => {
  for (const w of ['bus', 'class', 'axis', 'cat', 'ties', 'gas']) assert.equal(stemWord(w), w)
})

test('a stem is a variant only when a word changes', () => {
  assert.equal(stemVariant(['homes']).query, 'home')
  assert.equal(stemVariant(['up', 'arrows']).query, 'up arrow')
  assert.equal(stemVariant(['home']), null)
})

// ── Typos ───────────────────────────────────────────────────────────────────

test('a swap is one edit', () => {
  assert.equal(editDistance('calendar', 'calenadr', 2), 1)
  assert.equal(editDistance('setings', 'settings', 2), 1)
  assert.equal(editDistance('abc', 'xyz', 2), 3, 'past the limit reports limit + 1')
  assert.equal(editDistance('same', 'same'), 0)
})

test('the typo limit follows the word length', () => {
  assert.equal(typoLimit('bin'), 0)
  assert.equal(typoLimit('cart'), 1)
  assert.equal(typoLimit('calendar'.slice(0, 7)), 1)
  assert.equal(typoLimit('calendar'), 2)
})

test('the headline typos are corrected, and known or short words are left alone', () => {
  assert.equal(lexicon.correct('calender'), 'calendar')
  assert.equal(lexicon.correct('setings'), 'settings')
  assert.equal(lexicon.correct('notifcation'), 'notification')
  assert.equal(lexicon.correct('calendar'), '', 'a known word is never corrected')
  assert.equal(lexicon.correct('bnx'), '', 'a word under four letters is never corrected')
  assert.equal(lexicon.correct('zzzqqqxyz'), '')
})

test('one correction per query, on the first unknown word', () => {
  assert.equal(correctQuery(['calender', 'setings'], lexicon).query, 'calendar setings')
  assert.equal(correctQuery(['calendar'], lexicon), null)
})

test('a correction is looked up in under 50 ms', () => {
  const start = performance.now()
  for (const w of ['setings', 'calender', 'shoping', 'notifcation']) lexicon.correct(w)
  assert.ok(performance.now() - start < 50)
})

// ── Synonyms ────────────────────────────────────────────────────────────────

test('a synonym always expands, in both directions', () => {
  assert.deepEqual(synonymVariants(['bin'], lexicon).slice(0, 2).map((v) => v.query), ['trash', 'delete'])
  assert.ok(synonymVariants(['trash'], lexicon).some((v) => v.query === 'bin'))
  assert.ok(synonymVariants(['home'], lexicon).some((v) => v.query === 'house'))
  assert.ok(synonymVariants(['shopping', 'cart'], lexicon).some((v) => v.query === 'cart'), 'a phrase can be a term')
  assert.deepEqual(synonymVariants(['zzzqqqxyz'], lexicon), [])
  assert.deepEqual(synonymVariants(['bin'], null), [])
})

test('there are 150 to 260 synonym groups and no group repeats a word', () => {
  assert.ok(ICON_SYNONYM_GROUPS.length >= 150 && ICON_SYNONYM_GROUPS.length <= 260, String(ICON_SYNONYM_GROUPS.length))
  for (const g of ICON_SYNONYM_GROUPS) {
    assert.equal(new Set(g).size, g.length, g.join(','))
    for (const t of g) assert.ok(t.length >= 2 && t === t.toLowerCase(), t)
  }
})

// ── Ranking ─────────────────────────────────────────────────────────────────

test('bin finds trash before binary', async () => {
  const out = await run('bin')
  assert.ok(out.ids.indexOf('lucide:trash') < out.ids.indexOf('tabler:binary'))
  assert.ok(out.ids.indexOf('tabler:trash') < out.ids.indexOf('lucide:binoculars'))
})

test('dustbin, homes, calendars and arrows find what they mean', async () => {
  assert.deepEqual((await run('dustbin')).ids.slice(0, 2), ['lucide:trash', 'tabler:trash'])
  const homes = (await run('homes')).ids
  assert.deepEqual(homes.slice(0, 3), ['lucide:home', 'tabler:home', 'ph:house'])
  const calendars = (await run('calendars')).ids
  assert.deepEqual(calendars.slice(0, 2), ['lucide:calendars', 'mdi:calendars'])
  assert.ok(calendars.includes('lucide:calendar') && calendars.includes('tabler:calendar'))
  const arrows = (await run('arrows')).ids
  assert.equal(arrows[0], 'tabler:arrows-sort', 'the name as typed comes first')
  assert.ok(arrows.includes('lucide:arrow-up'))
})

test('the sets take turns in the top rows', () => {
  const ranked = rankIds([
    { kind: 'literal', words: ['home'], ids: ['tabler:home-outline', 'tabler:home-2', 'tabler:home', 'lucide:home'] },
    { kind: 'synonym', words: ['house'], ids: ['ph:house'] },
  ], PACKS)
  assert.deepEqual(ranked.slice(0, 2), ['lucide:home', 'tabler:home'])
  assert.ok(ranked.indexOf('tabler:home') < ranked.indexOf('tabler:home-outline'), 'the base glyph comes before its own variants')
  assert.ok(ranked.indexOf('ph:house') > ranked.indexOf('tabler:home-outline'), 'a synonym ranks below the words as typed')
})

test('an exact name wins over a style variant and a longer name', () => {
  const ranked = rankIds([{ kind: 'literal', words: ['star'], ids: ['lucide:star-off', 'lucide:star-filled', 'lucide:star', 'lucide:stars'] }], PACKS)
  assert.deepEqual(ranked, ['lucide:star', 'lucide:star-filled', 'lucide:star-off', 'lucide:stars'])
})

test('an icon found by several searches keeps its best tier and appears once', () => {
  const ranked = rankIds([
    { kind: 'literal', words: ['bin'], ids: ['tabler:binary'] },
    { kind: 'typo', words: ['bin'], ids: ['tabler:binary', 'lucide:bin'] },
  ], PACKS)
  // binary stays in the literal's tier (4) rather than dropping to the typo tier, where lucide would lead.
  assert.deepEqual(ranked, ['tabler:binary', 'lucide:bin'])
})

test('re-ranking 3,000 icons takes under 50 ms', () => {
  const ids = Array.from({ length: 3000 }, (_, i) => `${PACKS[i % PACKS.length]}:thing-${i}-home`)
  const start = performance.now()
  rankIds([{ kind: 'literal', words: ['home'], ids }], PACKS)
  assert.ok(performance.now() - start < 50)
})

// ── Multi-word ──────────────────────────────────────────────────────────────

test('the words may come in any order', async () => {
  const up = (await run('up arrow')).ids
  assert.deepEqual(up.slice(0, 2), ['lucide:arrow-up', 'tabler:arrow-up'])
  const cart = (await run('cart shopping')).ids
  assert.deepEqual(cart.slice(0, 3), ['lucide:shopping-cart', 'tabler:shopping-cart', 'ph:shopping-cart'])
})

test('the local lists match every word in any order, through plurals and synonyms', () => {
  assert.ok(localMatches('arrow-up', ['up', 'arrow'], null))
  assert.ok(!localMatches('arrow-down', ['up', 'arrow'], null))
  assert.ok(localMatches('arrow-up', ['up', 'arrows'], null), 'the singular counts')
  assert.ok(localMatches('trash-can', ['bin'], lexicon), 'a synonym counts once the lists are loaded')
  assert.ok(!localMatches('trash-can', ['bin'], null))
})

// ── Requests ────────────────────────────────────────────────────────────────

test('a query costs at most three requests', async () => {
  for (const q of ['homes', 'bin', 'setings', 'calender', 'shopping carts', 'dustbins']) {
    const out = await run(q)
    assert.ok(out.asked.length <= OPEN_SEARCH_REQUESTS, `${q} asked ${out.asked.length}`)
    assert.equal(out.asked.length, out.requests, q)
  }
})

test('a typo is offered only when nothing else matched, and mixed in last when something did', async () => {
  const none = await run('calender')
  assert.deepEqual([none.ids, none.correction], [[], 'calendar'])
  assert.equal((await run('setings')).correction, 'settings')
  // One match for the words as typed, then the corrected spelling's icons after it.
  clearSearchCache()
  const mixed = await searchIcons({
    query: 'calender', scopeKey: 'mix', lexicon, packOrder: PACKS,
    fetchIds: async (w) => (w === 'calender' ? ['mdi:calender-old'] : w === 'calendar' ? ['lucide:calendar'] : []),
  })
  assert.deepEqual(mixed.ids, ['mdi:calender-old', 'lucide:calendar'])
  assert.equal(mixed.correction, '')
})

test('eight matches are enough: no typo request goes out', async () => {
  clearSearchCache()
  const asked = []
  await searchIcons({
    query: 'calender', scopeKey: 'eight', lexicon, packOrder: PACKS,
    fetchIds: async (w) => { asked.push(w); return Array.from({ length: 8 }, (_, i) => `lucide:calender-${i}`) },
  })
  assert.deepEqual(asked, ['calender'])
})

test('the same query is asked once, and a failed ask is asked again', async () => {
  clearSearchCache()
  const s = service()
  await searchIcons({ query: 'homes', scopeKey: 'c', fetchIds: s.fetchIds, lexicon })
  const first = s.asked.length
  await searchIcons({ query: 'homes', scopeKey: 'c', fetchIds: s.fetchIds, lexicon })
  assert.equal(s.asked.length, first)
  await searchIcons({ query: 'homes', scopeKey: 'other-scope', fetchIds: s.fetchIds, lexicon })
  assert.equal(s.asked.length, first * 2, 'another scope is another answer')

  clearSearchCache()
  let fail = true
  const flaky = async () => { if (fail) throw new Error('down'); return ['lucide:home'] }
  await assert.rejects(searchIcons({ query: 'home', scopeKey: 'f', fetchIds: flaky, lexicon }))
  fail = false
  assert.deepEqual((await searchIcons({ query: 'home', scopeKey: 'f', fetchIds: flaky, lexicon })).ids, ['lucide:home'])
})

test('a variant that fails is no answer, and the words as typed still resolve', async () => {
  clearSearchCache()
  const out = await searchIcons({
    query: 'homes', scopeKey: 'v', lexicon,
    fetchIds: async (w) => { if (w !== 'homes') throw new Error('down'); return ['lucide:homes'] },
  })
  assert.deepEqual(out.ids, ['lucide:homes'])
})

// ── The word lists ──────────────────────────────────────────────────────────

test('the word lists are under 25 KB gzipped', () => {
  const read = (f) => fs.readFileSync(path.join(ROOT, 'src', 'data', f))
  const all = Buffer.concat(['iconLexicon.js', 'iconSynonymGroups.js', 'iconVocabulary.js'].map(read))
  const gz = zlib.gzipSync(all, { level: 9 }).length
  assert.ok(gz > 5_000, `${gz} bytes: the lists are not loaded`)
  assert.ok(gz < 25_000, `${gz} bytes gzipped`)
})

test('the word lists stay out of the app shell: only a dynamic import reaches them', () => {
  const strip = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '')
  const dirs = ['src/pages', 'src/utils', 'src/components', 'src/data', 'src/hooks', 'src/context']
  const offenders = []
  const walk = (dir) => {
    for (const entry of fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true })) {
      const rel = `${dir}/${entry.name}`
      if (entry.isDirectory()) { walk(rel); continue }
      if (!/\.jsx?$/.test(entry.name)) continue
      const src = strip(fs.readFileSync(path.join(ROOT, rel), 'utf8'))
      if (/from\s*['"][^'"]*(iconLexicon|iconSynonymGroups|iconVocabulary)(\.js)?['"]/.test(src) && !rel.startsWith('src/data/iconLexicon')) offenders.push(rel)
    }
  }
  for (const d of dirs) if (fs.existsSync(path.join(ROOT, d))) walk(d)
  assert.deepEqual(offenders, [], 'a static import pulls the word lists into whatever chunk holds the importer')
  const search = strip(fs.readFileSync(path.join(ROOT, 'src/utils/iconSearch.js'), 'utf8'))
  assert.match(search, /import\(\s*'\.\.\/data\/iconLexicon\.js'\s*\)/, 'the lists load through a dynamic import')
})
