import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { ICON_CONCEPTS, expandQuery } from '../../src/data/iconConcepts.js'
import { collapseWeights, collapseGlyphs, matchesSearchWeight, iconBaseName } from '../../src/utils/iconWeightCollapse.js'
import { rankIcons, readIconSearchCopyCounts } from '../../src/utils/iconSearchRank.js'
import { orderIconsByPack } from '../../src/utils/iconPackOrder.js'
import { COLORED_PACKS } from '../../src/utils/iconEditable.js'
import { matchesRegular } from '../../src/data/iconRegularRules.js'
import { searchIcons, clearSearchCache, tokenise, planSearch, lexiconSoon, loadedLexicon, loadLexicon, localMatches, holdsSynonym, isRealMatch } from '../../src/utils/iconSearch.js'

test('concept expansion starts with the query, then the commonest stems', () => {
  assert.deepEqual(expandQuery('cold').terms, ['cold', 'snowflake', 'snow'])
  assert.equal(expandQuery('Chiller').concept.key, 'cold')
  assert.equal(expandQuery('a COLD day').concept.key, 'cold')
  assert.equal(expandQuery('hvac-cold').concept.key, 'cold')
  assert.deepEqual(expandQuery('zzzqwerty'), { concept: null, terms: ['zzzqwerty'] })
  assert.equal(expandQuery('scolded').concept, null)
  assert.equal(expandQuery('shopping cart').concept.key, 'cart', 'prefer the most specific alias')
  assert.equal(new Set(expandQuery('snowflake').terms).size, expandQuery('snowflake').terms.length)
})

const seeds = {
  cold: 'snowflake', hot: 'fire', money: 'currency-dollar', home: 'home', user: 'user',
  settings: 'settings', search: 'search', mail: 'mail', phone: 'phone', chat: 'message',
  calendar: 'calendar', time: 'clock', location: 'map-pin', arrow: 'arrow-right', play: 'play',
  file: 'file', lock: 'lock', heart: 'heart', cart: 'shopping-cart', chart: 'chart-bar',
}
for (const [query, stem] of Object.entries(seeds)) {
  test(`${query} has ${stem} as its first concept stem`, () => {
    assert.equal(expandQuery(query).concept.stems[0], stem)
  })
}

test('the everyday concept map has unique keys and valid icon stems', () => {
  assert.ok(ICON_CONCEPTS.length >= 75 && ICON_CONCEPTS.length <= 90)
  assert.equal(new Set(ICON_CONCEPTS.map(c => c.key)).size, ICON_CONCEPTS.length)
  for (const c of ICON_CONCEPTS) {
    assert.ok(c.aliases.includes(c.key), c.key)
    assert.ok(c.stems.length >= 4, c.key)
    for (const stem of c.stems) assert.match(stem, /^[a-z0-9]+(?:-[a-z0-9]+)*$/)
  }
})

const variants = [
  'mingcute:cloud-snow-line', 'mingcute:cloud-snow-fill',
  'ph:snowflake', 'ph:snowflake-bold', 'ph:snowflake-fill',
  'solar:snowflake-linear', 'solar:snowflake-bold',
]
test('regular and fill retain one glyph in each pack, in first appearance order', () => {
  assert.deepEqual(collapseWeights(variants, 'regular'), ['mingcute:cloud-snow-line', 'ph:snowflake', 'solar:snowflake-linear'])
  assert.deepEqual(collapseWeights(variants, 'fill'), ['mingcute:cloud-snow-fill', 'ph:snowflake-fill'])
  assert.deepEqual(collapseWeights([...variants].reverse(), 'regular'), ['solar:snowflake-linear', 'ph:snowflake', 'mingcute:cloud-snow-line'])
  assert.equal(variants.length, 7)
})

test('weight collapse handles every suffix, selected weights and regular fallbacks', () => {
  const suffixes = ['thin', 'light', 'regular', 'medium', 'bold', 'bold-duotone', 'duotone', 'fill', 'filled', 'solid', 'line', 'linear', 'outline', 'outlined', 'broken', 'twotone', 'sharp', 'round', 'rounded']
  for (const suffix of suffixes) assert.equal(iconBaseName(`snowflake-${suffix}`), 'snowflake')
  assert.equal(iconBaseName('outline'), 'outline')
  assert.deepEqual(collapseWeights(['ph:a-bold', 'ph:a', 'ph:a-duotone'], 'bold'), ['ph:a-bold'])
  assert.deepEqual(collapseWeights(['ph:a-bold', 'ph:a', 'ph:a-duotone'], 'duo'), ['ph:a-duotone'])
  assert.deepEqual(collapseWeights(['x:a-bold', 'x:a-line', 'y:b-thin', 'y:b-light'], 'fill'), ['x:a-line', 'y:b-thin'])
  assert.deepEqual(collapseWeights(['x:a-bold-duotone', 'x:a-bold'], 'bold'), ['x:a-bold'])
  assert.deepEqual(collapseWeights([], 'regular'), [])
})

