// The merged icon search (src/utils/iconSourceMix.js): icons, brands, flags, emoji and animated
// sets in one list, each item with a type and a style, every source gated by the viewer's tier first.
//
// MUTATIONS (each should fail the named test):
//   * emojiIconIds returns []                                          -> "fire reaches noto and twemoji"
//   * flagHits returns []                                              -> "australia yields a flag"
//   * the gate filter in searchAllSources is removed                   -> "signed out and Free never see ..."
//   * `see(...)` is dropped from the brand, flag or emoji sources      -> "signed out and Free never ask ..."
//   * the animated source drops `viaServer`                            -> "an animated alias lists the pack"
//   * a source is asked twice (extraRequests counted once, asked twice) -> "a query costs at most six requests"
import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'
import { FLAG_NAMES } from '../../src/data/flagNames.js'
import { parseEmojiIndex } from '../../src/data/emojiIndex.js'
import { searchEmoji } from '../../src/data/emojiSearch.js'
import { MAX_SEARCH_REQUESTS, buildLexicon, clearSearchCache } from '../../src/utils/iconSearch.js'
import {
  brandHits, emojiIconIds, emojiNames, flagHits, searchAllSources, typeOf,
} from '../../src/utils/iconSourceMix.js'
import { STYLE_IDS } from '../../src/utils/iconStyleMap.js'

const root = new URL('../../', import.meta.url)
const collection = (pack) => {
  const d = JSON.parse(fs.readFileSync(new URL(`public/iconify/collections/${pack}.json`, root), 'utf8'))
  return [...(d.uncategorized || []), ...Object.values(d.categories || {}).flat()]
}
// The animated sets have no committed snapshot (their lists come from the server's Pro check).
const SPINNERS = ['180-ring', '270-ring', 'bars-rotate-fade', 'blocks-scale', 'dots-fade', 'ring-resize', 'pulse', 'tadpole', 'wifi', 'clock', 'gooey-balls-1']
const NAMES = new Map([['noto', collection('noto')], ['twemoji', collection('twemoji')], ['svg-spinners', SPINNERS]])
const SETS = new Map([...NAMES].map(([p, n]) => [p, new Set(n)]))
const EMOJI_INDEX = parseEmojiIndex(fs.readFileSync(new URL('src/data/emojiIndex.txt', root), 'utf8'))
const lexicon = buildLexicon({})

const OPEN = { fire: ['mdi:fire', 'ph:fire', 'lucide:flame', 'tabler:fire-hydrant'], stripe: ['simple-icons:stripe', 'mingcute:stripe-fill'], australia: [] }

function run(query, tier, extra = {}) {
  clearSearchCache()
  const asked = []
  const scoped = []
  const out = searchAllSources({
    query, tier, lexicon, scopeKey: `t|${tier}|${query}`, packOrder: ['lucide', 'tabler', 'ph', 'mdi', 'simple-icons', 'circle-flags', 'twemoji', 'noto'],
    fetchIds: async (words) => { asked.push(words); return OPEN[words] || [] },
    fetchScoped: async (prefixes, words) => { scoped.push({ prefixes, words }); return [] },
    emojiNamesFor: async (phrase) => emojiNames(EMOJI_INDEX, phrase, searchEmoji),
    namesOf: async (pack) => NAMES.get(pack) || [],
    ...extra,
  })
  return out.then((r) => ({ ...r, asked, scoped }))
}

test('every flag code in the table is a real circle-flags icon', () => {
  const have = new Set(collection('circle-flags'))
  const missing = FLAG_NAMES.filter((f) => !have.has(f.code)).map((f) => f.code)
  assert.deepEqual(missing, [])
})

test('flagHits finds a country by name, alias or start, and a code only with "flag"', () => {
  assert.deepEqual(flagHits(['australia'])[0], { code: 'au', exact: true })
  assert.equal(flagHits(['new', 'zealand'])[0].code, 'nz')
  assert.equal(flagHits(['uk'])[0].code, 'gb')
  assert.equal(flagHits(['austral'])[0].exact, false)
  assert.deepEqual(flagHits(['au']), [])
  assert.equal(flagHits(['au', 'flag'])[0].code, 'au')
  assert.deepEqual(flagHits(['flag']), [])
})

test('fire reaches noto and twemoji by the emoji name', () => {
  const ids = emojiIconIds(emojiNames(EMOJI_INDEX, 'fire', searchEmoji), (p, s) => SETS.get(p)?.has(s))
  assert.ok(ids.includes('noto:fire') && ids.includes('twemoji:fire'), ids.join())
})

test('most emoji names map to a noto name, so the local route needs no search fallback', () => {
  let hit = 0
  let total = 0
  for (const { name } of EMOJI_INDEX.values()) {
    total += 1
    if (emojiIconIds([name], (p, s) => SETS.get(p)?.has(s), ['noto']).length) hit += 1
  }
  assert.ok(hit / total > 0.85, `${hit} of ${total}`)
})

