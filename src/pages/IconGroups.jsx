import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'
import { useSubscription } from '../contexts/SubscriptionContext'
import { useProject } from '../contexts/ProjectContext'
import { useLoginPrompt } from '../contexts/LoginPromptContext'
import useExportGate from '../hooks/useExportGate'
import ColorPickerPop from '../components/ColorPickerPop'
import { LockedIconGroupCard } from '../components/library/LockedTease'
import GalleryEndGate, { GateFadeCards, GateFadeRows } from '../components/library/GalleryEndGate'
import { reportUpgradeGate } from '../contexts/ProModalContext'
import { GALLERY_GATE_COPY } from '../data/galleryGateCopy'
import {
  DEFAULT_GROUP_STROKE, GROUP_PREVIEW_COUNT, GROUP_STROKES, ICON_GROUPS_ROUTE,
  glyphRequestPlan, groupCount, groupNeeds, groupPacks, groupRoute, parseIconRef, withProIcons,
} from '../data/iconGroups'
import { useProLibrary } from '../hooks/useProLibrary'
import ProLibraryStatus from '../components/library/ProLibraryStatus'
import GroupSavePicker from '../components/library/GroupSavePicker'
import { viewerTier } from '../data/iconPackTiers'
import { creditRows, packCredit } from '../data/iconPackCredits'
import { partsPresent } from '../utils/userHome'
import { normalizeHex } from '../utils/colorFormats'
import { glyphFor, loadGroupGlyphs, missingGlyphs } from '../utils/iconGroupGlyphs'
import { groupStrokable } from '../utils/iconGroupCaps'
import { groupIconLabels, iconLabel } from '../utils/iconGroupLabel'
import { groupFileNames, groupIconDataUri, groupIconSvg, groupSprite } from '../utils/iconGroupSvg'
import { refsToPlan, searchGroupLibrary } from '../utils/iconGroupSearch'
import { preloadIconLexicon } from '../utils/iconSearch'
import { saveGroupIcons } from '../utils/customIcons'
import { exportMade } from '../utils/productEvents'
import '../styles/pages/icon-groups.css'

const packNames = (g) => groupPacks(g).map((p) => packCredit(p)?.name || p).join(' · ')
// The card meta wraps on a phone. Each part stays whole, and the separator dot hangs off the start of each part,
// so the dot that would open a line is clipped (icon-groups.css) and no line starts or ends on one.
const metaSegments = (g) => [`${groupCount(g)} icons`, ...groupPacks(g).map((p) => packCredit(p)?.name || p)]

// Re-render once a batch of glyphs lands. Returns [ready, failed, retry].
function useGroupGlyphs(groups, tier, limit) {
  const [state, setState] = useState({ key: '', ready: false, failed: false })
  const [attempt, setAttempt] = useState(0)
  const plan = useMemo(() => glyphRequestPlan(groups, tier, { limit }), [groups, tier, limit])
  const key = `${tier}|${[...plan].map(([p, n]) => `${p}:${n.join(',')}`).join('|')}|${attempt}`
  useEffect(() => {
    if (!plan.size) return undefined
    let live = true
    // A glyph the service answered without is as missing as a refused batch: say so and let Try again ask for it.
    loadGroupGlyphs(glyphRequestPlan(groups, tier, { limit })).then((ok) => {
      if (live) setState({ key, ready: true, failed: !ok || missingGlyphs(plan) > 0 })
    })
    return () => { live = false }
  }, [groups, tier, limit, plan, key])
  const settled = state.key === key
  return [settled && state.ready, settled && state.failed, () => setAttempt((n) => n + 1)]
}