test('regular rules stay as the curated heads expect; collapsing, not new rules, gives one tile per glyph', () => {
  assert.equal(matchesRegular('ph', 'snowflake-bold'), false)
  assert.equal(matchesRegular('unknown', 'snowflake'), true)
})

test('cold leads with every snowflake, single colour first, then the close names', () => {
  const ids = ['lucide:fan', 'twemoji:snowflake', 'tabler:snow', 'lucide:thermometer-cold', 'ph:snowflake', 'lucide:snowflake-off', 'tabler:snowflake']
  assert.ok(COLORED_PACKS.has('twemoji'))
  const ranked = rankIcons(ids, { ...expandQuery('cold'), query: 'cold', copyCounts: { 'lucide:fan': 999 } })
  assert.deepEqual(ranked, ['tabler:snowflake', 'ph:snowflake', 'twemoji:snowflake', 'lucide:thermometer-cold', 'lucide:fan', 'tabler:snow', 'lucide:snowflake-off'])
  assert.equal(ids[0], 'lucide:fan', 'input is unchanged')
})

test('popularity breaks relevance ties, and plain names from the common sets come first', () => {
  const concept = expandQuery('cold').concept
  assert.deepEqual(rankIcons(['tabler:snowflake', 'ph:snowflake'], { concept, copyCounts: { 'ph:snowflake': 2 } }), ['ph:snowflake', 'tabler:snowflake'])
  assert.deepEqual(rankIcons(['ph:snowflake', 'ph:snowflake-bold', 'tabler:snowflake', 'solar:snowflake-linear', 'tabler:snowflake-filled'], { concept }),
    ['tabler:snowflake', 'solar:snowflake-linear', 'ph:snowflake', 'tabler:snowflake-filled', 'ph:snowflake-bold'])
})

test('without a concept, the exact name leads and a struck-through one goes last', () => {
  assert.deepEqual(rankIcons(['lucide:megastar', 'ph:star-off', 'ph:star-bold', 'lucide:other'], { query: 'STAR' }),
    ['ph:star-bold', 'lucide:megastar', 'lucide:other', 'ph:star-off'])
})

test('a short synonym counts only as a word of the name, so a search ends after its real matches', async () => {
  const { known } = await loadLexicon()
  const held = (word, typed, names) => names.filter((name) => holdsSynonym(`x:${name}`, word.split(' '), [typed], known))
  assert.deepEqual(held('bot', 'robots', ['bot', 'bot-off', 'chatbot', 'bot2', 'bottle', 'panel-bottom']), ['bot', 'bot-off', 'chatbot', 'bot2'])
  assert.deepEqual(held('sign in', 'login', ['sign-in-alt', 'signin', 'traffic-sign-thin']), ['sign-in-alt', 'signin'])
  assert.deepEqual(held('mic', 'microphone', ['microphone', 'micro-sd']), ['microphone'], 'a name holding the typed word stays')
  assert.deepEqual(['doghouse', 'dogecoin', 'dog'].filter((name) => holdsSynonym(`x:${name}`, ['dog'], ['puppy'], known)), ['doghouse', 'dog'])
  assert.deepEqual(['bottle', 'bottom'].filter((name) => holdsSynonym(`x:${name}`, ['bot'], ['robots'], known)), [])
  assert.deepEqual(held('host', 'server', ['host', 'hosting', 'ghost']), ['host', 'hosting'], 'four letters may start a word, not sit inside one')
  assert.deepEqual(held('bot', 'bot', ['bottle']), ['bottle'], 'the words typed match as the service matches them')
  clearSearchCache()
  const answers = { robots: [], robot: ['tabler:robot'], bot: ['lucide:bot', 'lucide:bottle-wine', 'lucide:panel-bottom'] }
  const { ids } = await searchIcons({ query: 'robots', fetchIds: async (q) => answers[q] ?? [], lexicon: await loadLexicon() })
  assert.deepEqual([...ids].sort(), ['lucide:bot', 'tabler:robot'])
})