test('typeOf reads the pack group', () => {
  assert.deepEqual(['lucide', 'logos', 'circle-flags', 'noto', 'line-md', 'logodev', 'flat-color-icons'].map(typeOf),
    ['icon', 'brand', 'flag', 'emoji', 'animated', 'brand', 'icon'])
})

test('brandHits matches a brand name exactly or by its start, and only that', () => {
  const brands = [{ name: 'Stripe', domain: 'stripe.com' }, { name: 'Strava', domain: 'strava.com' }, { name: 'Notion', domain: 'notion.so' }]
  assert.equal(brandHits(['stripe'], brands)[0].ref, 'stripe.com')
  assert.deepEqual(brandHits(['str'], brands).map((b) => b.name), ['Stripe', 'Strava'])
  assert.deepEqual(brandHits(['s'], brands), [])
})

test('Pro: fire puts an emoji set in the first 8 emoji items, and every item has a type and a style', async () => {
  const out = await run('fire', 'paid')
  const emoji = out.items.filter((i) => i.type === 'emoji').slice(0, 8).map((i) => i.id)
  assert.ok(emoji.includes('noto:fire') || emoji.includes('twemoji:fire'), emoji.join())
  assert.ok(out.items.length > 0)
  for (const item of out.items) {
    assert.ok(['icon', 'brand', 'flag', 'emoji', 'animated'].includes(item.type), item.id)
    assert.ok(STYLE_IDS.includes(item.style), `${item.id} ${item.style}`)
  }
})

test('Pro: australia yields a flag', async () => {
  const out = await run('australia', 'paid')
  assert.equal(out.items.find((i) => i.type === 'flag')?.id, 'circle-flags:au')
})

test('Pro: a brand name yields the local Logo.dev brand as a brand item', async () => {
  const out = await run('stripe', 'paid', { brands: [{ name: 'Stripe', domain: 'stripe.com' }] })
  const brand = out.items.find((i) => i.pack === 'logodev')
  assert.equal(brand?.type, 'brand')
  assert.equal(brand.logo, true)
  assert.equal(brand.ref, 'stripe.com')
  assert.equal(brand.id, 'logodev:stripe.com')
})

test('Pro: an animated alias lists the pack, and no source but the server list may name an animated set', async () => {
  const out = await run('spinner', 'paid', { fetchIds: async () => ['svg-spinners:180-ring', 'lucide:loader'] })
  const animated = out.items.filter((i) => i.type === 'animated')
  assert.ok(animated.length > 5 && animated.every((i) => i.pack === 'svg-spinners'))
  assert.ok(out.items.some((i) => i.id === 'lucide:loader'))
  const direct = await run('spinner', 'paid', { fetchIds: async () => ['svg-spinners:180-ring'], namesOf: async () => [] })
  assert.equal(direct.items.filter((i) => i.type === 'animated').length, 0)
})

test('a query costs at most six requests, in the ones that may be asked', async () => {
  for (const q of ['fire', 'australia flag', 'stripe', 'calender']) {
    const out = await run(q, 'paid')
    assert.ok(out.requests <= MAX_SEARCH_REQUESTS, `${q} ${out.requests}`)
    assert.equal(out.requests, out.asked.length + out.scoped.length, q)
  }
  assert.equal((await run('fire', 'paid')).scoped.length, 2)
  assert.equal((await run('australia flag', 'paid')).scoped.length, 3)
})

test('signed out and Free never ask for, or see, brands, flags, emoji or animated sets', async () => {
  for (const tier of ['anon', 'free']) {
    for (const q of ['fire', 'australia', 'australia flag', 'stripe', 'spinner']) {
      const out = await run(q, tier, { fetchIds: async () => ['lucide:fire', 'noto:fire', 'logos:stripe', 'circle-flags:au', 'svg-spinners:180-ring', 'carbon:logo-github'] })
      assert.ok(out.items.every((i) => i.type === 'icon'), `${tier} ${q}: ${out.items.map((i) => i.id).join()}`)
      assert.ok(!out.items.some((i) => i.id === 'carbon:logo-github'), `${tier} ${q} carbon logo`)
      const prefixes = out.scoped.flatMap((s) => s.prefixes.split(','))
      for (const p of prefixes) assert.ok(typeOf(p) === 'icon', `${tier} ${q} asked ${p}`)
      assert.ok(out.scoped.length <= 1, `${tier} ${q}`)
    }
  }
})

test('the multi-weight request names only packs the viewer may see', async () => {
  const anon = await run('home', 'anon')
  assert.deepEqual(anon.scoped[0].prefixes.split(',').sort(), ['heroicons', 'iconoir', 'ph', 'tabler'])
  const free = await run('home', 'free')
  assert.ok(free.scoped[0].prefixes.split(',').includes('fluent'))
})
