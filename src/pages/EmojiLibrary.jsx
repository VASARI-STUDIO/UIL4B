import { useState, useMemo, useCallback, useEffect, useDeferredValue, useRef } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useStored } from '../utils/keptValues'
import usePopover from '../hooks/usePopover'
import useResultsScroll from '../hooks/useResultsScroll'
import { useLiftSearch } from '../hooks/useLiftSearch'
import LibraryToolbar from '../components/library/LibraryToolbar'
import LibraryFilterGroup from '../components/library/LibraryFilterGroup'
import EmojiGrid from '../components/library/EmojiGrid'
import EmojiDetailDialog from '../components/library/EmojiDetailDialog'
import { EMOJI_DATA } from '../data/emojiData'
import { TONE_EMOJI } from '../data/emojiTones'
import { normaliseQuery, searchEmoji } from '../data/emojiSearch'
import { getLoadedEmojiIndex, loadEmojiIndex } from '../data/emojiIndexLoader'
import LibrarySort from '../components/library/LibrarySort'
import LibraryEmpty from '../components/library/LibraryEmpty'
import { sortLibraryList, useLibrarySort } from '../utils/librarySort'
// The stylesheet families this surface needs, split out of the one
// render-blocking global sheet (see src/styles/deferred/). They ride this
// route's own lazy chunk, so they arrive with it and never with the homepage.
import '../styles/deferred/library.css'
import '../styles/deferred/tool-shell.css'

function parseEmojis(str) {
  return str.split(/\s+/).filter(Boolean)
}

// EMOJI_DATA is fully static, so parse every group and flag each emoji's
// skin-tone support exactly once at module load. TONE_EMOJI is the generated
// list of emoji Unicode defines a toned form for, so a car or a family is shown
// unchanged rather than followed by a floating skin square. Rendering is then a
// pure lookup — no per-cell code-point spreading on every scroll or keystroke.
const PARSED_EMOJI_DATA = EMOJI_DATA.map(g => ({
  cat: g.cat,
  items: parseEmojis(g.emojis).map(char => ({ char, tone: TONE_EMOJI.has(char) })),
}))
// The category an emoji belongs to for the "Category" sort (the first, for the few that sit in two).
const CAT_OF = new Map()
for (const g of PARSED_EMOJI_DATA) for (const item of g.items) if (!CAT_OF.has(item.char)) CAT_OF.set(item.char, g.cat)
const TOTAL_COUNT =PARSED_EMOJI_DATA.reduce((sum, g) => sum + g.items.length, 0)

const TONES = ['', '\u{1F3FB}', '\u{1F3FC}', '\u{1F3FD}', '\u{1F3FE}', '\u{1F3FF}']
const CAT_ICONS = {
  Smileys: '😀', Hands: '👋', People: '🧑', Animals: '🐻', Food: '🍔', Activities: '⚽',
  Travel: '✈️', Objects: '💡', Symbols: '❤️', Flags: '🚩', Nature: '🌿',
}
// Searches that always find something, offered when one finds nothing.
const TRY_WORDS = [['❤️', 'heart'], ['🎉', 'party'], ['🔥', 'fire'], ['👍', 'thumbs up']]
// Built once at module scope: the options are a pure function of static data,
// and rebuilding them per render would hand LibraryFilterGroup a new array
// identity on every keystroke and re-measure its sliding indicator.
//
// `id: 'all'` rather than `null` — LibraryFilterGroup compares option ids, and
// the component keeps `activeCat` as `null` for "no filter" because that is
// what the rest of this file already means by it. The two are bridged at the
// call site, not by changing either convention.
const CATEGORY_OPTIONS = [
  { id: 'all', label: 'All', count: TOTAL_COUNT.toLocaleString() },
  ...PARSED_EMOJI_DATA.map((g) => ({
    id: g.cat,
    label: g.cat,
    icon: CAT_ICONS[g.cat],
    count: g.items.length,
  })),
]