test('a short word typed is counted in locked sets only where it is a word of the name', async () => {
  const lexicon = await loadLexicon()
  const real = (query, names) => names.filter((name) => isRealMatch(`x:${name}`, query, lexicon))
  assert.deepEqual(real('pet', ['pets', 'pet-bowl', 'petrol-pump', 'trumpet', 'carpet', 'text-snippet']), ['pets', 'pet-bowl'])
  assert.deepEqual(real('cale', ['calendar']), ['calendar'], 'a word still being typed is left alone')
  assert.deepEqual(real('apple', ['pineapple']), ['pineapple'])
  assert.deepEqual(real('pet', ['trumpet']).length, 0)
  assert.equal(isRealMatch('x:trumpet', 'pet', null), true, 'without the word lists nothing is judged')
  assert.deepEqual(lexicon.synonymsOf('hosting').slice(0, 2), ['host', 'server'])
  assert.deepEqual(lexicon.synonymsOf('server').slice(0, 2), ['database', 'host'])
})

test('unrelated words that only begin like a short one are left out', async () => {
  const lexicon = await loadLexicon()
  const run = async (query, names) => {
    clearSearchCache()
    return (await searchIcons({ query, scopeKey: `strangers-${query}`, lexicon, fetchIds: async (q) => (q === query ? names.map((name) => `x:${name}`) : []) })).ids.map((id) => id.slice(2)).sort()
  }
  assert.deepEqual(await run('cat', ['cat', 'category', 'category-plus', 'catalog', 'octocat', 'cat-category']), ['cat', 'cat-category', 'octocat'])
  assert.deepEqual(await run('dog', ['dog', 'doghouse', 'currency-dogecoin']), ['dog', 'doghouse'])
  assert.deepEqual(await run('tea', ['tea-bag', 'teapot', 'brand-teams']), ['tea-bag', 'teapot'])
  assert.deepEqual(await run('bat', ['bath', 'bathtub']), ['bath', 'bathtub'], 'never empties an answer')
  assert.deepEqual(await run('category', ['category', 'catalog']), ['catalog', 'category'])
  assert.deepEqual(await run('doc', ['doc', 'document']), ['doc', 'document'])
  assert.equal(isRealMatch('x:tag-category', 'cat', lexicon), false)
})

test('a word with a picture of its own leads its wider group', () => {
  const snow = ['lucide:cloud-snow', 'lucide:mountain-snow', 'tabler:temperature-snow', 'iconoir:snow', 'lucide:thermometer-snowflake', 'iconoir:snow-flake', 'tabler:brand-snowflake', 'lucide:snowflake']
  assert.deepEqual(rankIcons(snow, { query: 'snowflake' }).slice(0, 3), ['lucide:snowflake', 'iconoir:snow-flake', 'lucide:thermometer-snowflake'])
  assert.equal(rankIcons(snow, { query: 'snowflake' }).at(-1), 'tabler:brand-snowflake', 'the company comes after the weather')
  for (const [word, rival] of [['laptop', 'monitor'], ['server', 'database'], ['clipboard', 'copy'], ['stopwatch', 'timer'], ['plant', 'flower'], ['photo', 'camera'], ['alert', 'bell']]) {
    assert.equal(rankIcons([`lucide:${rival}`, `lucide:${word}`], { query: word })[0], `lucide:${word}`, word)
  }
})

test('a broken heart is not a heart, but the broken-line style of one is', () => {
  const ids = ['tabler:heart-broken', 'solar:heart-broken', 'lucide:heart', 'lucide:heart-plus']
  assert.deepEqual(rankIcons(ids, { query: 'heart' }), ['lucide:heart', 'solar:heart-broken', 'lucide:heart-plus', 'tabler:heart-broken'])
  assert.equal(rankIcons(ids, { query: 'broken heart' })[0], 'tabler:heart-broken')
})

