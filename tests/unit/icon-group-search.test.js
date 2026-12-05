// "Something missing?" on an icon group: src/utils/iconGroupSearch.js.
//
// The search is the library's own Iconify /search, scoped to the packs the viewer may browse, then
// checked again on the way back. A fixed table and a stand-in fetch; no network, no DOM.
//
// MUTATION: drop canSeeIcon from groupSearchRefs      -> "a free viewer never gets a Pro-only icon" fails.
// MUTATION: drop the isAnimatedPack checks            -> "animated sets are left out" fails.
// MUTATION: groupSearchPacks ignores the tier         -> "a signed-out viewer is scoped to the sample packs" fails.
// MUTATION: remove the `seen` set                     -> "each ref once" fails.
// MUTATION: stop throwing on a non-ok answer          -> "a refused answer rejects" fails.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { groupSearchPacks, groupSearchRefs, groupSearchUrl, refsToPlan, searchGroupLibrary } from '../../src/utils/iconGroupSearch.js'
import { ICON_PACK_TIERS, canSeePack } from '../../src/data/iconPackTiers.js'
import { clearSearchCache } from '../../src/utils/iconSearch.js'

const answer = (icons, ok = true) => async () => ({ ok, json: async () => ({ icons }) })

test('a signed-out viewer is scoped to the sample packs', () => {
  const packs = groupSearchPacks('anon')
  assert.ok(packs.includes('lucide') && packs.includes('tabler'))
  assert.ok(!packs.includes('mdi'), 'a free-account pack is not offered signed out')
  assert.ok(!packs.includes('simple-icons'), 'a Pro pack is not offered signed out')
  assert.ok(packs.every((p) => canSeePack(p, 'anon')))
})

test('a Pro viewer is offered every pack but the animated sets', () => {
  const packs = groupSearchPacks('paid')
  assert.ok(packs.includes('simple-icons') && packs.includes('mdi'))
  for (const [p, row] of Object.entries(ICON_PACK_TIERS)) assert.equal(packs.includes(p), !row.animated, p)
})

test('the URL asks the library search, and a short query asks nothing', () => {
  assert.equal(groupSearchUrl('a', 'anon'), '')
  assert.equal(groupSearchUrl('  ', 'anon'), '')
  const u = new URL(groupSearchUrl(' star ', 'anon'))
  assert.equal(u.origin, 'https://api.iconify.design')
  assert.equal(u.pathname, '/search')
  assert.equal(u.searchParams.get('query'), 'star')
  assert.equal(u.searchParams.get('limit'), '48')
  assert.deepEqual(u.searchParams.get('prefixes').split(','), groupSearchPacks('anon'))
})

test('each ref once, in the answer order', () => {
  assert.deepEqual(groupSearchRefs({ icons: ['lucide:star', 'tabler:star', 'lucide:star'] }, 'anon'), ['lucide:star', 'tabler:star'])
})

test('a pack the viewer may not browse is dropped even if the service returned it', () => {
  assert.deepEqual(groupSearchRefs({ icons: ['lucide:star', 'simple-icons:github', 'mdi:star'] }, 'anon'), ['lucide:star'])
  assert.deepEqual(groupSearchRefs({ icons: ['lucide:star', 'mdi:star'] }, 'free'), ['lucide:star', 'mdi:star'])
})

test('a free viewer never gets a Pro-only icon', () => {
  assert.deepEqual(groupSearchRefs({ icons: ['carbon:logo-github', 'carbon:add'] }, 'free'), ['carbon:add'])
  assert.deepEqual(groupSearchRefs({ icons: ['carbon:logo-github', 'carbon:add'] }, 'paid'), ['carbon:logo-github', 'carbon:add'])
})

test('animated sets are left out, even for Pro', () => {
  assert.deepEqual(groupSearchRefs({ icons: ['line-md:home', 'lucide:home'] }, 'paid'), ['lucide:home'])
})

test('malformed answers give nothing', () => {
  assert.deepEqual(groupSearchRefs(null, 'anon'), [])
  assert.deepEqual(groupSearchRefs({ icons: 'x' }, 'anon'), [])
  assert.deepEqual(groupSearchRefs({ icons: [1, 'nocolon', ':x', 'lucide:'] }, 'anon'), [])
})

test('the search resolves the refs', async () => {
  clearSearchCache()
  const out = await searchGroupLibrary('star', 'anon', { fetchImpl: answer(['lucide:star', 'tabler:star']) })
  assert.deepEqual(out, { refs: ['lucide:star', 'tabler:star'], synonym: '' })
})

// The answer for each query word, by the `query` in the URL.
const byQuery = (table) => async (url) => {
  const q = new URL(url).searchParams.get('query')
  return { ok: true, json: async () => ({ icons: table[q] || [] }) }
}

test('a synonym always adds its icons, and a confident typo is searched as the corrected word', async () => {
  clearSearchCache()
  const synonyms = await searchGroupLibrary('bin', 'anon', { fetchImpl: byQuery({ bin: ['tabler:binary'], trash: ['lucide:trash'] }) })
  assert.deepEqual(synonyms, { refs: ['lucide:trash', 'tabler:binary'], synonym: '' })
  const typo = await searchGroupLibrary('calender', 'anon', { fetchImpl: byQuery({ calendar: ['lucide:calendar'] }) })
  assert.deepEqual(typo, { refs: ['lucide:calendar'], synonym: '' })
})

test('a short query never reaches the network', async () => {
  const out = await searchGroupLibrary('s', 'anon', { fetchImpl: () => { throw new Error('asked') } })
  assert.deepEqual(out, { refs: [], synonym: '' })
})

test('a refused answer rejects, so the page can show its refused state', async () => {
  clearSearchCache()
  await assert.rejects(searchGroupLibrary('star', 'anon', { fetchImpl: answer([], false) }))
})

test('refsToPlan groups names by pack in the shape loadGroupGlyphs takes', () => {
  const plan = refsToPlan(['lucide:star', 'tabler:star', 'lucide:bell', 'bad'])
  assert.deepEqual([...plan], [['lucide', ['star', 'bell']], ['tabler', ['star']]])
})
