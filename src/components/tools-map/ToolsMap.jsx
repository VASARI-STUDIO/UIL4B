import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useNavigationType, useSearchParams } from 'react-router-dom'
import { CREATE_TOOL_SEARCH, bestRank, matchesAny, matchesQuery } from '../../data/toolIndex'
import { SEARCH_PAGES, searchQueries } from '../../data/searchTerms'
import { useAuth } from '../../contexts/AuthContext'
import { TOOLS_LEAD } from '../../data/toolsLead'
import { route } from '../spectrum/spectrumFacts'
import { useLiftSearch } from '../../hooks/useLiftSearch'
import { toolGroups } from '../../data/toolGroups'
import { TOOL_VOTES_ON } from '../../data/toolVotes'
import WhatsNext from '../spectrum/WhatsNext'
import { PreviewFrame, ToolRow } from './toolIndexParts'
import { describeTool, useIntent, useMediaOn } from './toolIndexHooks'
import { useBrandKitLaunch } from '../../hooks/useBrandKitLaunch'
import { inputSinceNavigation } from '../../utils/navOrigin'
import { getLenis } from '../../hooks/useSmoothScroll'
import '../../styles/pages/spectrum-tools.css'
import '../../styles/pages/tools-map.css'
import { clearLabel } from '../library/clearReset'
import { focusAfterReset } from '../../utils/focusAfterReset'

// /tools as the map: every live public tool once, in the groups the header menu and the home index
// use (src/data/toolGroups.js), grouped, filterable, with the drawn plate of the hovered row beside
// the list on a wide screen with a fine pointer. The filter is this page only; the URL holds it
// (?q=, ?category=) so Back from a tool lands on the same view, scrolled to the row that was opened.

const PREVIEW = '(min-width: 1100px) and (hover: hover) and (pointer: fine)'
const RETURN_KEY = 'uil4b:tools-map-return'
const GROUPS = toolGroups({ betaGroup: true })
const slug = (label) => label.toLowerCase()
const CHIPS = GROUPS.filter((g) => !g.beta).map((g) => ({ id: slug(g.label), label: g.label }))
const CATEGORY_IDS = new Set(GROUPS.map((g) => slug(g.label)))

// The words, spellings and ranking are the home search's own (data/toolIndex.js), so both find the
// same tools for the same query.
const searchItem = (tool) => ({ label: tool.label, description: describeTool(tool.id), keywords: CREATE_TOOL_SEARCH[tool.id]?.keywords })
const normalise = (q) => q.trim().toLowerCase().replace(/\s+/g, ' ')
// Decided over every tool, so a category filter cannot change what a word means, and over the pages
// a visitor looks for by name, so "pricing" is not taken for a slip of "pairing".
const ALL_ITEMS = [...GROUPS.flatMap((g) => g.tools).map(searchItem), ...SEARCH_PAGES]
const queriesFor = (q) => searchQueries(q, ALL_ITEMS, matchesQuery)
const matches = (tool, q) => !q || matchesAny(searchItem(tool), queriesFor(q))

// While searching, the closest match comes first: the tool whose name was typed, not one that only
// mentions the word. Sorting is stable, so equal matches keep the menu's order.
const rankOf = (tool, q) => bestRank(searchItem(tool), queriesFor(q))

function ranked(groups, q) {
  if (!q) return groups
  const byRank = (a, b) => rankOf(a, q) - rankOf(b, q)
  return groups
    .map((g) => ({ ...g, tools: [...g.tools].sort(byRank) }))
    .sort((a, b) => byRank(a.tools[0], b.tools[0]))
}

// The part of the window a visitor can see: below the fixed header (--chrome-h) and, on a phone with
// the tab bar, above it (--dock-clear). Both are calc() custom properties, so measure them on a probe.
function visibleBand() {
  const probe = (v) => {
    const el = document.createElement('div')
    el.style.cssText = `position:absolute;visibility:hidden;pointer-events:none;height:var(${v}, 0px)`
    document.body.appendChild(el)
    const h = el.offsetHeight
    el.remove()
    return h
  }
  const dock = document.documentElement.classList.contains('has-tabbar') ? probe('--dock-clear') : 0
  return { top: probe('--chrome-h'), bottom: window.innerHeight - dock }
}

function clearReturn() {
  try { sessionStorage.removeItem(RETURN_KEY) } catch { /* private mode */ }
}

// Scroll so the row's centre sits at the centre of the visible band. Through Lenis when it owns the
// scroll: a raw scrollBy leaves its position stale, and it then swallows the visitor's first wheel
// (it scrolls from where it thinks the page is).
function centreRow(row) {
  const { top, bottom } = visibleBand()
  const r = row.getBoundingClientRect()
  const off = r.top + r.height / 2 - (top + bottom) / 2
  if (Math.abs(off) <= 2) return
  const lenis = getLenis()
  if (lenis) { lenis.resize(); lenis.scrollTo(window.scrollY + off, { immediate: true }) } else window.scrollBy({ top: off, behavior: 'instant' })
}