test('the replaceable popularity reader tolerates unavailable or invalid storage', () => {
  assert.deepEqual(readIconSearchCopyCounts({ getItem: key => {
    assert.equal(key, 'vs-design-analytics')
    return JSON.stringify({ iconCopies: { 'ph:snowflake': 4 } })
  } }), { 'ph:snowflake': 4 })
  for (const value of ['oops', 'null', '{"iconCopies":null}', '{"iconCopies":[]}']) {
    assert.deepEqual(readIconSearchCopyCounts({ getItem: () => value }), {})
  }
  assert.deepEqual(readIconSearchCopyCounts({ getItem: () => { throw new Error('denied') } }), {})
  assert.deepEqual(readIconSearchCopyCounts(), {})
})

// Execute the page's actual callback with its React state setters replaced by a small harness.
// This tests the wiring and scope gates without importing JSX or requiring a browser.
const page = readFileSync(new URL('../../src/pages/IconLibrary.jsx', import.meta.url), 'utf8')
const pageMatchesWeight = new Function('matchesRegular', `${page.slice(page.indexOf('const WEIGHT_RULES ='), page.indexOf('function buildSvgUrl'))}; return matchesWeight`)(matchesRegular)
// The page's own rule for which weight a scope draws (a group draws Regular, except Editable), read from the page so the harness cannot drift from it.
const pageDrawnWeight = new Function(`${page.slice(page.indexOf('const drawnWeight ='), page.indexOf('const weightPacks ='))}; return drawnWeight`)()
// The word lists are a separate chunk; loaded up front so a search asks at once.
await loadLexicon()
function searchHarness({ answer, group = false, weight = 'regular' } = {}) {
  clearSearchCache()
  const calls = []
  let finish
  let pending = new Promise(resolve => { finish = resolve })
  const noop = () => {}
  const refs = { reqId: { current: 0 }, retryRef: {}, cdnOk: { current: true }, glyphFails: {}, weightRef: { current: weight } }
  const deps = {
    ...refs, expandQuery, collapseGlyphs, matchesSearchWeight, rankIcons, readIconSearchCopyCounts, tokenise, planSearch, lexiconSoon, loadedLexicon, localMatches, holdsSynonym, orderIconsByPack,
    searchIcons: options => searchIcons({ ...options, lexicon: { synonymsOf: () => [], known: () => true } }),
    useCallback: fn => fn, tier: 'anon', allowedPacks: ['lucide', 'ph', 'solar', 'mingcute'], ALL_PACKS: [], API_LIMIT: 999, PAGE_SIZE: 50,
    ICON_GROUPS: { editable: { packs: ['lucide', 'ph'], label: 'Editable' } },
    canSee: p => p !== 'blocked', canSeeIcon: (_p, n) => n !== 'hidden', isAnimatedPack: p => p === 'animated',
    matchesWeight: pageMatchesWeight, drawnWeight: pageDrawnWeight,
    capList: a => a, COLORED_PACKS,
    fetchWithFallback: url => {
      const params = new URL(url, 'https://example.test').searchParams
      calls.push(params)
      return answer ? answer(params) : Promise.resolve({ json: async () => ({ icons: ['lucide:fan', 'ph:snowflake', 'ph:snowflake-bold', 'blocked:snowflake', 'lucide:hidden', 'animated:snowflake', 'ph:snowflake'] }) })
    },
    setIcons: icons => { if (icons.length) finish(icons) },
    renderLocal: () => finish([]),
  }
  for (const name of ['setSearchTease', 'setTeasePending', 'setSearchRead', 'setSource', 'refuseScope', 'packLabel', 'tierOf', 'needFor', 'setGated', 'searchLogos', 'browsePack', 'browseGroup', 'browseAll', 'setVisible', 'setLoading', 'setLoadError', 'setSoftNotice', 'setAnimatedNotice', 'probeLockedMatches', 'failAnimatedScope']) deps[name] = noop
  const start = page.indexOf('useCallback(function doSearch(')
  const end = page.indexOf('  // Consume the homepage draft', start)
  const callback = new Function(...Object.keys(deps), `return ${page.slice(start, end).trim()}`)(...Object.values(deps))
  return {
    calls, refs,
    run(q) { callback(q, group ? { group: 'editable' } : {}); return pending },
    again(q) { pending = new Promise(resolve => { finish = resolve }); callback(q); return pending },
  }
}

