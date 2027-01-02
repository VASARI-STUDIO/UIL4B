import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useParams } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'
import { useLoginPrompt } from '../contexts/LoginPromptContext'
import useCommunityHub from '../components/community/useCommunityHub'
import ShareDialogs from '../components/community/ShareDialogs'
import IconSubmissionPreview from '../components/discover/IconSubmissionPreview'
import { PieceGrid } from '../components/community/pieceUi'
import { usePageTitle, usePieceActions, useTileMenu } from '../components/community/pieceActions'
import { MakerMark } from './CommunityPiece'
import { isInspiration, makerByHandle, piecesBy } from '../data/communityShowcase'
import { gradientCss } from '../data/gradientGallery'
import { PAGE_TITLES } from '../data/routeMetaMap'
import useTryAgain from '../hooks/useTryAgain'
import { UPLOADS_OPEN } from '../config/communityUploads'
import '../styles/pages/community.css'

const HEX = /^#[0-9a-fA-F]{6}$/
const TABS = [{ id: 'made', label: 'Made' }, { id: 'inspiration', label: 'Inspiration' }]
const KIND_WORD = { icon: 'Icon', design: 'Design', palette: 'Palette', gradient: 'Gradient', image: 'Image' }

const dateOf = (iso) => {
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString('en-AU', { day: 'numeric', month: 'short', year: 'numeric' })
}

const BackLink = () => (
  <Link to="/community" className="cm-back">
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m15 6-6 6 6 6" /></svg>
    Community
  </Link>
)

function Tabs({ value, onChange, counts }) {
  const refs = useRef({})
  const onKey = (e) => {
    const i = TABS.findIndex((t) => t.id === value)
    const next = e.key === 'ArrowRight' ? TABS[(i + 1) % TABS.length] : e.key === 'ArrowLeft' ? TABS[(i + TABS.length - 1) % TABS.length] : null
    if (!next) return
    e.preventDefault()
    onChange(next.id)
    refs.current[next.id]?.focus()
  }
  return (
    <div className="cm-tabs" role="tablist" aria-label="Profile sections" onKeyDown={onKey}>
      {TABS.map((t) => (
        <button
          key={t.id}
          type="button"
          role="tab"
          id={`cm-tab-${t.id}`}
          aria-selected={t.id === value}
          aria-controls="cm-tabpanel"
          tabIndex={t.id === value ? 0 : -1}
          ref={(el) => { refs.current[t.id] = el }}
          onClick={() => onChange(t.id)}
        >
          {t.label}
          {counts && <span className="cm-tab-n">{counts[t.id]}</span>}
        </button>
      ))}
    </div>
  )
}

function Thumb({ row }) {
  if (row.kind === 'icon') {
    return <span className="cm-thumb"><IconSubmissionPreview svg={row.svg} name={row.name} size={28} /></span>
  }
  if (row.kind === 'gradient') {
    const stops = (row.stops || []).filter((st) => HEX.test(st?.color) && Number.isFinite(Number(st?.position)))
      .map((st) => ({ color: st.color, position: Number(st.position) }))
    if (stops.length >= 2) {
      return <span className="cm-thumb cm-thumb-grad" aria-hidden="true" style={{ background: gradientCss(row.type, Number(row.angle) || 0, stops, row.mesh, row.space) }} />
    }
  }
  if (row.kind === 'palette' && Array.isArray(row.colors)) {
    const colours = row.colors.filter((c) => HEX.test(c)).slice(0, 6)
    if (colours.length > 0) {
      return <span className="cm-thumb cm-thumb-strip" aria-hidden="true">{colours.map((c, i) => <i key={i} style={{ background: c }} />)}</span>
    }
  }
  if (row.kind === 'design' || row.kind === 'palette') {
    const a = HEX.test(row.c1) ? row.c1 : '#1A1A1A'
    const b = HEX.test(row.c2) ? row.c2 : '#E6E4DE'
    return <span className="cm-thumb cm-thumb-strip" aria-hidden="true"><i style={{ background: a }} /><i style={{ background: b }} /></span>
  }
  return (
    <span className="cm-thumb" aria-hidden="true">
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="16" rx="2" /><circle cx="9" cy="10" r="1.6" /><path d="m4 18 5-5 4 4 3-3 4 4" /></svg>
    </span>
  )
}

const LIBRARY_OF = { palette: '/discover/palettes', gradient: '/discover/gradients' }

/**
 * The owner's approved work, with a way to see each piece where it now lives and,
 * when the hub is passed (the owner's own profile), a way to take it down.
 */
