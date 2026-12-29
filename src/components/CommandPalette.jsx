import { useState, useEffect, useLayoutEffect, useId, useRef, useMemo } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useProject } from '../contexts/ProjectContext'
import Cover from './workspace/Cover'
import { coverView } from './workspace/coverArt'
import { PAGE_TOOLS, colourHref, matchProjects, matchTools, readColour } from './workspace/toolInfo'
import { getCategory, localiseTools, localiseCategories } from '../data/tools'
import { takeHeld } from '../utils/searchHold'
import { searchLine } from '../utils/searchLine'
import { categoryPillFor, offerableCategories, queryCommandIndex } from '../data/toolIndex'
import { SEARCH_PAGES } from '../data/searchTerms'
import { LEARN_ARTICLES } from '../data/learnIndex'
import { DISCOVER_LIBRARIES, NAV_SECTIONS } from '../data/toolTree'
import { useAuth } from '../contexts/AuthContext'
import { useWorkspace } from '../contexts/WorkspaceContext'
import { useI18n } from '../contexts/I18nContext'
import { useIsAdmin } from '../hooks/useIsAdmin'
import useOnline from '../hooks/useOnline'
import { ONLINE_ONLY, shortToolName } from './nav/menuModel'
import useModalDialog from '../hooks/useModalDialog'
import { useCloseOnBack, useInertBehind } from '../hooks/useCloseOnBack'
// The stylesheet families this surface needs, split out of the one
// render-blocking global sheet (see src/styles/deferred/). They ride this
// route's own lazy chunk, so they arrive with it and never with the homepage.
import ToolArt from './ToolArt'
import '../styles/deferred/overlay.css'
import '../styles/deferred/v3-palette.css'

const asRow = (p) => ({ kind: 'project', id: p.id, label: p.name || 'Untitled project', path: `/projects/${encodeURIComponent(p.id)}`, project: p })

// The rows with a picture, and the picture's name where it differs from the row's.
const DRAWN = new Map([...PAGE_TOOLS.map((t) => [t.id, t.id]), ['community', 'inspiration']])

// The menus' guides and libraries: found by typing, not listed before anything is typed.
const BOOK = <path d="M4 5a2 2 0 0 1 2-2h14v15H6a2 2 0 0 0-2 2zM4 20a2 2 0 0 0 2 2h14" />
const MORE = [
  ...LEARN_ARTICLES.map((a) => ({ id: `guide-${a.slug}`, label: a.title, path: `/learn/${a.slug}`, description: a.dek, keywords: [a.topic.toLowerCase(), 'guide'], guide: true, icon: BOOK })),
  ...DISCOVER_LIBRARIES.map((l) => ({ id: l.id, label: l.label, path: l.route, description: l.desc, keywords: ['library'], library: true })),
]

// The command bar. V2 gives it a front door in the nav, which makes its
// keyboard contract load-bearing rather than a power-user extra.
//
// It was an unlabelled <div> overlay: no dialog role, no focus trap, no focus
// restore, and an arrow-key highlight that existed only as a CSS class — a
// screen-reader user arrowing through results heard nothing change. It is now a
// real modal dialog wrapping a real combobox, so the highlighted row is
// announced through aria-activedescendant as it moves.
// Tools are listed in the order the Tools menu shows them; anything the menu does not hold follows.
const MENU_ORDER = NAV_SECTIONS.find((s) => s.id === 'create').columns.flat().flatMap((g) => g.tools.map((tl) => tl.id))
const menuPlace = (tl) => (MENU_ORDER.includes(tl.id) ? MENU_ORDER.indexOf(tl.id) : MENU_ORDER.length)