test('doSearch expands concurrently, deduplicates, gates, collapses, ranks and caches', async () => {
  const waiting = []
  const harness = searchHarness({ answer: () => new Promise(resolve => waiting.push(resolve)) })
  const result = harness.run('cold')
  await new Promise(resolve => setImmediate(resolve))
  assert.equal(waiting.length, 3,'all terms are sent before any response arrives')
  assert.deepEqual(harness.calls.map(p => p.get('query')), expandQuery('cold').terms)
  for (const params of harness.calls) {
    assert.equal(params.get('limit'), '999')
    assert.equal(params.get('prefixes'), 'lucide,ph,solar,mingcute')
  }
  for (const resolve of waiting) resolve({ json: async () => ({ icons: ['lucide:fan', 'ph:snowflake', 'ph:snowflake-bold', 'blocked:snowflake', 'lucide:hidden', 'animated:snowflake', 'ph:snowflake'] }) })
  assert.deepEqual((await result).map(i => i.id), ['ph:snowflake', 'lucide:fan'])
  await harness.again('cold')
  assert.equal(harness.calls.length, 3,'the expanded answer is cached')
})

test('doSearch retains group pack ordering and the single-term path', async () => {
  const grouped = searchHarness({ group: true })
  assert.deepEqual((await grouped.run('cold')).map(i => i.id), ['lucide:fan', 'ph:snowflake'])
  const single = searchHarness()
  await single.run('zzzqwerty')
  assert.deepEqual(single.calls.map(p => p.get('query')), ['zzzqwerty'])
})

test('doSearch uses fill forms and excludes the Solar regular representative', async () => {
  const harness = searchHarness({ weight: 'fill', answer: async () => ({ json: async () => ({ icons: variants }) }) })
  assert.deepEqual((await harness.run('chiller')).map(i => i.id), ['ph:snowflake-fill', 'mingcute:cloud-snow-fill'])
})

test('a lone suffixed name is its own glyph and is never collapsed (sun-medium, battery-medium, pencil-line, signal-medium)', () => {
  assert.deepEqual(collapseWeights(['lucide:sun-medium', 'lucide:battery-medium', 'lucide:pencil-line', 'lucide:signal-medium'], 'regular'),
    ['lucide:sun-medium', 'lucide:battery-medium', 'lucide:pencil-line', 'lucide:signal-medium'])
  assert.deepEqual(collapseWeights(['lucide:sun-medium', 'ph:sun'], 'regular'), ['lucide:sun-medium', 'ph:sun'], 'a sibling in another pack is not a sibling')
  assert.equal(collapseWeights(['ph:a', 'ph:a-bold'], 'regular').length, 1, 'real siblings still collapse')
})

test('a query with no concept is ranked too: the word, then what starts with it, then the rest', async () => {
  const icons = ['lucide:megastar', 'twemoji:star', 'ph:star-half', 'lucide:sparkle', 'ph:star']
  const harness = searchHarness({ answer: async () => ({ json: async () => ({ icons }) }) })
  const tiles = await harness.run('star')
  assert.deepEqual(tiles.map(i => i.id), ['ph:star', 'ph:star-half', 'lucide:sparkle', 'lucide:megastar'])
  assert.deepEqual(tiles[0].alts, ['twemoji:star'])
})

test('a rejected stem request still returns the literal results and leaves cdnOk alone', async () => {
  const harness = searchHarness({ answer: params => (params.get('query') === 'cold'
    ? Promise.resolve({ json: async () => ({ icons: ['ph:snowflake'] }) })
    : Promise.reject(new Error('429'))) })
  assert.deepEqual((await harness.run('cold')).map(i => i.id), ['ph:snowflake'])
  assert.equal(harness.refs.cdnOk.current, true)
})

test('a failed literal request still fails the search', async () => {
  const harness = searchHarness({ answer: params => (params.get('query') === 'cold'
    ? Promise.reject(new Error('429'))
    : Promise.resolve({ json: async () => ({ icons: ['ph:snowflake'] }) })) })
  assert.deepEqual(await harness.run('cold'), [])
  assert.equal(harness.refs.cdnOk.current, false)
})

test('a concept query fetches at most the literal plus two stems, while ranking keeps every stem', () => {
  const { terms, concept } = expandQuery('cold')
  assert.ok(terms.length <= 3)
  assert.ok(concept.stems.length > 2)
})

test('concept relevance matches whole hyphen parts: price and device do not rank for cold', () => {
  const concept = expandQuery('cold').concept
  assert.deepEqual(rankIcons(['lucide:price-tag', 'lucide:device-mobile', 'lucide:ice-cream', 'lucide:snow'], { concept }),
    ['lucide:snow', 'lucide:ice-cream', 'lucide:price-tag', 'lucide:device-mobile'])
})