export default function EmojiLibrary({ onCopy }) {
  // The search is kept in the address (?q=), as the Icon library's is, so a reload or a shared link keeps it.
  const [searchParams, setSearchParams] = useSearchParams()
  const [search, setSearch] = useState(() => searchParams.get('q') || '')
  const [activeCat, setActiveCat] = useState(null)
  const [skinTone, setSkinTone] = useStored('vs-emoji-tone', '', { accept: tone => TONES.includes(tone) })
  const [toneOpen, setToneOpen] = useState(false)
  // The emoji whose detail dialog is open (the untoned catalogue character), or null.
  const [detail, setDetail] = useState(null)
  const closeDetail = useCallback(() => setDetail(null), [])
  // The search index is a separate chunk. Seeded from the loader's cache so a
  // second search in the same session is ready on the first render, with no
  // loading flash for an index that is already in memory.
  const [index, setIndex] = useState(getLoadedEmojiIndex)
  const [indexState, setIndexState] = useState(() => (getLoadedEmojiIndex() ? 'ready' : normaliseQuery(search) ? 'loading' : 'idle'))
  // The skin-tone popover is a non-modal disclosure like every other popover
  // in the app, so it takes the shared contract (Escape, outside press,
  // focus in, tab out) — and, the reason it moved here: EDGE FLIPPING. Its
  // trigger is the last control in the toolbar, hard against the right
  // margin on any desktop, and the panel was `left:0` on the trigger. At
  // 1280 the six tones needed 250px from x=1179, so the fourth was cut in
  // half and the last two were outside the viewport (measured 2026-09-09,
  // both themes; the same at 1440 and 1920). placePopover hangs the panel
  // off whichever edge of the trigger has room.
  const closeTone = useCallback(() => setToneOpen(false), [])
  const { triggerRef: toneTriggerRef, popRef: tonePopRef } = usePopover(toneOpen, closeTone, { arrowNav: true })

  const query = normaliseQuery(search)
  const [sort] = useLibrarySort()
  const byName = sort === 'az' || sort === 'za'

  const fetchIndex = useCallback(() => {
    loadEmojiIndex().then(
      (loaded) => { setIndex(loaded); setIndexState('ready') },
      // "You are offline" and "that request failed" get different messages and
      // different recovery. Both beat a search box that silently does nothing.
      () => setIndexState(typeof navigator !== 'undefined' && !navigator.onLine ? 'offline' : 'error'),
    )
  }, [])

  // Fetch the index. Called on focus, so it is normally resolved before the
  // first keystroke, and again on each keystroke as a backstop for anyone who
  // reaches the field without a focus event — paste, autofill, or a browser
  // restoring the value on back-navigation. Repeat calls are free: the loader
  // caches the promise.
  const requestIndex = useCallback(() => {
    // The index can already be in memory without this page having it: the detail dialog and the tile menu load it too.
    const loaded = getLoadedEmojiIndex()
    if (loaded) { setIndex(loaded); setIndexState('ready'); return }
    setIndexState('loading')
    fetchIndex()
  }, [fetchIndex])

  // A page opened with a search already in its address needs the index without a focus or a keystroke.
  const [openedWithSearch] = useState(!!query)
  useEffect(() => { if (openedWithSearch && !getLoadedEmojiIndex()) fetchIndex() }, [openedWithSearch, fetchIndex])

  // Written once typing pauses, and never while the detail dialog is open: the dialog owns the
  // current history entry then.
  useEffect(() => {
    if (detail || (searchParams.get('q') || '') === search.trim()) return undefined
    const timer = setTimeout(() => {
      const next = new URLSearchParams(window.location.search)
      if (search.trim()) next.set('q', search.trim())
      else next.delete('q')
      setSearchParams(next, { replace: true, preventScrollReset: true })
    }, 300)
    return () => clearTimeout(timer)
  }, [search, detail, searchParams, setSearchParams])

  // A search produces ONE flat ranked list, not categories. Re-grouping ranked
  // results by category would bury the best match again — the exact fault this
  // replaces, where "thumbs up" returned all 61 Hands in catalogue order.
  //
  // THE SORT (utils/librarySort.js, shared with the Icon library). Recommended is the order described above, untouched.
  // A name sort is one flat list too, ordered by the index's names, so it waits for the index: until it
  // arrives the grid keeps the catalogue order (the effect below asks for it as soon as a name sort is picked).
  // "Category" keeps the catalogue's category bands and, inside a search, regroups the ranked matches by band
  // with the ranking kept inside each. A character that sits in two categories is listed once in a flat list.
  const results = useMemo(() => {
    const base = activeCat ? PARSED_EMOJI_DATA.filter(g => g.cat === activeCat) : PARSED_EMOJI_DATA
    const nameOf = (item) => index?.get(item.char)?.name
    if (!query) {
      if (byName && index) {
        const unique = [...new Map(base.flatMap(g => g.items).map(item => [item.char, item])).values()]
        const items = sortLibraryList(unique, sort, { nameOf })
        return { groups: [{ cat: activeCat || 'All emoji', items }], count: items.length }
      }
      return { groups: base, count: base.reduce((sum, g) => sum + g.items.length, 0) }
    }
    if (!index) return { groups: [], count: 0 }
    const found = searchEmoji(base, index, query)
    if (!found.length) return { groups: [], count: 0 }
    if (sort === 'pack') {
      const byCat = new Map()
      for (const item of found) {
        const cat = CAT_OF.get(item.char)
        byCat.set(cat, [...(byCat.get(cat) || []), item])
      }
      return { groups: PARSED_EMOJI_DATA.filter(g => byCat.has(g.cat)).map(g => ({ cat: g.cat, items: byCat.get(g.cat) })), count: found.length }
    }
    const items = byName ? sortLibraryList(found, sort, { nameOf }) : found
    return { groups: [{ cat: 'Results', items }], count: found.length }
  }, [query, activeCat, index, sort, byName])

  // The grid renders from a deferred copy, so a keystroke or a category click
  // paints the typed text, chip and status first and the new cells in a later
  // task. `gridStale` is true while the grid still shows the previous list.
  const gridGroups = useDeferredValue(results.groups)
  const gridStale = gridGroups !== results.groups
  // The toolbar stays pinned, so a category or a word can be chosen from far down the page: the new list starts at its top.
  const resultsRef = useRef(null)
  useResultsScroll(resultsRef, [gridGroups])

  // A name sort needs the names, so picking one (here, or in the Icon library, which shares the choice) fetches them.
  // A failed fetch leaves the grid in catalogue order; the search box's own retry path is unchanged.
  useEffect(() => {
    if (!byName || getLoadedEmojiIndex()) return
    loadEmojiIndex().then((loaded) => { setIndex(loaded); setIndexState('ready') }, () => {})
  }, [byName])

  // Offline is recoverable without the user doing anything: when the network
  // returns, fetch the index they already asked for. The Try again button stays
  // for the failed-request case, which coming back online will not fix.
  useEffect(() => {
    if (indexState !== 'offline') return
    const retry = () => requestIndex()
    window.addEventListener('online', retry)
    return () => window.removeEventListener('online', retry)
  }, [indexState, requestIndex])

  // THE TOOLBAR'S PROPS ARE BUILT ONCE PER CHANGE, NOT ONCE PER RENDER. The
  // toolbar measures its own row on every render, so an object or element
  // rebuilt here would make it re-measure for nothing. Each piece below is
  // memoised on the state it actually reads, and the toolbar is a memo
  // component, so a render of this page that touches none of them leaves it
  // alone.
  const handleSearch = useCallback((next) => { setSearch(next); requestIndex() }, [requestIndex])
  // The keyboard covers the lower half of a phone: move the field up while there is something typed, so matches show.
  const searchRef = useRef(null)
  useLiftSearch(searchRef, Boolean(search.trim()))
  const searchProp = useMemo(() => ({
    inputRef: searchRef,
    value: search,
    onChange: handleSearch,
    onFocus: requestIndex,
    placeholder: 'Search emoji',
    label: 'Search emoji',
  }), [search, handleSearch, requestIndex])

  const clearSearch = useCallback(() => { setSearch(''); searchRef.current?.focus() }, [])

  const toggleTone = useCallback(() => setToneOpen(o => !o), [])
  const pickTone = useCallback((tone) => { setSkinTone(tone); setToneOpen(false) }, [setSkinTone])
  const toneAction = useMemo(() => (
    <>
    {/* Skin tone lives in a compact popover instead of six inline buttons —
        one control in the toolbar, the choices on demand. */}
    <div className="emoji-tone-wrap">
      <button
        ref={toneTriggerRef}
        type="button"
        className={`emoji-tone-btn${toneOpen ? ' open' : ''}`}
        onClick={toggleTone}
        aria-haspopup="true"
        aria-expanded={toneOpen}
        title="Skin tone"
        aria-label="Choose skin tone"
      >
        <span className="emoji-tone-current" aria-hidden="true">{skinTone ? `👋${skinTone}` : '👋'}</span>
        <span className="emoji-tone-label">Skin tone</span>
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="m6 9 6 6 6-6" /></svg>
      </button>
      {toneOpen && (
        <div ref={tonePopRef} className="emoji-tone-pop" role="menu" aria-label="Skin tone" tabIndex={-1}>
          {TONES.map((tone, i) => (
            <button
              key={i}
              type="button"
              role="menuitemradio"
              aria-checked={skinTone === tone}
              className={`emoji-skin-btn${skinTone === tone ? ' active' : ''}`}
              onClick={() => pickTone(tone)}
              title={i === 0 ? 'Default' : `Skin tone ${i}`}
              aria-label={i === 0 ? 'Default skin tone' : `Skin tone ${i}`}
            >
              <span className="emoji-ink">{i === 0 ? '👋' : `👋${tone}`}</span>
            </button>
          ))}
        </div>
      )}
    </div>
    </>
  ), [toneOpen, skinTone, toneTriggerRef, tonePopRef, toggleTone, pickTone])

  // A MENU, at every width — the same call the Palette Library's mood
  // facet already makes, and for the same measured reason. Twelve
  // categories, each carrying a glyph, a label and a count, is the
  // largest tray in the app: its intrinsic width is 1478px, so the
  // `overflows` path below 981px collapses it on every desktop already.
  // But that path is switched off under 641px by design (#298), and
  // THAT is where it was costing the most.
  //
  // MEASURED at 844px tall, light, before this prop: the tray alone was
  // 290px in SEVEN rows at 320 and 249px in six rows at 390, taking the
  // toolbar to 414px — 49% of a small phone's viewport — and pushing the
  // first emoji cell to y=969 at 320 and y=912 at 390. ZERO emoji were
  // on the first screen at 320, 360, 390 or 430. An emoji library that
  // shows no emoji until you scroll past six rows of chips has stopped
  // doing its job on the device most likely to want it.
  //
  // The precedent is exact: `alwaysCollapsed` exists because nine moods
  // took the Palette Library's toolbar to 314px at 320 and 273px at 390,
  // and the rule it settled was that a facet with nine or more values is
  // a labelled control that opens a list rather than a row of chips that
  // is a row of chips at some widths. Twelve is past that line.
  //
  // This also REMOVES a shape change rather than adding one: at 768 and
  // above the group was already collapsed by the measured path, so the
  // phone now matches every other width instead of disagreeing with it.
  // The menu renders the SAME option buttons, so the glyph and the count
  // on each category survive, and the trigger states the current choice
  // ("Category · Smileys"), so nothing is hidden.
  const searching = !!query
  const sortControl = useMemo(() => <LibrarySort searching={searching} packLabel="Category" />, [searching])
  const handleCategory = useCallback((id) =>setActiveCat(id === 'all' ? null : id), [])
  const categoryFilter = useMemo(() => (
    <LibraryFilterGroup
      label="Filter by category"
      triggerLabel="Category"
      value={activeCat ?? 'all'}
      onChange={handleCategory}
      options={CATEGORY_OPTIONS}
      alwaysCollapsed
    />
  ), [activeCat, handleCategory])

  return (
    <div className="sec">
      {/* NO STANDALONE MASTHEAD. Both libraries used to carry one behind
          `{!embedded && ...}` — an eyebrow, an h1 and the subtitle — for a
          route that has not existed since the two were merged: the ONLY import
          of this module is IconEmojiLibrary.jsx, which mounts it inside the
          shared `DiscoverGalleryHero` and passed `embedded` unconditionally.
          Verify with
            grep -rn "from './IconLibrary'" src
            grep -rn "from './EmojiLibrary'" src
          Unreachable, and not inert: the block kept a second copy of the h1 and
          subtitle that the wrapper owns, which is a drift bug waiting for the
          next copy change, and the eyebrow was `sec-h-eyebrow` — the exact
          element that read as AI-generated and was deleted from every tool
          masthead it appeared on. A retired motif that cannot be rendered still
          reads as live code to the next person to open the file. */}

      {/* THE SHARED BROWSE LANGUAGE. This was the fourth implementation of a
          Library toolbar — `.pl-toolbar` with `.pl-search-wrap` (borrowed from
          the Prompt Library) and outlined `.pl-chip` pills — while the Palette
          and Gradient libraries had already converged on
          src/components/library/. This and the Icon Library now match the
          galleries.

          Two things the shared components did not do, and now do, rather than
          being dropped to force a match: the search field takes an `onFocus`
          (this surface preloads its index chunk there, so it is ready before
          the first keystroke) and a filter option takes an `icon` and a
          `count`. Both are aria-hidden decoration over an unchanged
          accessible name. */}
      <LibraryToolbar
        className="emoji-toolbar"
        sheetClassName="iel-sheet"
        quick={0}
        activeFilters={(activeCat ? 1 : 0) + (sort !== 'recommended' ? 1 : 0)}
        search={searchProp}
        action={toneAction}
        sort={sortControl}
      >
        {categoryFilter}
      </LibraryToolbar>

      {/* THE 1,655-CELL GRID WAS IN NO LANDMARK.

          Measured 2026-09-15 on the built preview, signed out, walking
          Chrome's accessibility tree from the root through childIds
          (Accessibility.getFullAXTree; the flat array is not in document
          order). /create/emoji reported four landmarks —
          navigation("Primary") | main | contentinfo | navigation("Footer") —
          and none of them named content, on a surface that renders 391 cells
          into the viewport out of 1,655 and offers 122 tab stops at 390px.
          The tabpanel this component mounts inside is named ("Emoji"), but a
          tabpanel is not a landmark, so it does not appear in the list a
          reader navigates by region with.

          Same shape as the fix on /create/font-gallery in this commit, and
          for the same reason it wraps the STATUS LINE AND EVERY ARM — grid,
          loading, offline, empty. A region around the grid alone disappears
          the moment a search matches nothing, which is the fault that was
          fixed on /discover/palettes: the landmark describing the results
          would vanish at exactly the moment a reader is trying to find out
          why there are none. Searching "zzzzqqq" now moves the list from
          region("Showing all 1655 emojis") to region("0 emojis for zzzzqqq")
          rather than from one region to none.

          NAMED FROM THE STATUS LINE THAT WAS ALREADY THERE, which is derived
          from the filtered set — no sentence was written for it. The h1 above
          belongs to the shared Icon/Emoji wrapper and carries no id to point
          at, and this component has no heading of its own except the category
          bands inside the list. */}
      <section ref={resultsRef} className="emoji-results" aria-labelledby="emoji-search-status">
        {/* The windowed grid and its scroll state live in EmojiGrid, so a scroll
            tick re-renders the grid alone and never this page or its toolbar. */}
        <EmojiGrid
          groups={gridGroups}
          stale={gridStale}
          catalogue={PARSED_EMOJI_DATA}
          skinTone={skinTone}
          onOpen={setDetail}
          onCopy={onCopy}
        />

        {/* Always rendered so the input's aria-describedby always resolves, and
            so a screen reader hears the result count — which the grid, being a
            wall of unlabelled buttons, does not otherwise convey. */}
        <p id="emoji-search-status" className="sr-only" role="status" aria-live="polite">
          {!query
            ? `Showing all ${results.count} emojis`
            : index
              ? `${results.count} ${results.count === 1 ? 'emoji' : 'emojis'} for ${query}`
              // Without these two the region announced "Loading emoji names"
              // underneath a visible failure alert, which contradicts it.
              : indexState === 'offline'
                ? 'Search unavailable while offline'
                : indexState === 'error'
                  ? 'Emoji names could not be loaded'
                  : 'Loading emoji names'}
        </p>

        {/* Loading — the index chunk is in flight. */}
        {query && !index && indexState === 'loading' && (
          <div className="lib-loading" role="status" aria-live="polite">
            <div className="fg-loader" />
            <strong>Looking up emoji names</strong>
            <span>Searching {TOTAL_COUNT} emojis by name and keyword.</span>
          </div>
        )}

        {/* Offline / error — browsing by category still works without the index,
            so say that rather than implying the whole surface is broken. */}
        {query && !index && (indexState === 'offline' || indexState === 'error') && (
          <div className="pl-empty" role="alert">
            <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <circle cx="12" cy="12" r="10" /><line x1="12" y1="8" x2="12" y2="12" /><line x1="12" y1="16" x2="12.01" y2="16" />
            </svg>
            <p>
              {indexState === 'offline'
                ? 'You are offline, so emoji names could not be loaded.'
                : 'Emoji names could not be loaded, so search is unavailable.'}
              {' '}Browsing by category still works.
            </p>
            <button type="button" className="emoji-retry-btn" onClick={requestIndex}>Try again</button>
          </div>
        )}

        {/* Empty — the index is loaded and genuinely matched nothing. */}
        {query && index && results.count === 0 && (
          <LibraryEmpty
            className="emoji-empty"
            tool="emoji" searched={query}
            title={`No emoji found for “${search.trim()}”${activeCat ? ` in ${activeCat}` : ''}`}
            clearLabel="Clear search"
            onClear={clearSearch}
            action={activeCat
              ? <button type="button" className="emoji-try ui-ring" onClick={() => setActiveCat(null)}>Search all categories</button>
              : TRY_WORDS.map(([char, word]) => (
                <button key={word} type="button" className="emoji-try ui-ring" onClick={() => handleSearch(word)}><span className="emoji-ink" aria-hidden="true">{char}</span>{word}</button>
              ))}
          />
        )}
      </section>

      {/* Mounted only while open, so the dialog's focus trap and scroll lock
          exist exactly as long as it does, and its two data tables are fetched
          on the first open rather than with the page. */}
      {detail && (
        <EmojiDetailDialog emoji={detail} tone={skinTone} onClose={closeDetail} onCopy={onCopy} />
      )}
    </div>
  )
}