function Glyph({ iconRef, color, stroke }) {
  const glyph = glyphFor(iconRef)
  const { name } = parseIconRef(iconRef)
  const src = glyph ? groupIconDataUri(glyph, { color, stroke }) : ''
  const [loadedSrc, setLoadedSrc] = useState('')
  const [failedSrc, setFailedSrc] = useState('')
  // Not fetched yet: a quiet block the glyph's size, so the preview is never a blank hole.
  if (!glyph) return <span className="igp-wait" aria-hidden="true" />
  // The image would not draw: an outlined block says so, instead of an invisible image.
  if (failedSrc === src) return <span className="igp-wait igp-wait--failed" role="img" aria-label={`${name} could not be drawn`} />
  return (
    <img
      src={src}
      width="24"
      height="24"
      alt={name}
      className={`${color ? '' : 'ig-inv '}${loadedSrc === src ? 'igp-glyph-in' : 'igp-glyph-pending'}`}
      onLoad={() => setLoadedSrc(src)}
      onError={() => setFailedSrc(src)}
    />
  )
}

/* The faded cards behind the index gate. A group's own glyphs are fetched by
   tier, and the groups the viewer lacks are the ones whose glyphs they may not
   load, so these are the group card's own markup over neutral outline shapes and
   bars where the name and meta go: the same card, with nothing of any group in it. */
const STANDIN_SHAPES = ['circle', 'square', 'arrow', 'circle', 'square', 'arrow', 'circle', 'square']
const GROUP_STANDINS = Array.from({ length: 12 }, (_, i) => ({ key: i }))
// `items` are the groups this viewer cannot open: their names are already printed
// on the locked cards above, so the fade carries them too (a real label, never a
// glyph). No icon count: under the blur it reads as a stray mark. Past the real
// groups, a nameless stand-in fills in.
function GroupStandin({ label }) {
  return (
    <span className="igp-card">
      <span className="igp-card-preview">
        {STANDIN_SHAPES.map((kind, k) => (
          <svg key={k} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" focusable="false">
            {kind === 'circle' && <circle cx="12" cy="12" r="8" />}
            {kind === 'square' && <rect x="4" y="4" width="16" height="16" rx="3" />}
            {kind === 'arrow' && <path d="M5 12h14M13 6l6 6-6 6" />}
          </svg>
        ))}
      </span>
      <span className="igp-card-foot">
        {label ? <span className="igp-card-name">{label}</span> : <span className="igp-card-bar" />}
        <span className="igp-card-bar igp-card-bar--short" />
      </span>
    </span>
  )
}

function GroupStandinGrid({ items }) {
  return (
    <ul className="igp-cards">
      {items.map((item) => <li key={item.key}><GroupStandin label={item.label} /></li>)}
    </ul>
  )
}

// Blurred cards that finish the grid's last row, so the gate's faded rows start on a full one. The
// grid has two columns from 640px and four from 1024px (icon-groups.css); each cell says which needs it.
function GroupRowFill({ count }) {
  const needs = (cols, i) => i < (cols - (count % cols)) % cols
  return [0, 1, 2].map((i) => (
    <li key={`fill${i}`} className="igp-fill" aria-hidden="true" inert data-at2={needs(2, i) || undefined} data-at4={needs(4, i) || undefined}>
      <GroupStandin />
    </li>
  ))
}

function GroupCard({ group, tier }) {
  const need = groupNeeds(group, tier)
  if (need) return <li><LockedIconGroupCard preview={{ id: group.id, label: group.label, slots: groupCount(group) }} /></li>
  return (
    <li>
      <Link className="igp-card" to={groupRoute(group.id)} aria-label={`${group.label}, ${groupCount(group)} icons`}>
        <span className="igp-card-preview" aria-hidden="true">
          {(group.icons || []).slice(0, GROUP_PREVIEW_COUNT).map((ref) => <Glyph key={ref} iconRef={ref} stroke={DEFAULT_GROUP_STROKE} />)}
        </span>
        <span className="igp-card-foot">
          <span className="igp-card-name">{group.label}</span>
          <span className="igp-card-meta">{metaSegments(group).flatMap((seg, i) => [i ? <wbr key={`w${i}`} /> : null, <span key={seg} className="igp-meta-seg">{seg}</span>])}</span>
        </span>
      </Link>
    </li>
  )
}