test('hot dog and apple do not pick up the hot and fruit concepts', () => {
  assert.equal(expandQuery('hot dog').concept, null)
  assert.equal(expandQuery('apple').concept, null)
  assert.equal(expandQuery('hot').concept.key, 'hot')
})

test('57 packs of snowflake render one preferred tile carrying 56 alternatives', async () => {
  const ids = ['twemoji:snowflake', ...Array.from({ length: 51 }, (_, i) => `pack${i}:snowflake`),
    'iconoir:snowflake', 'heroicons:snowflake', 'ph:snowflake', 'tabler:snowflake', 'lucide:snowflake']
  const harness = searchHarness({ answer: async () => ({ json: async () => ({ icons: ids }) }) })
  const tiles = await harness.run('cold')
  assert.equal(tiles.length, 1)
  assert.equal(tiles[0].id, 'lucide:snowflake')
  assert.equal(tiles[0].alts.length, 56)
  assert.deepEqual(new Set([tiles[0].id, ...tiles[0].alts]), new Set(ids))
})

test('prefix families choose regular or fill while size variants prefer 24 then 20', () => {
  const family = ['uix-sharp:x', 'uix-solid:x', 'uix:x']
  assert.deepEqual(collapseWeights(family), ['uix:x'])
  assert.deepEqual(collapseWeights(family, 'fill'), ['uix-solid:x'])
  assert.deepEqual(collapseWeights(['icon-park-solid:x', 'icon-park-outline:x']), ['icon-park-outline:x'])
  assert.deepEqual(collapseWeights(['energy-icons:chiller-48', 'energy-icons:chiller-20']), ['energy-icons:chiller-20'])
  assert.deepEqual(collapseWeights(['energy-icons:chiller-12', 'energy-icons:chiller-20', 'energy-icons:chiller-24']), ['energy-icons:chiller-24'])
  assert.deepEqual(collapseWeights(['fluent:x-20-regular', 'fluent:x-24-regular']), ['fluent:x-24-regular'])
})

const qaCold = [
  ...Array.from({ length: 57 }, (_, i) => `pack${i}:snowflake`),
  ...Array.from({ length: 18 }, (_, i) => `lucide:snowflake-variant-${i}`),
  'tabler:snow', ...Array.from({ length: 18 }, (_, i) => `uix:snow-variant-${i}`),
  'lucide:thermometer-cold', 'lucide:ice', 'lucide:fan',
]
test('cold opens with a full row of snowflakes, and no numbered copy holds back the other cold things for long', async () => {
  const harness = searchHarness({ answer: async () => ({ json: async () => ({ icons: qaCold }) }) })
  const tiles = await harness.run('cold')
  assert.equal(tiles[0].name, 'snowflake')
  assert.ok(tiles.slice(0, 13).every(t => t.name.startsWith('snowflake')))
  const plainFlakes = tiles.filter(t => t.name === 'snowflake').length
  for (const name of ['thermometer-cold', 'snow', 'ice']) {
    const at = tiles.findIndex(t => t.name === name)
    assert.ok(at >= 13 && at < plainFlakes + 13 + 18, name)
  }
})

test('literal chiller glyphs precede concept stems, including a coloured literal', async () => {
  const literal = ['energy-icons:chiller-20', 'energy-icons:chiller-48', 'uix:open-chiller', 'uix:chiller-plant', 'twemoji:chiller-colour']
  const harness = searchHarness({ answer: async () => ({ json: async () => ({ icons: [...qaCold, ...literal] }) }) })
  const tiles = await harness.run('chiller')
  assert.equal(tiles.filter(t => t.name.includes('chiller')).length, 4)
  assert.ok(tiles.slice(0, 4).every(t => t.name.includes('chiller')))
})

test('up arrow fetches both hyphenated orders and leads with names containing all words', async () => {
  const expanded = expandQuery('up arrow')
  assert.ok(expanded.terms.includes('up-arrow'))
  assert.ok(expanded.terms.includes('arrow-up'))
  assert.equal(expanded.concept.stems[0], 'arrow-up')
  assert.equal(expandQuery('arrow').concept.stems[0], 'arrow-right', 'query-specific stems do not mutate the concept map')
  const harness = searchHarness({ answer: async params => ({ json: async () => ({ icons:
    params.get('query') === 'arrow-up' ? ['lucide:arrow-up'] : ['lucide:arrow-right', 'lucide:arrow-left'] }) }) })
  assert.equal((await harness.run('up arrow'))[0].id, 'lucide:arrow-up')
  assert.ok(harness.calls.some(p => p.get('query') === 'up-arrow'))
  assert.ok(harness.calls.some(p => p.get('query') === 'arrow-up'))
})

