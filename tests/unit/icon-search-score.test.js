// The icon search's ranking tiers, Match my style and confident typo correction:
// src/utils/iconSearchScore.js, the correction state `searchIcons` returns, and the frequency table.
//
// Pure functions and a stand-in for the /search request, so no network and no DOM. The real
// frequency table, synonym groups and vocabulary are loaded, so a table or synonym change that
// breaks a headline query shows here.
//
// SEAM: searchIcons('calender') returns correctedFrom 'calender' and to 'calendar' ("calender is corrected").
// MUTATION: confidentCorrection returns null                            -> "calender is corrected" and the typo tests fail.
// MUTATION: CORRECTION_RATIO drops to 1                                 -> "a real word is never corrected" and "the ratio" fail.
// MUTATION: packsUsing ignores the plural                               -> "a plural does not make its singular look rare" fails.
// MUTATION: rankScored sorts by points before tier                      -> "a style match never crosses a tier" fails.
// MUTATION: styleBoost applies in the PARTIAL tier                      -> "style points count only in the first three tiers" fails.
// MUTATION: styleProfile accepts two icons                              -> "Match my style is off under three icons" fails.
// MUTATION: searchIcons skips the `exact` check                         -> "search as typed keeps the typed words" fails.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import zlib from 'node:zlib'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'
import { OPEN_SEARCH_REQUESTS, buildLexicon, clearSearchCache, searchIcons, tokenise } from '../../src/utils/iconSearch.js'
import {
  CORRECTION_RATIO, MY_STYLE_MIN, MY_STYLE_WINDOW, STYLE_POINTS, TIER,
  conceptOf, confidentCorrection, rankScored, styleProfile, tierOf,
} from '../../src/utils/iconSearchScore.js'
import { ICON_SYNONYM_GROUPS } from '../../src/data/iconSynonymGroups.js'
import { ICON_VOCABULARY } from '../../src/data/iconVocabulary.js'
import { ICON_WORD_FREQUENCY } from '../../src/data/iconWordFrequency.js'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..')
const lexicon = buildLexicon({
  groups: ICON_SYNONYM_GROUPS,
  vocabulary: ICON_VOCABULARY,
  confident: (words, opts) => confidentCorrection(words, ICON_WORD_FREQUENCY, opts),
})
const PACKS = ['lucide', 'tabler', 'iconoir', 'heroicons', 'ph', 'mdi']
const fix = (query) => confidentCorrection(tokenise(query), ICON_WORD_FREQUENCY, { isKnown: lexicon.known })