// The gate under the index for a viewer who cannot open every group. Signed
// out it offers a free account when one opens more groups; otherwise Pro.
function GroupIndexGate({ groups, tier, asking }) {
  const { requireLogin } = useLoginPrompt()
  const copy = GALLERY_GATE_COPY.iconGroups
  const total = groups.length
  const shown = groups.filter((g) => !groupNeeds(g, tier)).length
  const opens = groups.filter((g) => !groupNeeds(g, 'free')).length
  if (asking || shown >= total) return null
  const withheld = groups
    .filter((g) => groupNeeds(g, tier))
    .slice(0, GROUP_STANDINS.length)
    .map((g) => ({ key: g.id, label: g.label }))
  const fadeItems = [...withheld, ...GROUP_STANDINS.slice(withheld.length)]
  const fade = <GateFadeRows items={fadeItems} render={(slice) => <GroupStandinGrid items={slice} />} />
  if (tier === 'anon' && opens > shown) {
    return (
      <GalleryEndGate
        kind="anon"
        id="igp-gate-h"
        heading={copy.anon.heading(opens - shown)}
        body={copy.anon.body(shown, total, opens)}
        primary={{ label: copy.anon.action, onClick: () => requireLogin('browse every icon pack', { free: true, signup: true }) }}
        secondary={{ label: copy.anon.secondary, onClick: () => requireLogin('browse every icon pack') }}
        fade={fade}
      />
    )
  }
  const more = total - shown
  return (
    <GalleryEndGate
      kind="pro"
      id="igp-gate-h"
      heading={copy.pro.heading(more)}
      body={copy.pro.body(shown, total, more)}
      primary={{ label: copy.pro.action, to: '/plans', onClick: () => reportUpgradeGate('icon-group-locked-view') }}
      fade={fade}
    />
  )
}

function GroupIndex({ groups, tier, asking, pro }) {
  const [, failed, retry] = useGroupGlyphs(groups, tier, GROUP_PREVIEW_COUNT)
  return (
    <div className="igp-index">
      {failed && <Refused onRetry={retry} />}
      <ProLibraryStatus library={pro} noun="icon groups" />
      <ul className="igp-cards" aria-label="Icon groups">
        {groups.map((g) => <GroupCard key={g.id} group={g} tier={tier} />)}
        {groups.some((g) => groupNeeds(g, tier)) && <GroupRowFill count={groups.length} />}
      </ul>
      <GroupIndexGate groups={groups} tier={tier} asking={asking} />
    </div>
  )
}

function Refused({ onRetry, message = 'Couldn’t reach the icon service.' }) {
  return (
    <div className="ig-notice" role="status">
      <span>{message}</span>
      <button type="button" className="lib-btn ig-notice-btn" onClick={onRetry}>Try again</button>
    </div>
  )
}

// What Export group says when it cannot hand over the zip.
const EXPORT_GLYPHS_MISSING = 'Some icons didn’t load, so the group wasn’t exported.'
const EXPORT_FAILED = 'Couldn’t build the zip file, so the group wasn’t exported.'

function BackLink() {
  return (
    <Link className="igp-back" to={ICON_GROUPS_ROUTE}>
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 18l-6-6 6-6" /></svg>
      All groups
    </Link>
  )
}

function DownloadGlyph() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 4v11M7 10l5 5 5-5M5 20h14" />
    </svg>
  )
}

// The project's palette, when the current project has one of its own.
function useProjectColours() {
  const { design } = useProject()
  return useMemo(() => {
    if (!design || !partsPresent(design).palette) return []
    return [...new Set((design.palette?.colors || []).map(normalizeHex).filter(Boolean))]
  }, [design])
}

/* "Something missing?": search the whole library (the same /search the library's box asks, scoped to what
   this viewer may browse) and add what is found to the open group, for this visit. Added icons ride along
   in Export group and Save to project; the premade group itself is never changed. */