function readReturn(search) {
  try {
    const saved = JSON.parse(sessionStorage.getItem(RETURN_KEY) || 'null')
    return saved && saved.search === search ? saved.id : null
  } catch { return null }
}

export default function ToolsMap() {
  const [params, setParams] = useSearchParams()
  const navType = useNavigationType()
  const location = useLocation()
  // Back arrives by POP (browser Back) or by a tool's own Back control (a PUSH that says so).
  const viaBack = navType === 'POP' || Boolean(location.state?.navBack)
  const rawCategory = params.get('category') || ''
  const category = CATEGORY_IDS.has(rawCategory) ? rawCategory : ''
  const q = (params.get('q') || '').slice(0, 80)
  const [draft, setDraft] = useState(q)
  const preview = useMediaOn(PREVIEW)
  const launchBrandKit = useBrandKitLaunch()

  // Keep the field in step when Back or a link changes the URL under it.
  const [seenQ, setSeenQ] = useState(q)
  if (seenQ !== q) { setSeenQ(q); setDraft(q) }

  // Functional form: read the params as they are when the update runs, so a chip click straight after
  // typing (or the reverse) can't write back a stale copy and drop the other key.
  const setView = (next) => {
    setParams((cur) => {
      const p = new URLSearchParams(cur)
      for (const [k, v] of Object.entries(next)) { if (v) p.set(k, v); else p.delete(k) }
      return p
    }, { replace: true })
  }

  const shownGroups = useMemo(() => ranked(GROUPS
    .filter((g) => !category || slug(g.label) === category)
    .map((g) => ({ ...g, tools: g.tools.filter((t) => matches(t, normalise(q))) }))
    .filter((g) => g.tools.length), normalise(q)), [category, q])
  const all = shownGroups.flatMap((g) => g.tools)
  const [shown, intent] = useIntent(all[0]?.id, normalise(q))
  const { user } = useAuth()
  // No tool by that name, but it may be a page: the empty state then leads there.
  const pages = all.length || !q.trim() ? [] : SEARCH_PAGES
    .filter((p) => !(user && p.id === 'go-login') && matchesAny(p, queriesFor(normalise(q))))
  const focused = all.find((t) => t.id === shown) || all[0]

  // Back from a tool: bring the opened row to the middle of the view and focus it. The app resets
  // scroll to the top in its own effect after this one runs, so a single scroll can be undone. Check
  // every frame for up to 500ms and scroll again whenever the row is off the centre of the visible band; stop at once if the
  // visitor scrolls, presses a key or touches the page.
  //
  // The return marker serves one Back and is then removed. App's own scroll restore stands down
  // while a marker for this query exists, so one left behind would make a later Back to /tools, by
  // a different route, skip that restore and re-centre the old row instead. It goes when the restore
  // finishes, when the visitor takes over, and when /tools is reached any way but Back.
  const restored = useRef(false)

  // The page puts the scroll back itself on Back (this row centring, or App's saved position), so the
  // browser's own restore, which lands a frame after the first paint at the old position, would only
  // undo it. It is set before paint so it is in place when the browser would restore. The cleanup puts
  // the old value back only if it is still ours, leaving a setting another part of the app has taken over.
  useLayoutEffect(() => {
    const previous = window.history.scrollRestoration
    window.history.scrollRestoration = 'manual'
    return () => {
      if (window.history.scrollRestoration === 'manual') window.history.scrollRestoration = previous
    }
  }, [])

  // The same centring once, before the first paint of a Back arrival. Without it the browser's own
  // restore leaves the page at the old position for one painted frame and the loop below corrects it
  // a frame later. This reads the marker and never clears it: App's restore stands down while the
  // marker exists and reads it in its own effects of this commit, and the loop below owns every clear.
  useLayoutEffect(() => {
    if (!viaBack || inputSinceNavigation()) return
    const id = readReturn(window.location.search)
    const row = id && document.querySelector(`[data-tool-row="${id}"]`)
    if (row) centreRow(row)
  }, [viaBack])
  useEffect(() => {
    if (restored.current) return undefined
    if (!viaBack) { clearReturn(); return undefined }
    if (inputSinceNavigation()) {
      // App reads the marker in its own effect of this same commit, after this one, to stand down
      // from its restore for this Back. Clear it in a later task so that read still sees it.
      setTimeout(clearReturn, 0)
      return undefined
    }
    const id = readReturn(window.location.search)
    if (!id) return undefined
    restored.current = true
    const started = performance.now()
    let raf = 0
    let row = null
    const stop = () => { cancelAnimationFrame(raf); raf = 0 }
    const tick = () => {
      row = row?.isConnected ? row : document.querySelector(`[data-tool-row="${id}"]`)
      if (row) centreRow(row)
      if (performance.now() - started < 500) { raf = requestAnimationFrame(tick); return }
      clearReturn()
      row?.focus({ preventScroll: true })
    }
    // Only input ends the marker here; the cleanup below stops the loop without clearing it, so a
    // re-run of this effect (the same visit mounting twice) still finds it.
    const takeOver = () => { stop(); clearReturn() }
    const events = ['wheel', 'touchstart', 'keydown', 'pointerdown']
    events.forEach((e) => window.addEventListener(e, takeOver, { passive: true, once: true }))
    raf = requestAnimationFrame(tick)
    return () => { stop(); events.forEach((e) => window.removeEventListener(e, takeOver)); restored.current = false }
  }, [viaBack])

  // A Back while this page is still mounted (a tapped row whose tool has not finished loading) never
  // reaches the restore effect, so the marker would outlive the visit. On a normal Back this page is
  // already gone when popstate fires, so this listener is not there and the restore is untouched.
  // Nothing on this page pushes history (the filters replace), so no popstate here needs the marker.
  useEffect(() => {
    window.addEventListener('popstate', clearReturn)
    return () => window.removeEventListener('popstate', clearReturn)
  }, [])

  const onOpen = (id) => {
    try { sessionStorage.setItem(RETURN_KEY, JSON.stringify({ search: window.location.search, id })) } catch { /* private mode */ }
  }

  const inputRef = useRef(null)
  useLiftSearch(inputRef, Boolean(draft.trim()))

  // Enter opens the first match, as the home search does.
  const navigate = useNavigate()
  const onSearchKeyDown = (e) => {
    if (e.key !== 'Enter' || e.nativeEvent.isComposing || !q.trim() || !all.length) return
    e.preventDefault()
    onOpen(all[0].id)
    navigate(route(all[0].id))
  }

  const clear = () => { setDraft(''); setParams(new URLSearchParams(), { replace: true }) }

  return (
    <section className="tm" aria-labelledby="tm-h1" data-preview={preview ? 'true' : 'false'}>
      <header className="tm-head">
        <h1 className="tm-h1" id="tm-h1">Tools</h1>
        <p className="tm-lead">{TOOLS_LEAD}</p>
      </header>

      <div className="tm-find">
        <div className="tm-search">
          <label className="tm-label" htmlFor="tm-q">Find a tool</label>
          <input
            ref={inputRef}
            id="tm-q"
            className="tm-input"
            type="search"
            placeholder="Find a tool"
            value={draft}
            maxLength={80}
            autoComplete="off"
            spellCheck="false"
            onChange={(e) => { setDraft(e.target.value); setView({ q: e.target.value }) }}
            onKeyDown={onSearchKeyDown}
          />
        </div>
        <div className="tm-chips rail-overflow" role="group" aria-label="Category">
          <button type="button" className={`tm-chip${category ? " ui-pill-out" : ""}`} aria-pressed={!category} onClick={() => setView({ category: '' })}>All</button>
          {CHIPS.map((c) => (
            <button key={c.id} type="button" className={`tm-chip${category === c.id ? "" : " ui-pill-out"}`} aria-pressed={category === c.id} onClick={() => setView({ category: c.id })}>{c.label}</button>
          ))}
        </div>
      </div>

      <p className="sr-only" role="status" aria-live="polite">{`${all.length} ${all.length === 1 ? 'tool' : 'tools'} shown`}</p>

      {/* Phones only: the header menu's brand-kit entry is not on a phone, so the walkthrough starts here. */}
      {!q.trim() && !category && <div className="tm-kit">
        <button type="button" className="tm-kit-row" onClick={launchBrandKit}>
          <span className="tm-kit-ic" aria-hidden="true">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round"><rect x="4" y="4" width="7" height="7" rx="1.5" /><rect x="13" y="4" width="7" height="7" rx="3.5" /><rect x="4" y="13" width="7" height="7" rx="3.5" /><path d="M13 20l3.5-7 3.5 7z" /></svg>
          </span>
          <span className="tm-kit-text">
            <b className="tm-kit-name">Build a brand kit</b>
            <span className="tm-kit-desc">Colour, fonts, type and icons, step by step</span>
          </span>
          <svg className="tm-kit-go" aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M7 17L17 7M8 7h9v9" /></svg>
        </button>
      </div>}

      {all.length === 0 ? (
        <div className="tm-empty">
          <p>{`No tool matches "${q.trim()}".`}</p>
          {pages.map((p) => <Link key={p.id} className="tm-clear ui-pill-out" to={p.path}>{p.label}</Link>)}
          <button type="button" className="tm-clear ui-pill-out" onClick={(event) => { clear(); focusAfterReset(event, { field: '#tm-q', landing: '#tm-h1' }) }}>{clearLabel(q, Boolean(category))}</button>
        </div>
      ) : (
        <div className="tm-body">
          <div className="tm-groups">
            {shownGroups.map((g) => (
              <div key={g.label} className="tm-group" data-hue={g.tools[0].hue}>
                <h2 className="tm-gl"><i className="tm-dot" aria-hidden="true" />{g.label}</h2>
                <ul className="tm-rows">
                  {g.tools.map((t) => (
                    <li key={t.id}><ToolRow tool={t} cx="tm" onIntent={preview ? intent : undefined} onOpen={onOpen} /></li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
          {preview && focused && <PreviewFrame tools={all} focused={focused} cx="tm" />}
        </div>
      )}

      {TOOL_VOTES_ON && <WhatsNext />}

      <p className="tm-foot"><Link to="/projects">Your recent work is on the Dashboard</Link></p>
    </section>
  )
}