function LiveList({ rows, hub = null }) {
  return (
    <ul className="cm-sub-list cm-live-list" aria-label="Approved work">
      {rows.map((row) => (
        <li key={row.id} className="cm-sub cm-live">
          <Thumb row={row} />
          <div className="cm-sub-text">
            <p className="cm-sub-name">{row.name}</p>
            <p className="cm-sub-meta">{[KIND_WORD[row.kind], dateOf(row.createdAt)].filter(Boolean).join(' · ')}</p>
          </div>
          <div className="cm-sub-actions">
            {LIBRARY_OF[row.kind]
              ? <Link className="cm-btn cm-btn-text cm-live-go" to={LIBRARY_OF[row.kind]}>See in library</Link>
              : <span className="cm-sub-status" data-status="Approved">Approved</span>}
            {hub && (
              <button
                type="button" className="cm-btn cm-btn-text" disabled={hub.busyIds.has(row.id)}
                aria-label={`Remove ${row.name}`} onClick={() => hub.withdraw(row)}
              >Remove</button>
            )}
          </div>
        </li>
      ))}
    </ul>
  )
}

function ReadFailed({ onRetry }) {
  const { busy, tries, run } = useTryAgain(onRetry)
  return (
    <div className="cm-empty cm-empty-left" role="alert">
      <p key={tries} className="cm-empty-t">Your submissions didn’t load.</p>
      <div className="cm-row"><button type="button" className="cm-btn cm-btn-tonal" aria-disabled={busy || undefined} onClick={run}>{busy ? 'Trying…' : 'Try again'}</button></div>
    </div>
  )
}

function Submissions({ hub }) {
  const headRef = useRef(null)
  const { hash } = useLocation()
  useEffect(() => {
    if (hash === '#your-submissions') headRef.current?.focus()
  }, [hash])
  const { rows } = hub
  // An empty list means nothing was shared only once every read has answered.
  const read = hub.designsRead && hub.iconsRead && hub.gradientsRead
  // The button goes with the failure; the heading takes its focus.
  const retry = async () => {
    const ok = await hub.retryReads()
    if (ok) headRef.current?.focus()
  }
  // Withdraw goes with its row, so the row beside it takes the focus, in view, or the heading once none is left.
  const withdraw = (row, item) => {
    const beside = item.nextElementSibling || item.previousElementSibling || headRef.current
    hub.withdraw(row)
    beside?.focus({ preventScroll: true })
  }
  return (
    <section className="cm-subs" id="your-submissions" aria-labelledby="cm-subs-h">
      <h2 className="cm-h2" id="cm-subs-h" tabIndex={-1} ref={headRef}>Your submissions</h2>
      {hub.readFailed && <ReadFailed onRetry={retry} />}
      {rows.length === 0 ? (!hub.readFailed && read && (
        <div className="cm-empty cm-empty-left">
          <h3 className="cm-empty-h">{hub.live.length > 0 ? 'Nothing waiting for review' : 'Nothing shared yet'}</h3>
          <p className="cm-empty-t">{UPLOADS_OPEN ? 'Share a project from your dashboard, or upload an image that shaped your work.' : 'Share a project from your dashboard.'}</p>
          <div className="cm-row">
            <button type="button" className="cm-btn cm-btn-ink" onClick={() => hub.ask('pick')}>Share your work</button>
            {UPLOADS_OPEN && <button type="button" className="cm-btn cm-btn-tonal" onClick={() => hub.ask('upload')}>Upload inspiration</button>}
          </div>
        </div>
      )) : (
        <ul className="cm-sub-list">
          {rows.map((row) => {
            const status = hub.statusOf(row)
            const busy = hub.busyIds.has(row.id)
            const retryable = row.kind !== 'image' && row.synced === false && !busy
            return (
              <li key={row.id} className="cm-sub" tabIndex={-1}>
                <Thumb row={row} />
                <div className="cm-sub-text">
                  <p className="cm-sub-name">{row.name}</p>
                  <p className="cm-sub-meta">{[KIND_WORD[row.kind], dateOf(row.createdAt)].filter(Boolean).join(' · ')}</p>
                </div>
                <span className="cm-sub-status" data-status={status}>{status}</span>
                <div className="cm-sub-actions">
                  {retryable && <button type="button" className="cm-btn cm-btn-text" onClick={() => hub.retry(row)}>Retry</button>}
                  <button type="button" className="cm-btn cm-btn-text" disabled={busy} onClick={(e) => withdraw(row, e.currentTarget.closest('li'))}>Withdraw</button>
                </div>
              </li>
            )
          })}
        </ul>
      )}
      <p className="cm-note-line">Submissions are saved to your account and queued for review, so they follow you across devices.</p>
    </section>
  )
}