function GroupFind({ id, tier, owned, added, onAdd, onRemove, onClear, onEscape }) {
  const [q, setQ] = useState('')
  const [answer, setAnswer] = useState({ q: '', refs: [], failed: false })
  const [attempt, setAttempt] = useState(0)
  const term = q.trim()
  const asking = term.length >= 2
  useEffect(() => {
    if (!asking) return undefined
    let live = true
    const timer = setTimeout(() => {
      searchGroupLibrary(term, tier)
        .then(async ({ refs }) => {
          await loadGroupGlyphs(refsToPlan(refs))
          if (live) setAnswer({ q: term, refs, failed: false })
        })
        .catch(() => { if (live) setAnswer({ q: term, refs: [], failed: true }) })
    }, 300)
    return () => { live = false; clearTimeout(timer) }
  }, [term, asking, tier, attempt])
  const current = asking && answer.q === term ? answer : null
  const shown = current ? current.refs.filter((ref) => !owned.has(ref) || added.includes(ref)) : []
  return (
    // Escape anywhere inside closes the disclosure and hands focus back to the button that opened it.
    <section
      className="igp-find"
      id={id}
      aria-label="Search the whole library"
      onKeyDown={(e) => { if (e.key === 'Escape' && !e.defaultPrevented) { e.preventDefault(); onEscape?.() } }}
    >
      <label className="igp-find-label" htmlFor={`${id}-q`}>Search the whole library</label>
      <input
        id={`${id}-q`}
        className="igp-find-input"
        type="search"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        onFocus={preloadIconLexicon}
        onKeyDown={(e) => { if (e.key === 'Enter') e.preventDefault() }}
        placeholder="Try “cart” or “calendar”"
        autoComplete="off"
        spellCheck="false"
      />
      <div className="igp-find-status" aria-live="polite">
        {!asking && <p className="igp-find-note">Type two letters or more. Icons you add are included when you export or save this group.</p>}
        {asking && !current && <p className="igp-find-note">Searching…</p>}
        {current?.failed && <Refused onRetry={() => { setAnswer({ q: '', refs: [], failed: false }); setAttempt((n) => n + 1) }} />}
        {current && !current.failed && !shown.length && (
          <p className="igp-find-note">
            {current.refs.length ? 'Everything that matched is already in this group.' : `No icons match “${term}”.`}
          </p>
        )}
        {added.length > 0 && (
          <p className="igp-find-note igp-find-added">
            {added.length} added to this group.{' '}
            <button type="button" className="igp-find-try" onClick={onClear}>Remove added icons</button>
          </p>
        )}
      </div>
      {shown.length > 0 && (
        <div className="ig igp-grid igp-find-grid">
          {shown.map((ref) => {
            const { pack, name } = parseIconRef(ref)
            const on = added.includes(ref)
            return (
              <button
                key={ref}
                type="button"
                className="ic"
                aria-pressed={on}
                aria-label={`${on ? 'Remove' : 'Add'} ${name} (${packCredit(pack)?.name || pack})${on ? '' : ' to this group'}`}
                onClick={() => (on ? onRemove(ref) : onAdd(ref))}
              >
                <Glyph iconRef={ref} color="" stroke={DEFAULT_GROUP_STROKE} />
                <span className="igp-icon-name" title={iconLabel(name)}>{iconLabel(name)}</span>
              </button>
            )
          })}
        </div>
      )}
    </section>
  )
}

function SaveGlyph() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 7a2 2 0 0 1 2-2h4l2 2h6a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z" />
    </svg>
  )
}

function FindGlyph() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="11" cy="11" r="6.5" /><path d="M16 16l4.5 4.5" />
    </svg>
  )
}

// What an open group shows while it is not yet known whether this account may open it.
const OPENING = { status: 'resolving' }