export default function CommandPalette({ open, onClose, initialQuery = '' }) {
  const [query, setQuery] = useState(initialQuery)
  const [highlight, setHighlight] = useState(0)
  const navigate = useNavigate()
  const inputRef = useRef(null)
  const listRef = useRef(null)
  const uid = useId()
  const dialogRef = useModalDialog(onClose, { enabled: !!open, initialFocus: '.cp-input' })
  // On a phone, Back closes the palette instead of leaving the
  // page, and the page behind it is inert while it is open.
  useCloseOnBack(!!open, onClose)
  useInertBehind(!!open)
  // A10: on a phone the keyboard shrinks the VISUAL viewport, which dvh does
  // not follow. The panel's max-height reads --vvh, the visual viewport's own
  // height, so the results list ends above the keyboard instead of under it.
  useEffect(() => {
    const vv = typeof window !== 'undefined' ? window.visualViewport : null
    if (!open || !vv) return undefined
    const root = document.documentElement
    const sync = () => root.style.setProperty('--vvh', `${Math.round(vv.height)}px`)
    sync()
    vv.addEventListener('resize', sync)
    return () => { vv.removeEventListener('resize', sync); root.style.removeProperty('--vvh') }
  }, [open])
  const { recent } = useWorkspace()
  const { t } = useI18n()

  const { isAdmin } = useIsAdmin()
  const { user } = useAuth()
  const { projects } = useProject()
  const onDashboard = useLocation().pathname.replace(/\/+$/, '') === '/projects'
  const ask = searchLine(user)
  // The hint is one word where larger text leaves no room for all of it.
  const [hintFits, setHintFits] = useState(true)
  useLayoutEffect(() => {
    const field = inputRef.current
    if (!field || typeof ResizeObserver === 'undefined') return undefined
    const ink = document.createElement('canvas').getContext('2d')
    const measure = () => {
      const style = getComputedStyle(field)
      ink.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`
      const words = ink.measureText(ask).width + ask.length * (parseFloat(style.letterSpacing) || 0)
      setHintFits(words <= field.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight))
    }
    measure()
    const watch = new ResizeObserver(measure)
    watch.observe(field)
    return () => watch.disconnect()
  }, [open, ask])
  // Hide tools still in the workshop from search for everyone but admins.
  // `soon` is toolTree.js's own flag, reaching here through the derived index
  // — the same one the mega-menu dims and CreateTool.jsx renders the 🤫
  // state for. It replaced a hand-set `alpha` that disagreed with all three.
  const online = useOnline()
  const lTools = useMemo(() => localiseTools(t).filter(tl => isAdmin || !tl.soon).sort((a, b) => menuPlace(a) - menuPlace(b)), [t, isAdmin])
  const lCats = useMemo(() => localiseCategories(t), [t])

  const quickActions = useMemo(() => [
    { id: 'go-dashboard', label: t('cmd.goToDashboard'), path: '/projects', keywords: ['home', 'dashboard'] },
    { id: 'go-settings', label: t('cmd.openSettings'), path: '/settings', keywords: ['settings', 'preferences'] },
    { id: 'go-feedback', label: t('cmd.sendFeedback'), path: '/feedback', keywords: ['support', 'feedback', 'help'] },
  ], [t])

  const recentTools = useMemo(() => {
    return recent
      .map(id => lTools.find(tl => tl.id === id))
      .filter(Boolean)
      .slice(0, 4)
  }, [recent, lTools])

  const sections = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) {
      // The work someone was last in comes first, then the tools.
      const out = []
      const latest = projects.filter(p => !p.archived).sort((a, b) => new Date(b.updatedAt || 0) - new Date(a.updatedAt || 0)).slice(0, 3)
      if (latest.length) out.push({ label: 'Projects', items: latest.map(asRow) })
      if (recentTools.length) out.push({ label: t('cmd.recent'), items: recentTools.map(tl => ({ kind: 'tool', ...tl })) })
      // A tool already under Recent is not listed a second time.
      const rest = lTools.filter(tl => !recentTools.some(r => r.id === tl.id))
      out.push({ label: t(recentTools.length ? 'cmd.moreTools' : 'cmd.allTools'), fallback: true, items: rest.map(tl => ({ kind: 'tool', ...tl })) })
      const cats = offerableCategories(lCats).map(c => ({ kind: 'category', id: c.id, label: c.label, path: c.path, description: c.description }))
      if (cats.length) out.push({ label: t('cmd.categories'), items: cats })
      out.push({ label: t('cmd.actions'), items: quickActions.map(a => ({ kind: 'action', ...a })) })
      return out
    }

    // One shared query implementation — see queryCommandIndex in data/tools.
    // The homepage command bar calls the same function over the same index.
    // Plans and Log in are found by typing, not listed before anything is typed.
    const pages = SEARCH_PAGES.filter(p => !(user && p.id === 'go-login'))
    const hit = queryCommandIndex(q, { tools: [...lTools, ...MORE.filter(m => !lTools.some(tl => tl.path === m.path))], categories: lCats, actions: [...quickActions, ...pages] })
    const tools = hit.tools.filter(tl => !tl.guide && !tl.library).map(tl => ({ kind: 'tool', ...tl }))
    const libraries = hit.tools.filter(tl => tl.library).map(tl => ({ kind: 'tool', ...tl }))
    const guides = hit.tools.filter(tl => tl.guide).map(tl => ({ kind: 'tool', ...tl }))
    const cats = hit.categories.map(c => ({ kind: 'category', id: c.id, label: c.label, path: c.path, description: c.description }))
    const actions = hit.actions.map(a => ({ kind: 'action', ...a }))

    const mine = matchProjects(projects.filter(p => !p.archived), q).map(asRow)
    // Words the index does not carry ("wcag", "mesh") still find their tool.
    if (!tools.length && !guides.length && !cats.length && !actions.length && !mine.length) {
      tools.push(...matchTools(q).map(m => lTools.find(tl => tl.id === m.id)).filter(Boolean).map(tl => ({ kind: 'tool', ...tl })))
    }
    // A colour's name counts as one only when nothing else is called that.
    const found = tools.length + guides.length + cats.length + actions.length + mine.length
    const colour = /^[a-z]+$/i.test(q) && found ? null : readColour(q, projects)

    const out = []
    if (colour) {
      out.push({ label: `Open ${colour} in`, items: PAGE_TOOLS.filter(p => p.takes).map((p) => {
        const to = colourHref(p.id, colour)
        return { ...lTools.find(tl => tl.id === p.id), kind: 'tool', id: p.id, label: p.name, description: p.line, path: to.to, before: to.before }
      }) })
    }
    // A tool whose name starts with the words typed comes before projects; a looser match comes after.
    const groups = [{ label: 'Projects', items: mine }, { label: t('common.tools'), items: tools }]
    if (tools.some(tl => tl.label?.toLowerCase().startsWith(q))) groups.reverse()
    out.push(...groups.filter(g => g.items.length))
    if (libraries.length) out.push({ label: 'Libraries', items: libraries })
    if (guides.length) out.push({ label: 'Guides', items: guides })
    if (cats.length) out.push({ label: t('cmd.categories'), items: cats })
    if (actions.length) out.push({ label: t('cmd.actions'), items: actions })
    // Something called exactly what was typed is what they want: it comes first, and Enter opens it.
    const named = out.find(g => g.items.some(i => i.label?.toLowerCase() === q))
    if (named && !colour) {
      const at = named.items.findIndex(i => i.label?.toLowerCase() === q)
      out.splice(out.indexOf(named), 1)
      out.unshift({ ...named, items: [named.items[at], ...named.items.filter((_, i) => i !== at)] })
    }
    // A search that finds nothing still shows where to go next: every tool.
    if (!out.length) out.push({ label: 'All tools', fallback: true, items: lTools.map(tl => ({ kind: 'tool', ...tl })) })
    return out
  }, [query, recentTools, lTools, lCats, quickActions, user, t, projects])

  const flat = useMemo(() => sections.flatMap(s => s.items), [sections])
  const noMatch = query.trim() !== '' && sections.some(s => s.fallback)
  // After a search that finds nothing the list below is only a fallback, so no
  // row is armed until the person arrows or hovers: Enter must not jump to
  // whichever tool happens to be first.
  const [moved, setMoved] = useState(false)
  const armed = !noMatch || moved

  // Reset the query per opening. Focus and the body-scroll lock are
  // useModalDialog's job now, so this no longer competes with it for either.
  // Whatever was typed while this window was loading, taken as it is drawn: keys can
  // still arrive between its first render and this.
  useLayoutEffect(() => {
    const held = takeHeld()
    if (held) setQuery((q) => q + held)
  }, [])
  const first = useRef(true)
  useEffect(() => {
    if (first.current) { first.current = false; return }
    if (open) {
      setQuery(initialQuery)
      setHighlight(0)
      setMoved(false)
    }
  }, [open, initialQuery])

  const safeHighlight = Math.min(highlight, Math.max(flat.length - 1, 0))
  const activeId = flat.length && armed ? `${uid}-opt-${safeHighlight}` : undefined

  const setTerm = (value) => {
    setQuery(value)
    setHighlight(0)
    setMoved(false)
    inputRef.current?.focus()
  }

  if (!open) return null

  const select = (item) => {
    if (!item) return
    onClose()
    item.before?.()
    navigate(item.path)
  }

  // Escape belongs to useModalDialog, which listens in the capture phase and
  // also restores focus to whatever opened the palette. Handling it here too
  // would close it twice and skip the restore.
  const onKey = (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setHighlight(armed ? Math.min(safeHighlight + 1, flat.length - 1) : 0); setMoved(true) }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setHighlight(armed ? Math.max(safeHighlight - 1, 0) : 0); setMoved(true) }
    else if (e.key === 'Home') { e.preventDefault(); setHighlight(0); setMoved(true) }
    else if (e.key === 'End') { e.preventDefault(); setHighlight(Math.max(flat.length - 1, 0)); setMoved(true) }
    else if (e.key === 'Enter') { e.preventDefault(); if (armed) select(flat[safeHighlight]) }
  }

  let runningIdx = 0

  return (
    <div className="cp-overlay" onMouseDown={onClose}>
      <div
        ref={dialogRef}
        className="cp-panel"
        role="dialog"
        aria-modal="true"
        aria-label={ask}
        tabIndex={-1}
        onMouseDown={e => e.stopPropagation()}
      >
        <div className="cp-input-wrap">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
            <circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" />
          </svg>
          <input
            ref={inputRef}
            className="cp-input"
            type="text"
            role="combobox"
            aria-expanded="true"
            aria-controls={`${uid}-list`}
            aria-activedescendant={activeId}
            aria-autocomplete="list"
            autoComplete="off"
            spellCheck="false"
            aria-label={ask || 'Search UI L4B'}
            placeholder={hintFits ? ask : t('common.search')}
            value={query}
            onChange={e => { setQuery(e.target.value); setHighlight(0); setMoved(false) }}
            onKeyDown={onKey}
          />
          {/* A real button, not a key hint: a phone has no Esc key. The "esc"
              text shows on a pointer-and-keyboard screen, an X on touch; the
              name is the same either way. */}
          <button type="button" className="cp-kbd" aria-label={t('common.close')} onClick={onClose}>
            <span className="cp-kbd-key" aria-hidden="true">esc</span>
            <svg className="cp-kbd-x" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
              <line x1="6" y1="6" x2="18" y2="18" /><line x1="18" y1="6" x2="6" y2="18" />
            </svg>
          </button>
        </div>

        <div className="cp-results" ref={listRef} id={`${uid}-list`} role="listbox" aria-label={t('common.tools') || 'Results'}>
          {noMatch && (
            <div className="cp-empty" role="status">
              <p>{onDashboard ? 'Nothing matches. Try a tool name, a project name or a colour code.' : t('cmd.noResults', { query })}</p>
              <button type="button" className="cp-clear" tabIndex={-1} onClick={() => setTerm('')}>Clear search</button>
            </div>
          )}
          {sections.map(section => (
            <div key={section.label} role="group" aria-label={section.label}>
              <div className="cp-section-label" aria-hidden="true">{section.label}</div>
              {section.items.map(item => {
                const idx = runningIdx++
                const cat = item.kind === 'tool' ? getCategory(item.category) : null
                // Same rule as the homepage bar - see categoryPillFor.
                const catLabel = item.kind === 'tool' ? categoryPillFor(item, cat, t) : null
                const icon = item.kind === 'category' ? getCategory(item.id)?.icon : ((item.guide && item.icon) || cat?.icon || (
                  <><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" /></>
                ))
                return (
                  <button
                    key={`${item.kind}-${item.id}`}
                    type="button"
                    id={`${uid}-opt-${idx}`}
                    // role="option" inside the listbox is what lets
                    // aria-activedescendant announce this row as the arrow keys
                    // move over it. It stays a real <button> so a mouse user
                    // gets a real click target, not a div with a handler.
                    role="option"
                    aria-selected={armed && idx === safeHighlight}
                    tabIndex={-1}
                    className={`cp-item${armed && idx === safeHighlight ? ' active' : ''}`}
                    // Arms on real pointer movement, not on mouseenter: a list that
                    // re-renders under a resting cursor fires mouseenter without any
                    // movement. Sets state only when it would change.
                    onMouseMove={() => { if (!moved || highlight !== idx) { setHighlight(idx); setMoved(true) } }}
                    onClick={() => select(item)}
                  >
                    <div className="cp-item-icon" aria-hidden="true">
                      {item.project ? <Cover view={coverView(item.project)} /> : item.kind === 'tool' && (item.library || DRAWN.has(item.id)) ? <ToolArt id={DRAWN.get(item.id) || item.id} /> : (
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
                          {icon}
                        </svg>
                      )}
                    </div>
                    <div className="cp-item-body">
                      <span className="cp-item-label">{item.kind === 'tool' ? shortToolName(item) : item.label}</span>
                      {item.description && <span className="cp-item-desc">{!online && ONLINE_ONLY.has(item.id) ? 'Online only. ' : ''}{item.description}</span>}
                    </div>
                    {armed && idx === safeHighlight && <kbd className="cp-item-go" aria-hidden="true">↵</kbd>}
                    {item.kind !== 'project' && (item.kind !== 'tool' || (catLabel && !DRAWN.has(item.id))) && (
                      <span className="cp-item-cat">
                        {item.kind === 'tool' ? catLabel : item.kind === 'category' ? t('common.category') : t('common.action')}
                      </span>
                    )}
                  </button>
                )
              })}
            </div>
          ))}
        </div>

        <div className="cp-footer">
          <span className="cp-footer-brand">
            {t('brand.fullToolkit')}
          </span>
          <div className="cp-footer-keys">
            <span><span className="cp-kbd">↑↓</span> {t('common.navigate')}</span>
            <span><span className="cp-kbd">↵</span> {t('common.open')}</span>
          </div>
        </div>
      </div>
    </div>
  )
}
