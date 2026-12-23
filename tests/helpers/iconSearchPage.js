// Runs the Icon Library's own search callback against saved service answers, with no browser and
// no network. `root` is the folder holding the src/ to run.
import { readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { join, resolve } from 'node:path'

const REPO = resolve(import.meta.dirname, '../..')
export const saved = JSON.parse(readFileSync(join(REPO, 'tests/fixtures/icon-search-answers.json'), 'utf8'))

export async function loadSearch(root = REPO) {
  const load = path => import(pathToFileURL(join(root, 'src', path)).href)
  const [concepts, rank, search, collapse, order, editable, regular, lexiconData] = await Promise.all([
    'data/iconConcepts.js', 'utils/iconSearchRank.js', 'utils/iconSearch.js', 'utils/iconWeightCollapse.js',
    'utils/iconPackOrder.js', 'utils/iconEditable.js', 'data/iconRegularRules.js', 'data/iconLexicon.js'].map(load))
  const page = readFileSync(join(root, 'src/pages/IconLibrary.jsx'), 'utf8').replace(/\r\n/g, '\n')
  const between = (from, to) => page.slice(page.indexOf(from), page.indexOf(to, page.indexOf(from)))
  const matchesWeight = new Function('matchesRegular', `${between('const WEIGHT_RULES =', 'function buildSvgUrl')}; return matchesWeight`)(regular.matchesRegular)
  const drawnWeight = new Function(`${between('const drawnWeight =', 'const weightPacks =')}; return drawnWeight`)()
  const allPacks = [...page.match(/const INTERFACE_PACKS = \[(.*)\]/)[1].matchAll(/'([^']+)'/g)].map(m => m[1])
  const body = between('useCallback(function doSearch(', '  // Consume the homepage draft').trim()
  const lexicon = search.buildLexicon({ groups: lexiconData.ICON_SYNONYM_GROUPS, vocabulary: lexiconData.ICON_VOCABULARY })

  /** The tiles a search for `word` puts in the grid, in order, and the requests it made. */
  return async function run(word, scope = {}) {
    search.clearSearchCache()
    const requests = []
    let finish
    const done = new Promise(done => { finish = done })
    const noop = () => {}
    const deps = {
      ...concepts, ...rank, ...search, ...collapse, ...order, ...editable,
      searchIcons: options => search.searchIcons({ ...options, lexicon }),
      reqId: { current: 0 }, retryRef: {}, cdnOk: { current: true }, glyphFails: {}, weightRef: { current: 'regular' },
      useCallback: fn => fn, tier: 'paid', allowedPacks: allPacks, ALL_PACKS: allPacks, API_LIMIT: 999, PAGE_SIZE: 50,
      ICON_GROUPS: {}, canSee: () => true, canSeeIcon: () => true, isAnimatedPack: () => false,
      matchesWeight, drawnWeight, capList: list => list,
      fetchWithFallback: async (url) => {
        const term = new URL(url, 'https://example.test').searchParams.get('query')
        requests.push(term)
        // A word the saved run never asked for answers empty; the caller can see it in `missing`.
        return { json: async () => ({ icons: saved.answers[term] ?? [] }) }
      },
      setIcons: icons => { if (icons.length) finish(icons) },
      renderLocal: () => finish([]),
    }
    for (const name of ['setSearchTease', 'setTeasePending', 'setSearchCorrection', 'setSource', 'refuseScope', 'packLabel', 'tierOf', 'needFor', 'setGated', 'searchLogos', 'browsePack', 'browseGroup', 'browseAll', 'setVisible', 'setLoading', 'setLoadError', 'setSoftNotice', 'setAnimatedNotice', 'probeLockedMatches', 'failAnimatedScope']) deps[name] = noop
    const callback = new Function(...Object.keys(deps), `return ${body}`)(...Object.values(deps))
    callback(word, scope)
    const tiles = await done
    return { tiles, requests, missing: requests.filter(term => !saved.answers[term]) }
  }
}