// A stand-in /search: the ids whose name holds every word. `calender` really is the name of a few icons.
const CATALOGUE = [
  'mdi:calender-old', 'tabler:calender', 'lucide:calendar', 'tabler:calendar', 'mdi:calendar', 'ph:calendar-blank',
  'lucide:settings', 'tabler:settings', 'ph:settings-bold', 'ph:setting', 'mdi:cog',
  'lucide:search', 'tabler:search', 'mdi:magnify',
  'lucide:trash', 'tabler:trash', 'tabler:binary', 'lucide:trash-2', 'mdi:delete',
  'lucide:home', 'ph:house', 'lucide:menu', 'mdi:hamburger-menu',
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

// ── Confident correction ────────────────────────────────────────────────────

test('calender is corrected to calendar, though some icons are really named calender', async () => {
  const out = await run('calender')
  assert.equal(out.correctedFrom, 'calender')
  assert.equal(out.to, 'calendar')
  // The corrected answer stands in for the typed one: no misspelt icon is shown.
  assert.ok(out.ids.length > 0)
  assert.ok(out.ids.every((id) => !id.includes('calender')), out.ids.join(','))
  assert.equal(out.ids[0].split(':')[1], 'calendar')
  assert.ok(out.asked.length <= OPEN_SEARCH_REQUESTS && out.asked.length === out.requests)
})

test('seting and serch are corrected, and the correction is data on the result', async () => {
  const seting = await run('seting')
  assert.deepEqual([seting.correctedFrom, seting.to], ['seting', 'setting'])
  assert.ok(seting.ids.some((id) => id.endsWith(':setting')))
  const serch = await run('serch')
  assert.deepEqual([serch.correctedFrom, serch.to], ['serch', 'search'])
  assert.ok(serch.ids.includes('lucide:search'))
})

test('the correction is a phrase for a multi-word query, and only the rare word changes', () => {
  const out = fix('calender icon')
  assert.deepEqual(out.words, ['calendar'])
  const two = fix('shopping calender')
  assert.deepEqual([two.correctedFrom, two.to], ['shopping calender', 'shopping calendar'])
})

test('a real word is never corrected', async () => {
  for (const real of ['bin', 'cog', 'stripe', 'figma', 'japan', 'loading', 'github', 'slack', 'settings', 'search',
    'calendar', 'spinner', 'gear', 'smile', 'heart', 'australia', 'hamburger', 'magnifier', 'menu', 'bell']) {
    assert.equal(fix(real), null, real)
    assert.equal(confidentCorrection([real], ICON_WORD_FREQUENCY), null, `${real} without the word lists`)
  }
  for (const real of ['bin', 'stripe', 'loading', 'settings']) {
    const out = await run(real)
    assert.deepEqual([out.correctedFrom, out.to], ['', ''], real)
  }
})

test('search as typed keeps the typed words', async () => {
  const out = await run('calender', { exact: true })
  assert.deepEqual([out.correctedFrom, out.to], ['', ''])
  // The typed answer leads; the older lexicon suggestion for the same word follows it, last.
  assert.deepEqual(out.ids.slice(0, 2).sort(), ['mdi:calender-old', 'tabler:calender'])
})

test('a correction that finds nothing is not reported, and the typed answer stands', async () => {
  clearSearchCache()
  const out = await searchIcons({
    query: 'calender', scopeKey: 'empty', lexicon, packOrder: PACKS,
    fetchIds: async (w) => (w === 'calender' ? ['mdi:calender-old'] : []),
  })
  assert.deepEqual([out.correctedFrom, out.to, out.ids], ['', '', ['mdi:calender-old']])
})

test('a lexicon with no correction rule never corrects with confidence', async () => {
  const plain = buildLexicon({ groups: ICON_SYNONYM_GROUPS, vocabulary: ICON_VOCABULARY })
  const out = await run('calender', { lexicon: plain })
  assert.equal(out.correctedFrom, '')
})

test('the ratio: a replacement must be ten times as common, and absent words count as one pack', () => {
  const table = { cabin: 10 }
  assert.equal(CORRECTION_RATIO, 10)
  assert.equal(confidentCorrection(['cabun'], table)?.to, 'cabin', 'ten packs against an absent word is enough')
  assert.equal(confidentCorrection(['cabon'], { cabin: 19, cabon: 2 }), null, '19 is under ten times 2')
  assert.equal(confidentCorrection(['cabon'], { cabin: 20, cabon: 2 })?.to, 'cabin', '20 is exactly ten times 2')
  assert.equal(confidentCorrection(['cabun'], { cabin: 9 }), null, 'a replacement in fewer than ten packs is no confident correction')
})

test('a plural does not make its singular look rare, and a plural is not a typo', () => {
  // "setting" is in 9 packs alone; with "settings" it is common enough to correct "seting".
  assert.ok(ICON_WORD_FREQUENCY.setting < CORRECTION_RATIO)
  assert.equal(fix('seting')?.to, 'setting')
  assert.equal(confidentCorrection(['gears'], { gear: 100, gears: 1 }), null)
})

test('the nearer word wins, then the commoner, and the first letter is kept', () => {
  assert.equal(confidentCorrection(['sarch'], { search: 40, march: 80 })?.to, 'search')
  assert.equal(confidentCorrection(['cabun'], { cabin: 30, cabun2: 1, cabum: 40 })?.to, 'cabum')
  assert.equal(confidentCorrection(['aabin'], { cabin: 30, rabin: 30, aabon: 31 })?.to, 'aabon')
})

test('style words, short words and words the word lists know are never touched', () => {
  assert.equal(confidentCorrection(['boldd'], { bold: 50 }), null, 'a style word is not a correction')
  assert.equal(confidentCorrection(['cab'], { cat: 50 }), null, 'three letters or fewer never change')
  assert.equal(confidentCorrection(['hart'], { heart: 50 })?.to, 'heart')
  assert.equal(confidentCorrection(['hart'], { heart: 50 }, { isKnown: (w) => w === 'hart' }), null)
  assert.equal(confidentCorrection(['hart'], null), null)
})

test('the edit limit follows the word: one edit under eight letters, two from eight', () => {
  assert.equal(confidentCorrection(['seetting'], { settings: 40 })?.to, 'settings')
  assert.equal(confidentCorrection(['seetings'], { settings: 40 })?.to, 'settings')
  assert.equal(confidentCorrection(['sttng'], { setting: 40 }), null, 'two edits on a five-letter word')
})

// ── The frequency table ─────────────────────────────────────────────────────

test('the frequency table lists words in two or more packs, as a compact object', () => {
  const entries = Object.entries(ICON_WORD_FREQUENCY)
  assert.ok(entries.length > 1000)
  assert.ok(entries.every(([w, n]) => /^[a-z]{3,}$/.test(w) && Number.isInteger(n) && n >= 2))
  assert.ok(ICON_WORD_FREQUENCY.calendar >= 10 * 3, 'calendar is in far more packs than calender')
  assert.ok(!('calender' in ICON_WORD_FREQUENCY) || ICON_WORD_FREQUENCY.calender * CORRECTION_RATIO <= ICON_WORD_FREQUENCY.calendar)
})

test('the frequency table stays small', () => {
  const file = fs.readFileSync(path.join(ROOT, 'src', 'data', 'iconWordFrequency.js'))
  assert.ok(file.length < 80 * 1024, `${file.length} bytes`)
  assert.ok(zlib.gzipSync(file).length < 30 * 1024)
})

test('the table is built from the snapshots by a script, not edited by hand', () => {
  const head = fs.readFileSync(path.join(ROOT, 'src', 'data', 'iconWordFrequency.js'), 'utf8').slice(0, 400)
  assert.match(head, /scripts\/build-icon-word-frequency\.mjs/)
  assert.ok(fs.existsSync(path.join(ROOT, 'scripts', 'build-icon-word-frequency.mjs')))
})

test('the word lists stay out of the app shell: the table and the score module load dynamically', () => {
  const src = fs.readFileSync(path.join(ROOT, 'src', 'utils', 'iconSearch.js'), 'utf8')
  assert.doesNotMatch(src, /^import .*iconWordFrequency/m)
  assert.doesNotMatch(src, /^import .*iconSearchScore/m)
  assert.match(src, /import\('\.\.\/data\/iconWordFrequency\.js'\)/)
})

// ── Concepts and tiers ──────────────────────────────────────────────────────

test('a concept is the name without its style, corner and size words', () => {
  assert.equal(conceptOf('settings'), 'settings')
  for (const n of ['settings-bold', 'settings-fill', 'settings-24-regular', 'settings-outline', 'settings-16-solid', 'settings-2']) {
    assert.equal(conceptOf(n), 'settings', n)
  }
  assert.equal(conceptOf('arrow-right-rounded'), 'arrow-right')
  assert.equal(conceptOf('bold'), 'bold', 'a name that is only a style word keeps it')
  assert.equal(conceptOf('arrow-16'), 'arrow-16', 'a size word with no style word is part of the name')
})

test('tiers: exact, synonym, whole word, partial, fuzzy', () => {
  const lit = { kind: 'literal', words: ['shopping', 'cart'] }
  assert.equal(tierOf('cart-shopping', lit), TIER.EXACT, 'any order')
  assert.equal(tierOf('shopping-cart-bold', lit), TIER.EXACT, 'a style suffix is not part of the concept')
  assert.equal(tierOf('shopping-cart-simple', lit), TIER.WHOLE_WORD)
  assert.equal(tierOf('shoppingcart', lit), TIER.PARTIAL)
  assert.equal(tierOf('shopping-cart', { kind: 'synonym', words: ['shopping', 'cart'] }), TIER.SYNONYM)
  assert.equal(tierOf('shopping-cart', { kind: 'stem', words: ['shopping', 'cart'] }), TIER.EXACT, 'the singular counts as typed')
  assert.equal(tierOf('shopping-cart', { kind: 'typo', words: ['shopping', 'cart'] }), TIER.FUZZY)
  assert.deepEqual(Object.values(TIER), [1, 2, 3, 4, 5])
})

test('exact name, then synonym, then whole word, then partial, then fuzzy', () => {
  const items = rankScored([
    { kind: 'literal', words: ['cart'], ids: ['mdi:cartridge', 'mdi:cart-plus', 'mdi:cart'] },
    { kind: 'synonym', words: ['basket'], ids: ['lucide:basket'] },
    { kind: 'typo', words: ['carts'], ids: ['mdi:carts-old'] },
  ], { packOrder: PACKS })
  assert.deepEqual(items.map((i) => [i.id, i.tier]), [
    ['mdi:cart', 1], ['lucide:basket', 2], ['mdi:cart-plus', 3], ['mdi:cartridge', 4], ['mdi:carts-old', 5],
  ])
})

test('an icon found by two answers keeps its best tier', () => {
  const items = rankScored([
    { kind: 'literal', words: ['bin'], ids: ['mdi:bin-old'] },
    { kind: 'synonym', words: ['bin'], ids: ['mdi:bin-old'] },
  ])
  assert.equal(items.length, 1)
  assert.equal(items[0].tier, TIER.WHOLE_WORD)
})

test('ids that are not pack:name are skipped', () => {
  const items = rankScored([{ kind: 'literal', words: ['a'], ids: ['nope', ':x', 'x:', 7, null, 'lucide:a'] }])
  assert.deepEqual(items.map((i) => i.id), ['lucide:a'])
})

test('items carry the concept, style and corners from the style map', () => {
  const [item] = rankScored([{ kind: 'literal', words: ['settings'], ids: ['ph:settings-bold'] }])
  assert.deepEqual([item.concept, item.style, item.corners, item.pack, item.name], ['settings', 'bold', null, 'ph', 'settings-bold'])
})

// ── Points ──────────────────────────────────────────────────────────────────

test('popularity: the earlier pack scores higher, and a concept in more packs scores higher', () => {
  const items = rankScored([{ kind: 'literal', words: ['home'], ids: ['lucide:home', 'mdi:home', 'ph:home', 'ph:home-alt'] }], { packOrder: PACKS })
  const by = Object.fromEntries(items.map((i) => [i.id, i]))
  assert.ok(by['lucide:home'].popularity > by['ph:home'].popularity)
  assert.ok(by['ph:home'].popularity > by['mdi:home'].popularity)
  // `home` is drawn by three packs here and `home-alt` by one: two points apart in the same pack
  assert.equal(by['ph:home'].popularity - by['ph:home-alt'].popularity, 2)
  assert.equal(by['ph:home-alt'].tier, TIER.WHOLE_WORD)
})

test('popularity is capped: ten for the pack and eight for the concept', () => {
  const many = Array.from({ length: 12 }, (_, i) => `pk${i}:star`)
  const [top] = rankScored([{ kind: 'literal', words: ['star'], ids: many }], { packOrder: many.map((id) => id.split(':')[0]) })
  assert.equal(top.popularity, 10 + 8)
})

test('inside a tier, the base glyph comes before its variants at equal points', () => {
  const items = rankScored([{ kind: 'literal', words: ['settings'], ids: ['ph:settings-bold', 'ph:settings'] }], { packOrder: ['ph'] })
  assert.deepEqual(items.map((i) => i.id), ['ph:settings', 'ph:settings-bold'])
})

// ── Match my style ──────────────────────────────────────────────────────────

const BOLD_PICKS = ['ph:heart-bold', 'ph:star-bold', 'ph:user-bold', 'ph:bell-bold']
const SETTINGS = [{ kind: 'literal', words: ['settings'], ids: ['lucide:settings', 'ph:settings-bold', 'tabler:settings'] }]

test('Match my style is off under three icons', () => {
  assert.equal(MY_STYLE_MIN, 3)
  assert.equal(styleProfile(['ph:heart-bold', 'ph:star-bold']), null)
  assert.equal(styleProfile(['ph:heart-bold', 'ph:heart-bold', 'ph:heart-bold']), null, 'the same icon three times is one icon')
  assert.equal(styleProfile(undefined), null)
  const off = rankScored(SETTINGS, { packOrder: PACKS, recentIds: BOLD_PICKS.slice(0, 2) })
  const none = rankScored(SETTINGS, { packOrder: PACKS })
  assert.deepEqual(off.map((i) => i.id), none.map((i) => i.id))
  assert.ok(off.every((i) => i.styleBoost === 0))
})

test('with four recent bold Phosphor icons, ph:settings-bold outranks lucide:settings inside the exact tier', () => {
  assert.equal(rankScored(SETTINGS, { packOrder: PACKS })[0].id, 'lucide:settings', 'popularity alone puts lucide first')
  const items = rankScored(SETTINGS, { packOrder: PACKS, recentIds: BOLD_PICKS })
  assert.equal(items[0].id, 'ph:settings-bold')
  assert.equal(items[0].tier, TIER.EXACT)
  assert.equal(items[0].styleBoost, STYLE_POINTS.style + STYLE_POINTS.pack)
  assert.equal(items.find((i) => i.id === 'lucide:settings').styleBoost, 0)
})

test('the profile is the commonest style, pack and corners of the last twelve, ties to the newer', () => {
  const profile = styleProfile(['mdi:a-outline', 'ph:b-bold', 'ph:c-bold', 'ph:d-fill', 'material-symbols:e-rounded'])
  assert.deepEqual([profile.style, profile.pack], ['bold', 'ph'])
  assert.equal(profile.corners, 'rounded')
  assert.equal(styleProfile(['lucide:a', 'lucide:b', 'mdi:c-outline']).corners, null)
  const old = Array.from({ length: 5 }, (_, i) => `mdi:old${i}-outline`)
  const recent = Array.from({ length: MY_STYLE_WINDOW }, (_, i) => `ph:new${i}-bold`)
  assert.equal(styleProfile([...recent, ...old]).style, 'bold', 'icons past the twelfth are ignored')
  assert.equal(styleProfile([...recent, ...old]).count, MY_STYLE_WINDOW)
  assert.equal(styleProfile(['lucide:a', 'ph:b-bold', 'lucide:c', 'ph:d-bold']).style, 'line', 'a tie goes to the more recent pick')
})

test('a style match never crosses a tier', () => {
  // The icon in the better tier has the worst pack and no style match; the one below has every point there is.
  const sources = [
    { kind: 'literal', words: ['settings'], ids: ['zz:settings'] },
    { kind: 'synonym', words: ['settings'], ids: [] },
    { kind: 'literal', words: ['setting'], ids: ['ph:setting-extra'] },
    { kind: 'synonym', words: ['cog'], ids: ['ph:cog-bold'] },
  ]
  const recentIds = ['ph:a-bold', 'ph:b-bold', 'ph:c-bold']
  const items = rankScored(sources, { packOrder: ['ph', ...Array.from({ length: 40 }, (_, i) => `p${i}`), 'zz'], recentIds })
  const byId = Object.fromEntries(items.map((i) => [i.id, i]))
  assert.equal(byId['zz:settings'].tier, TIER.EXACT)
  assert.equal(byId['ph:cog-bold'].tier, TIER.SYNONYM)
  assert.equal(byId['zz:settings'].styleBoost, 0)
  assert.equal(byId['ph:cog-bold'].styleBoost, STYLE_POINTS.style + STYLE_POINTS.pack)
  assert.ok(byId['ph:cog-bold'].points > byId['zz:settings'].points, 'it has more points than the exact name...')
  assert.ok(items.findIndex((i) => i.id === 'zz:settings') < items.findIndex((i) => i.id === 'ph:cog-bold'), '...and still ranks below it')
  const tiers = items.map((i) => i.tier)
  assert.deepEqual(tiers, [...tiers].sort((a, b) => a - b), 'tiers are never interleaved')
})

test('style points count only in the first three tiers', () => {
  const recentIds = ['ph:a-bold', 'ph:b-bold', 'ph:c-bold']
  const partial = rankScored([{ kind: 'literal', words: ['set'], ids: ['ph:settings-bold', 'lucide:settings'] }], { packOrder: PACKS, recentIds })
  assert.ok(partial.every((i) => i.tier === TIER.PARTIAL && i.styleBoost === 0))
  assert.equal(partial[0].id, 'lucide:settings', 'popularity decides a partial match')
  const fuzzy = rankScored([{ kind: 'typo', words: ['set'], ids: ['ph:set-bold', 'lucide:set'] }], { packOrder: PACKS, recentIds })
  assert.ok(fuzzy.every((i) => i.tier === TIER.FUZZY && i.styleBoost === 0))
})

// ── Through the search: the queries a person types ──────────────────────────

test('a confident correction ranks as typed: the corrected exact name is tier one', async () => {
  const out = await run('calender')
  const items = rankScored(out.sources, { packOrder: PACKS })
  assert.ok(items.length > 0)
  assert.deepEqual([items[0].tier, items[0].concept], [TIER.EXACT, 'calendar'])
  assert.ok(items.find((i) => i.id === 'ph:calendar-blank'), 'a variant of the corrected word is still found')
  assert.ok(items.every((i) => !i.id.includes('calender')))
})

test('typo queries: seting, calender and serch each reach the icon a person means', async () => {
  const expect = { seting: ['setting', 'settings'], calender: ['calendar'], serch: ['search'] }
  for (const [query, concepts] of Object.entries(expect)) {
    const out = await run(query)
    assert.ok(out.correctedFrom, query)
    const items = rankScored(out.sources, { packOrder: PACKS })
    assert.ok(concepts.includes(items[0].concept), `${query}: ${items[0].id}`)
    assert.equal(items[0].tier, TIER.EXACT)
  }
})

test('synonym queries: bin finds trash before binary, and no synonym query is corrected', async () => {
  for (const q of ['bin', 'cog', 'gear', 'magnifier', 'profile', 'hamburger']) {
    const out = await run(q)
    assert.deepEqual([out.correctedFrom, out.to], ['', ''], q)
  }
  const bin = await run('bin')
  const items = rankScored(bin.sources, { packOrder: PACKS })
  const trash = items.findIndex((i) => i.concept === 'trash')
  const binary = items.findIndex((i) => i.id === 'tabler:binary')
  assert.ok(trash >= 0 && binary >= 0 && trash < binary)
  assert.equal(items[trash].tier, TIER.SYNONYM)
  assert.equal(items[binary].tier, TIER.PARTIAL)
  const cog = rankScored((await run('cog')).sources, { packOrder: PACKS })
  assert.equal(cog[0].id, 'mdi:cog', 'an icon named as typed is the exact tier')
})