function NotFound({ ownHandle }) {
  const { requireLogin } = useLoginPrompt()
  usePageTitle('Profile not found | UI L4B')
  return (
    <div className="cm-page">
      <BackLink />
      <div className="cm-empty cm-empty-page">
        <h1 className="cm-empty-h">We couldn’t find that profile</h1>
        <p className="cm-empty-t">Only the sample makers have public profiles so far. {ownHandle ? 'Yours is visible to you.' : 'Log in to see your own.'}</p>
        <div className="cm-row">
          <Link to="/community" className="cm-btn cm-btn-ink">Browse the showcase</Link>
          {ownHandle
            ? <Link to={`/u/${ownHandle}`} className="cm-btn cm-btn-tonal">See your profile</Link>
            : <button type="button" className="cm-btn cm-btn-tonal" onClick={() => requireLogin('see your profile')}>Log in</button>}
        </div>
      </div>
    </div>
  )
}

export default function CommunityProfile({ toast }) {
  const { handle = '' } = useParams()
  const hub = useCommunityHub(toast)
  const { profileName } = useAuth()
  const maker = makerByHandle(handle)
  const own = !maker && !!hub.uid && handle === hub.ownHandle
  if (hub.authLoading && !maker) return <div className="cm-page" aria-busy="true" />
  if (!maker && !own) return <NotFound ownHandle={hub.uid ? hub.ownHandle : ''} />
  const person = maker || { handle, name: profileName || `@${handle}`, line: '', mark: 'var(--v3-ink)', on: 'var(--v3-on-ink)' }
  return <Profile key={handle} hub={hub} person={person} own={own} toast={toast} />
}

function Profile({ hub, person, own, toast }) {
  const actions = usePieceActions(toast)
  const tileMenu = useTileMenu(actions)
  const [tab, setTab] = useState('made')
  // A built-in maker's page is served with its own head; keep that title.
  usePageTitle((!own && PAGE_TITLES[`/u/${person.handle}`]) || `${person.name} | UI L4B`)
  const all = own ? [] : piecesBy(person.handle)
  const shown = all.filter((p) => (tab === 'inspiration') === isInspiration(p))
  const counts = { made: all.filter((p) => !isInspiration(p)).length, inspiration: all.filter(isInspiration).length }
  // With no inspiration there is one list, so there is nothing to switch between.
  const tabs = counts.inspiration > 0
  // Everything sent from this account: rows hold what is waiting, live what is approved.
  const rowIds = new Set(hub.rows.map((r) => r.id))
  const n = hub.rows.length + hub.live.filter((r) => !rowIds.has(r.id)).length

  return (
    <div className="cm-page cm-profile">
      <BackLink />
      <header className="cm-p-head">
        <MakerMark maker={person} size={72} />
        <div className="cm-p-copy">
          <h1 className="cm-h1 cm-p-h1">{person.name}</h1>
          {person.line && <p className="cm-lead">{person.line}</p>}
          <p className="cm-sample-line">{own ? [`@${person.handle}`, !hub.readFailed && `${n} ${n === 1 ? 'submission' : 'submissions'}`].filter(Boolean).join(' · ') : 'Sample kit'}</p>
        </div>
        {own && <Link to="/settings" className="cm-btn cm-btn-tonal cm-p-edit">Edit profile</Link>}
      </header>

      {tabs && <Tabs value={tab} onChange={setTab} counts={own ? null : counts} />}
      <div id="cm-tabpanel" className="cm-tabpanel" {...(tabs && { role: 'tabpanel', 'aria-labelledby': `cm-tab-${tab}` })}>
        {own && tab === 'made' && hub.live.length > 0 ? (
          <>
            <h2 className={tabs ? 'sr-only' : 'cm-h2'}>Made</h2>
            <LiveList rows={hub.live} hub={hub} />
          </>
        ) : own && tab === 'made' && hub.readFailed ? (
          null // Your submissions, below, says so once
        ) : shown.length > 0 ? (
          <div className="cm-swap" key={tab}>
            <h2 className="sr-only">{tab === 'made' ? 'Made' : 'Inspiration'}</h2>
            <PieceGrid pieces={shown} actions={actions} tileMenu={tileMenu} showMaker={false} label={tab === 'made' ? 'Made' : 'Inspiration'} />
          </div>
        ) : (
          <div className="cm-empty cm-empty-left">
            <h2 className="cm-empty-h">{tab === 'made' ? 'Nothing made here yet' : 'No inspiration here yet'}</h2>
            <p className="cm-empty-t">{own ? 'Work a reviewer approves shows here, and approved palettes and gradients join the libraries. What is still waiting is under Your submissions below.' : 'UI L4B has nothing in this section.'}</p>
          </div>
        )}
      </div>
      {tileMenu.menu}

      {own && <Submissions hub={hub} />}
      <ShareDialogs hub={hub} />
    </div>
  )
}