function GroupView({ group, tier, asking, pro, onCopy, extras, onExtras }) {
  const { requireLogin } = useLoginPrompt()
  const requireExportAccount = useExportGate()
  const { user, loading: authLoading } = useAuth()
  const { isPro, plan } = useSubscription()
  const need = groupNeeds(group, tier)
  const projectColours = useProjectColours()
  const [color, setColor] = useState(() => projectColours[0] || '')
  const [stroke, setStroke] = useState(DEFAULT_GROUP_STROKE)
  const [busy, setBusy] = useState(false)
  const [findOpen, setFindOpen] = useState(false)
  const findToggle = useRef(null)
  const closeFind = useCallback(() => {
    setFindOpen(false)
    findToggle.current?.focus()
  }, [])
  const [picking, setPicking] = useState(false)
  const [saveFailed, setSaveFailed] = useState(false)
  const [exportProblem, setExportProblem] = useState('')
  // The group as shown: its own icons, then the ones added from the library this visit.
  const icons = useMemo(() => (group.icons ? [...group.icons, ...extras] : []), [group, extras])
  const labelOf = useMemo(() => groupIconLabels(icons.map((ref) => parseIconRef(ref).name)), [icons])
  const shownGroup = useMemo(() => (group.icons ? { ...group, icons } : group), [group, icons])
  const groups = useMemo(() => [shownGroup], [shownGroup])
  const [ready, failed, retry] = useGroupGlyphs(groups, tier, Infinity)
  // `ready` is in the list because glyphFor reads a cache that fills as batches land.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const strokable = useMemo(() => groupStrokable(icons, glyphFor), [icons, ready])
  const names = useMemo(() => groupFileNames(icons), [icons])
  const owned = useMemo(() => new Set(icons), [icons])
  const customLimit = plan?.limits?.['custom-icons'] ?? Infinity

  // Copying an icon is never capped: the copy goes out and onCopy raises its own toast.
  const copyIcon = useCallback(async (ref) => {
    const glyph = glyphFor(ref)
    if (!glyph) return
    await onCopy?.(groupIconSvg(glyph, { color, stroke }))
  }, [color, stroke, onCopy])

  const exportGroup = async () => {
    if (need || busy) return
    if (!(await requireExportAccount('export this icon group'))) return
    setBusy(true)
    setExportProblem('')
    try {
      if (icons.some((ref) => !glyphFor(ref))) {
        await loadGroupGlyphs(glyphRequestPlan([shownGroup], tier))
      }
      const entries = icons.map((ref) => ({ ref, glyph: glyphFor(ref) }))
      if (entries.some((e) => !e.glyph)) { setExportProblem(EXPORT_GLYPHS_MISSING); return }
      const { default: JSZip } = await import('jszip')
      const zip = new JSZip()
      const dir = zip.folder(`${group.id}-icons`)
      entries.forEach((e, i) => dir.file(`svg/${names[i]}.svg`, groupIconSvg(e.glyph, { color, stroke })))
      dir.file(`${group.id}-sprite.svg`, groupSprite(entries, { color, stroke }))
      // Loaded here, not at the top: the Apache text is 11 KB and only an export needs it.
      const { licenceFileText } = await import('../data/iconLicenceTexts')
      dir.file('LICENSES.txt', licenceFileText(groupPacks(shownGroup)))
      const blob = await zip.generateAsync({ type: 'blob' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `${group.id}-icons.zip`
      document.body.appendChild(a)
      a.click()
      a.remove()
      exportMade('icons.zip')
      setTimeout(() => URL.revokeObjectURL(url), 1000)
    } catch {
      setExportProblem(EXPORT_FAILED)
    } finally {
      setBusy(false)
    }
  }

  // Saving needs an account (projects belong to one), so the ask comes here and not before.
  const openSavePicker = async () => {
    if (busy) return
    if (!user && !(await requireLogin('save these icons', { free: true, signup: true }))) return
    setBusy(true)
    setSaveFailed(false)
    try {
      if (icons.some((ref) => !glyphFor(ref))) await loadGroupGlyphs(glyphRequestPlan([shownGroup], tier))
      if (icons.some((ref) => !glyphFor(ref))) { setSaveFailed(true); return }
      setPicking(true)
    } finally {
      setBusy(false)
    }
  }
  // The per-project cap is read from the stored list inside saveGroupIcons, not from this page.
  const saveIntoProject = (projectId) => {
    const entries = icons.map((ref) => ({ ref, svg: groupIconSvg(glyphFor(ref), { color, stroke }) }))
    return saveGroupIcons(entries, { projectId, isPro, limit: customLimit, color, stroke })
  }
  const addExtra = (ref) => onExtras((list) => (list.includes(ref) ? list : [...list, ref]))
  const removeExtra = (ref) => onExtras((list) => list.filter((r) => r !== ref))

  const head = (
    <div className="igp-head">
      <BackLink />
      <h2 className="igp-title">{group.label}</h2>
      <p className="igp-meta">{groupCount(group)} icons · {packNames(group)}</p>
    </div>
  )

  if (need && asking) {
    return (
      <div className="igp-view" data-group={group.id} aria-busy="true">
        {head}
        <ProLibraryStatus library={OPENING} noun="icon group" />
      </div>
    )
  }

  if (need) {
    const lockedCopy = GALLERY_GATE_COPY.iconGroups.locked
    return (
      <div className="igp-view" data-group={group.id} data-locked="true">
        {head}
        {/* Neutral glyph rows: nothing of the group's own icons is fetched. */}
        {need === 'paid' ? (
          <GalleryEndGate
            kind="pro"
            id="igp-gate-h"
            level={3}
            heading={lockedCopy.pro.heading(group.label)}
            body={lockedCopy.pro.body(groupCount(group), packNames(group))}
            primary={{ label: lockedCopy.pro.action, to: '/plans', onClick: () => reportUpgradeGate('icon-group-locked-view') }}
            fade={<GateFadeCards shape="glyph" count={24} min={92} />}
          />
        ) : (
          <GalleryEndGate
            kind="anon"
            id="igp-gate-h"
            level={3}
            heading={lockedCopy.free.heading(group.label)}
            body={lockedCopy.free.body(groupCount(group), packNames(group))}
            primary={{ label: lockedCopy.free.action, onClick: () => requireLogin('open this icon group') }}
            secondary={{ label: lockedCopy.free.secondary, to: '/plans' }}
            fade={<GateFadeCards shape="glyph" count={24} min={92} />}
          />
        )}
      </div>
    )
  }

  // A Pro group whose icon list has not arrived from the library yet.
  if (!group.icons) {
    return (
      <div className="igp-view" data-group={group.id} aria-busy="true">
        {head}
        <ProLibraryStatus library={pro} noun="icon groups" />
      </div>
    )
  }

  return (
    <div className="igp-view" data-group={group.id}>
      {head}
      <div className="igp-toolbar" role="toolbar" aria-label="Group settings">
        <ColorPickerPop
          value={color || '#1a1a1a'}
          onChange={setColor}
          ariaLabel="Group colour"
          swatches={projectColours.length ? projectColours : undefined}
          swatchesLabel={projectColours.length ? 'Project colours' : undefined}
          triggerClassName="igp-colour"
          triggerChildren={(
            <>
              <span className={`igp-colour-chip${color ? '' : ' is-ink'}`} style={color ? { background: color } : undefined} aria-hidden="true" />
              <span className="igp-label">Colour</span>
            </>
          )}
        />
        {strokable && (
          <div className="igp-stroke" role="group" aria-label="Stroke weight">
            <span className="igp-label igp-stroke-lab" aria-hidden="true">Stroke, px</span>
            {GROUP_STROKES.map((w) => (
              <button
                key={w}
                type="button"
                className="igp-stroke-btn"
                aria-pressed={stroke === w}
                aria-label={`${w}px stroke`}
                onClick={() => setStroke(w)}
              >
                {w}
              </button>
            ))}
          </div>
        )}
        <button
          type="button"
          className="lib-btn lib-btn--primary igp-export"
          onClick={exportGroup}
          disabled={busy || !ready}
          aria-label={user || authLoading ? 'Export group' : 'Export group, needs a free account'}
          title={user || authLoading ? undefined : 'Export group · Free account'}
        >
          <DownloadGlyph />
          <span className="igp-label">Export group</span>
        </button>
      </div>

      <div className="igp-actions">
        <button type="button" className="lib-btn igp-act" onClick={openSavePicker} disabled={!ready} data-testid="group-save-project">
          <SaveGlyph />
          <span>Save to project</span>
        </button>
        <button
          type="button"
          className="lib-btn igp-act"
          ref={findToggle}
          aria-expanded={findOpen}
          aria-controls="igp-find"
          onClick={() => setFindOpen((open) => !open)}
          data-testid="group-find-toggle"
        >
          <FindGlyph />
          <span>Something missing?</span>
        </button>
      </div>

      {findOpen && (
        <GroupFind
          id="igp-find"
          tier={tier}
          owned={owned}
          added={extras}
          onAdd={addExtra}
          onRemove={removeExtra}
          onClear={() => onExtras([])}
          onEscape={closeFind}
        />
      )}

      {failed && <Refused onRetry={retry} />}
      {saveFailed && <Refused onRetry={openSavePicker} />}
      {exportProblem && <Refused message={exportProblem} onRetry={exportGroup} />}

      <div className="ig igp-grid" aria-busy={!ready}>
        {icons.map((ref) => {
          const { name } = parseIconRef(ref)
          return (
            <button key={ref} type="button" className="ic" aria-label={`Copy ${name} SVG`} onClick={() => copyIcon(ref)}>
              <Glyph iconRef={ref} color={color} stroke={stroke} />
              <span className="igp-icon-name" title={iconLabel(name)}>{labelOf.get(name) ?? iconLabel(name)}</span>
            </button>
          )
        })}
      </div>

      {picking && (
        <GroupSavePicker count={icons.length} onSave={saveIntoProject} onClose={() => setPicking(false)} />
      )}
    </div>
  )
}

const NO_ROWS = []

export default function IconGroups({ onCopy, onCredits }) {
  const { isPro, planKnown } = useSubscription()
  const { user, loading: authLoading } = useAuth()
  const tier = viewerTier({ user, isPro, resolving: authLoading })
  // Until sign-in and the account's plan answer, a Pro member reads as signed out or Free, so nothing offers them Pro yet.
  const asking = authLoading || (!!user && !planKnown)
  const [params] = useSearchParams()
  // Pro groups ship as stubs; a Pro account's lists come from the library.
  const pro = useProLibrary('icongroups')
  const groups = useMemo(() => withProIcons(pro.items), [pro.items])
  const param = params.get('group')
  const group = groups.find((g) => g.id === param) || null
  // Icons added from the library (GroupFind), per group, for this visit only.
  const [extrasById, setExtrasById] = useState({})
  const extras = (group && extrasById[group.id]) || NO_ROWS
  const groupId = group?.id
  const setExtras = useCallback((next) => {
    setExtrasById((all) => ({ ...all, [groupId]: typeof next === 'function' ? next(all[groupId] || NO_ROWS) : next }))
  }, [groupId])
  // The licences of the sets in an open group, and of any icon added to it, reported to the footer's
  // notice. The index and a locked group show no glyphs to credit.
  const rows = useMemo(
    () => (group && !groupNeeds(group, tier)
      ? creditRows(groupPacks(group.icons ? { ...group, icons: [...group.icons, ...extras] } : group))
      : NO_ROWS),
    [group, tier, extras],
  )
  useEffect(() => { onCredits?.(rows) }, [onCredits, rows])
  return (
    <div className="igp-page">
      {group
        ? <GroupView key={group.id} group={group} tier={tier} asking={asking} pro={pro} onCopy={onCopy} extras={extras} onExtras={setExtras} />
        : <GroupIndex groups={groups} tier={tier} asking={asking} pro={pro} />}
    </div>
  )
}