test('Fill excludes the regular solar snowflake and prefers an actual fill form', async () => {
  const harness = searchHarness({ weight: 'fill', answer: async () => ({ json: async () => ({ icons:
    ['solar:snowflake-bold', 'ph:snowflake-fill', 'solar:snowflake-fill'] }) }) })
  const tiles = await harness.run('cold')
  assert.deepEqual(tiles.map(t => t.id), ['ph:snowflake-fill'])
  assert.deepEqual(tiles[0].alts, ['solar:snowflake-fill'])
  assert.deepEqual(collapseWeights(['solar:snowflake-bold'], 'fill'), [])
  assert.deepEqual(collapseWeights(['solar:snowflake-bold', 'solar:snowflake-fill'], 'fill'), ['solar:snowflake-fill'])
})

test('collapse retains semantic suffixes, regular solid-only packs and family alternatives', async () => {
  assert.deepEqual(collapseGlyphs(['mdi:signal-medium', 'ph:signal']).map(t => t.id), ['mdi:signal-medium', 'ph:signal'])
  assert.deepEqual(collapseGlyphs(['lucide:signal', 'lucide:signal-medium']).map(t => t.id), ['lucide:signal', 'lucide:signal-medium'])
  assert.equal(matchesSearchWeight('fa6-solid', 'snowflake', 'regular', pageMatchesWeight), true)
  const ids = ['uix-sharp:x', 'uix-solid:x', 'uix:x']
  for (const [weight, representative] of [['regular', 'uix:x'], ['fill', 'uix-solid:x']]) {
    const harness = searchHarness({ weight, answer: async () => ({ json: async () => ({ icons: ids }) }) })
    const tiles = await harness.run('cold')
    assert.deepEqual(tiles.map(t => t.id), [representative])
    assert.deepEqual(new Set(tiles[0].alts), new Set(ids.filter(id => id !== representative)))
  }
})

test('single-weight snowflake styles across packs collapse to the editable preferred tile', () => {
  const styles = [
    'iconaut:snowflake-duo', 'coolicons:snowflake-bulk', 'withicons:snowflake-gloss',
    'keyline-icons:snowflake-two-tone', 'iconmind:snowflake-duotone-regular', 'clarity:snowflake-line',
  ]
  assert.deepEqual(collapseGlyphs([...styles, 'lucide:snowflake']), [
    { id: 'lucide:snowflake', alts: styles },
  ])
})

test('every cross-pack style suffix groups with a matching base, including alternatives', () => {
  const suffixes = ['duo', 'duotone', 'duotone-regular', 'bulk', 'gloss', 'two-tone', 'twotone',
    'line', 'outline', 'linear', 'regular', 'light', 'thin', 'solid', 'fill', 'filled', 'bold', 'broken', 'sharp', 'rounded']
  for (const suffix of suffixes) {
    const styled = `unknown:snowflake-${suffix}`
    assert.deepEqual(collapseGlyphs([styled, 'lucide:snowflake']), [{ id: 'lucide:snowflake', alts: [styled] }], suffix)
    assert.deepEqual(collapseGlyphs(['lucide:snowflake'], 'regular', [styled, 'lucide:snowflake']),
      [{ id: 'lucide:snowflake', alts: [styled] }], `${suffix} alternative`)
  }
})

test('a lone lucide pencil-line stays visible with its original name', () => {
  assert.deepEqual(collapseGlyphs(['lucide:pencil-line']), [{ id: 'lucide:pencil-line', alts: [] }])
})

test('a same-pack bare name keeps its style-suffixed sibling as a separate glyph', () => {
  const tiles = collapseGlyphs(['lucide:pencil', 'lucide:pencil-line'])
  assert.deepEqual(tiles.map(t => t.id).sort(), ['lucide:pencil', 'lucide:pencil-line'])
  // Another pack's suffixed name still joins the bare glyph.
  assert.deepEqual(collapseGlyphs(['lucide:pencil', 'clarity:pencil-line']), [{ id: 'lucide:pencil', alts: ['clarity:pencil-line'] }])
})
