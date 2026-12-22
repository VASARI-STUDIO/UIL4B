import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useAuth } from '../../contexts/AuthContext'
import { useSubscription } from '../../contexts/SubscriptionContext'
import useMediaQuery from '../../hooks/useMediaQuery'
import useSettled from '../../hooks/useSettled'
import { KIT_MENU } from '../../config/exportKitMenu'
import { FREE_KIT } from '../../data/exportThemes'
import { themeForFile, themedFileIsPro } from '../../config/exportThemePicker'
import { brandOf, syncPreviewOwner } from './exportPreviewClient'
import useLivePage from './useLivePage'
import { fileLine } from '../../utils/kitEdits/editorModel.js'
import useKitEdits, { preloadKitEdits } from '../../utils/kitEdits/useKitEdits'
import { LIMIT_LINE, failureMessage } from '../../utils/exportRefusal'
import KitRail from './KitRail'
import KitStage, { ICON } from './KitStage'
import EditRail, { EditHeader } from './kitEditor/EditRail'
import EditStage from './kitEditor/EditStage'
import EditFoot from './kitEditor/EditFoot'
import useEditor from './kitEditor/useEditor'
import useColourEdit from './kitEditor/useColourEdit'
import ColourSave from './kitEditor/ColourSave'
import useKeyboardOpen from './kitEditor/useKeyboardOpen'
import ExportSignIn from './ExportSignIn'
import '../../styles/pages/export-kit-menu.css'
import '../../styles/pages/export-kit-edit.css'

// The Export menu: the guidelines in the four kits. A rail of choices (kit, shape, file) and a dark stage that draws the pages. The
// dialog (ExportDialog) owns the account, the runner and the way to the other files; this owns what is picked and what is drawn.
// Every plan sees every kit's sample pages; "Your brand" is drawn live for the free kit on any plan and for every kit on Pro.

const ONE_PAGE_SIZE = { '16x9': '16x9', 'a4-portrait': 'a4-portrait' }

const Icon = ({ d }) => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>
)

const useOnline = () => {
  const [on, setOn] = useState(() => (typeof navigator === 'undefined' ? true : navigator.onLine !== false))
  useEffect(() => {
    const up = () => setOn(true)
    const down = () => setOn(false)
    window.addEventListener('online', up)
    window.addEventListener('offline', down)
    return () => { window.removeEventListener('online', up); window.removeEventListener('offline', down) }
  }, [])
  return on
}

export default function ExportKitMenu({ dialogRef, titleId, runner, design, name, project, kitId, onKit, signingIn, onSignIn, primaryRef, onRun, onClose, onStop }) {
  const { isPro, planKnown } = useSubscription()
  const { user } = useAuth()
  const phone = !useMediaQuery('(min-width: 768px)')
  const wide = useMediaQuery('(min-width: 1024px)')
  const online = useOnline()
  const checking = planKnown === false
  syncPreviewOwner(user?.uid, isPro)

  const kit = KIT_MENU.find((k) => k.id === kitId) || KIT_MENU[0]
  const [own, setOwn] = useState(true)
  const [shape, setShape] = useState('16x9')
  const [file, setFile] = useState('PDF')
  const [one, setOne] = useState(0)
  const [device, setDevice] = useState('desk')
  const [view, setView] = useState('')
  // Set by the rail's "Edit words and pages"; the editor that reads it comes next. Until then the entry opens the content view as before.
  const [kitEditing, setKitEditing] = useState(false)
  const { store, version, kitEdits } = useKitEdits(project?.id == null ? null : String(project.id), kit.id, user?.uid)
  const editorOn = kitEditing && view === 'edit'
  const web = shape === 'web'
  const bookShape = ONE_PAGE_SIZE[shape] || '16x9'
  const fileId = web ? 'guidelines-html' : file === 'PNG' ? 'guidelines-png' : 'guidelines'

  // Pro kits are drawn in your own brand for Pro only; a plan without it sees the sample, and the foot says why.
  const locked = !checking && !isPro && themedFileIsPro('guidelines', kit.id)
  const blocked = locked || runner.isRefused(fileId, kit.id)
  const canLive = !blocked
  // The preview redraws once typing in Edit content has paused, not on every key.
  const typed = useMemo(() => brandOf(design, name), [design, name])
  const brand = useSettled(typed)
  // The live answers: the book (its page count and ids are the customer's real ones) and the website. Only asked for when the person
  // sees their own brand and the plan may.
  const wantLive = (own || editorOn) && canLive && Boolean(user) && online
  // In Edit mode the page redraws once typing has paused; the words themselves show at once (the stage echoes them to the frame).
  const settledEdits = useSettled(kitEdits, 400)
  const sameKit = (a, b) => (a?.kit ?? kit.id) === (b?.kit ?? kit.id)
  const liveEdits = editorOn && sameKit(settledEdits, kitEdits) ? settledEdits : kitEdits
  const live = useLivePage({ enabled: wantLive && !web, theme: kit.id, page: 'guideBook', brand, size: bookShape, kitEdits: liveEdits })
  const site = useLivePage({ enabled: wantLive && web, theme: kit.id, page: 'guideSite', brand, kitEdits: liveEdits })
  const liveOk = wantLive && !web && live.status === 'ok' && Boolean(live.count)
  const ed = useEditor({ kit, store, version, active: editorOn, live, liveOk, settled: liveEdits === kitEdits, wantLive: wantLive && !web, own: canLive && Boolean(user) && !web, ownName: typed.name, kitEdits, size: bookShape, design })
  const colours = useColourEdit({ design, name, project, ed, store, runner, refused: runner.isRefused('guidelines-png', kit.id) })
  // Phone: while the keyboard is open the foot steps aside and the window shrinks to what is left, so the field stays in view.
  const kb = useKeyboardOpen(editorOn && phone)
  useEffect(() => {
    const el = document.activeElement
    if (kb.open && el && el.classList?.contains('xk-fi')) el.scrollIntoView({ block: 'nearest' })
  }, [kb.open, kb.height])
  const editedKits = useMemo(
    // eslint-disable-next-line react-hooks/exhaustive-deps
    () => KIT_MENU.filter((k) => store.editsToSend(k.id)).map((k) => k.id), [store, version])
  // The page count is shown once the server has drawn the book; before that, and when it can't, nothing is claimed.
  const pages = !web && live.status === 'ok' && live.count ? live.count : 0

  // One page and Edit content take Escape first; the dialog asks `onStop` before it closes.
  useEffect(() => {
    onStop(one || view ? () => { if (one) setOne(0); else { setView(''); setKitEditing(false) } } : null)
    return () => onStop(null)
  }, [one, view, onStop])

  // Picking a locked kit moves focus to the prompt in the foot, as the prototype does.
  const first = useRef(true)
  useEffect(() => {
    if (first.current) { first.current = false; return }
    if (locked) document.getElementById('xk-gate-h')?.focus({ preventScroll: true })
  }, [locked, kit.id])

  // Focus on a view change: into the new view's heading, and back to the control the person came from when they leave it. The control
  // is remembered when a view opens (a page button is found again by its number, as the wall is drawn afresh).
  const opener = useRef(null)
  const remember = () => {
    const el = document.activeElement
    opener.current = !el || el === document.body ? null : el.dataset?.n ? `.xk-pg[data-n="${el.dataset.n}"]` : el
  }
  const openOne = useCallback((n) => { if (n && !one) remember(); setOne(n) }, [one])
  const openView = useCallback((v) => { if (v && !view) remember(); setView(v) }, [view])
  const viewKey = one ? 'one' : view
  const prevKey = useRef(viewKey)
  useEffect(() => {
    const prev = prevKey.current
    prevKey.current = viewKey
    if (prev === viewKey) return undefined
    const raf = requestAnimationFrame(() => {
      const root = dialogRef.current
      if (!root) return
      const o = opener.current
      const back = !viewKey || prev === 'one'
      let to
      if (back) {
        opener.current = null
        to = typeof o === 'string' ? root.querySelector(o) : o?.isConnected ? o : null
        to = to || root.querySelector(prev === 'edit' ? '.xk-edit' : prev === 'all' ? '.xk-seeall' : '.xk-seg[aria-label="View"] button')
      } else {
        to = viewKey === 'edit' ? root.querySelector('#xk-edit-h') || root.querySelector('.xk-title') : viewKey === 'one' ? root.querySelector('#xk-one-t') : root.querySelector('.xk-title')
      }
      ;(to || root).focus({ preventScroll: true })
    })
    return () => cancelAnimationFrame(raf)
  }, [viewKey, dialogRef])

  const pickKit = (id) => { if (runner.busy || signingIn) return; runner.reset(); setOne(0); onKit(id) }
  const pickShape = (id) => { runner.reset(); setOne(0); setShape(id) }
  const pickFile = (id) => { runner.reset(); setFile(id) }
  const pickOwn = (v) => {
    setOwn(v)
    if (v && locked) document.getElementById('xk-gate-h')?.focus({ preventScroll: true })
  }

  // ── the foot
  const { busy, done, error, notice, retryIn } = runner
  const doneInfo = done && typeof done === 'object' ? done : null
  const savedFile = doneInfo?.file || doneInfo?.filename || ''
  const isPdf = !web && file === 'PDF'
  const counted = !web && file === 'PNG'
  const shownPages = editorOn && ed.ready && ed.shape === 'project' ? ed.counts.total : pages
  const changed = editorOn ? `· ${fileLine(ed.changedPages, colours.unsaved, Object.keys(ed.edits.text).length > 0)}` : ''
  const what = web ? 'website' : `${shape === 'a4-portrait' ? 'A4 tall' : '16:9'} ${file}${shownPages ? `, ${shownPages} ${shownPages === 1 ? 'page' : 'pages'}` : ''}`
  let label = web ? 'Export website' : `Export ${file}`
  let msg = ''
  let tone = ''
  let disabled = false
  if (busy) { label = 'Exporting'; disabled = true; msg = counted ? 'Drawing your pages…' : isPdf ? 'Drawing your pages. A print window opens when they’re ready.' : 'Making your file…' }
  else if (checking) { label = 'Checking your plan…'; disabled = true }
  else if (retryIn > 0) { label = `Try again in ${retryIn >= 60 ? `${Math.floor(retryIn / 60)}:${String(retryIn % 60).padStart(2, '0')}` : `${retryIn}s`}`; disabled = true; msg = error || LIMIT_LINE; tone = 'err' }
  else if (blocked) label = 'Upgrade to Pro'
  else if (error) { label = 'Try again'; tone = 'err'; msg = failureMessage(error, web) }
  else if (done) { label = 'Done'; tone = 'ok'; msg = notice ? `${notice.lead} ${notice.detail}` : doneInfo?.opened ? 'The print window is open. Choose Save as PDF, then Save.' : savedFile ? `${savedFile} is in your downloads.` : 'Your file is in your downloads.' }
  else if (!online) { disabled = true; msg = 'Export comes back when you’re connected.' }
  else if (!user) { label = 'Log in to export'; msg = 'Log in to download Toolbook. It’s free.' }
  else if (!isPro) msg = 'Free, with a small “Made with UI L4B” line.'
  if (!busy && !done && !error && notice) msg = `${notice.lead} ${notice.detail}`

  const go = () => { if (disabled) return; onRun(fileId, kit.id, blocked, web ? undefined : shape) }

  const showGate = blocked && !busy && !done
  const sub = phone && Boolean(view || one)
  const full = phone && Boolean(one || view === 'all')
  const fullTitle = one || view === 'all' ? `${kit.name}${pages ? `, ${pages} pages` : ''}` : 'Edit content'
  const editing = view === 'edit'

  // The stage comes last in the page for a keyboard (after the choices and the Export button) and first for a phone's eye.
  const stageEl = editorOn ? (
    <EditStage stale={liveEdits !== kitEdits} kit={kit} ed={ed} live={live} liveOk={liveOk} shape={bookShape} locked={locked} signedIn={Boolean(user)} offline={!online} phone={phone} onClose={onClose} design={design} />
  ) : (
      <KitStage
        kit={kit}
        own={own}
        canLive={canLive}
        signedIn={Boolean(user)}
        live={live}
        site={site}
        wantLive={wantLive}
        shape={bookShape}
        web={web}
        one={one}
        setOne={openOne}
        device={device}
        setDevice={setDevice}
        setOwn={pickOwn}
        phone={phone}
        wide={wide}
        view={view}
        setView={openView}
        offline={!online}
        onClose={onClose}
        full={full}
      />
  )

  return (
    <div
      className="xk"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      tabIndex={-1}
      ref={dialogRef}
      data-phone={phone ? '' : undefined}
      data-full={full ? '' : undefined}
      data-kit-editing={kitEditing && editing ? '' : undefined}
      data-kb={kb.open ? '' : undefined}
      style={kb.open ? { '--xk-vvh': `${kb.height}px` } : undefined}
    >
      <div className="xk-b">
        {editorOn ? <EditHeader titleId={titleId} kitName={kit.name} ed={ed} onBack={() => { setKitEditing(false); setView('') }} /> : (
        <header className={`xk-hd ${sub ? 'sub' : ''}`}>
          {sub && (
            <button type="button" className="xk-ib" aria-label="Back" onClick={() => (one ? setOne(0) : setView(''))}><Icon d={ICON.l} /></button>
          )}
          <h2 className="xd-title xk-title" id={titleId} tabIndex={-1}>{sub ? fullTitle : 'Export your brand'}</h2>
          {phone && !sub && <button type="button" className="xk-ib" aria-label="Close" aria-disabled={busy || undefined} onClick={onClose}><Icon d={ICON.x} /></button>}
        </header>)}
        <div className="xk-mid" data-signin={signingIn ? '' : undefined}>
          {phone && stageEl}
          {!full && (
            <section className="xk-pk" aria-label="Export options" inert={busy ? '' : undefined}>
              {editorOn ? <EditRail kit={kit} ed={ed} shape={bookShape} colours={colours} onRetry={live.status === 'unavailable' ? live.retry : undefined} /> : (
              <KitRail
                kitId={kit.id}
                onKit={pickKit}
                isPro={isPro}
                loading={checking}
                checking={checking}
                shape={shape}
                setShape={pickShape}
                web={web}
                file={file}
                setFile={pickFile}
                onEdit={() => { setKitEditing(true); openView('edit') }}
                onEditIntent={() => preloadKitEdits(kit.id)}
                edited={editedKits}
              />)}
            </section>
          )}
        </div>
        {!full && (
          <footer className="xk-ft">
            {busy && <div className="xk-bar"><span /></div>}
            {signingIn ? (
              <div className="xd-dock xd-dock--signin"><ExportSignIn onDone={onSignIn} /></div>
            ) : (
              <>
                {editorOn && <ColourSave colours={colours} />}
                {editorOn && <EditFoot kit={kit} store={store} online={online} projectName={project?.name} />}
                {showGate ? (
                  <section className="xk-gate" aria-labelledby="xk-gate-h">
                    <div>
                      <h2 id="xk-gate-h" tabIndex={-1}>{kit.name} is part of Pro</h2>
                      <p>Every page, drawn with your brand, with no credit line.</p>
                    </div>
                    <dl>
                      <dt>Free</dt><dd>Toolbook in full, with a small “Made with UI L4B” line.</dd>
                      <dt>Pro</dt><dd>All four kits, with no credit line.</dd>
                    </dl>
                  </section>
                ) : (
                  <div className="xk-tx">
                    <p className="xk-fileline"><b>{kit.name}</b>, {what}{changed && <> <span className="xk-nw">{changed}</span></>}</p>
                    {msg && <p className={`xk-msg ${tone}`} role={tone === 'err' ? 'alert' : 'status'} aria-live="polite">{tone === 'ok' && <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7" /></svg>}<span>{msg}</span></p>}
                  </div>
                )}
                <div className="xk-btns">
                  {showGate && kit.id !== FREE_KIT && <button type="button" className="xk-quiet" onClick={() => pickKit(themeForFile('guidelines', FREE_KIT))}>Use Toolbook instead</button>}
                  {!showGate && error && !web && !busy && <button type="button" className="xk-quiet" onClick={() => { runner.reset(); pickShape('web'); }}>Export the website instead</button>}
                  {!showGate && done && !busy && <button type="button" className="xk-quiet" onClick={() => runner.reset()}>Export another file</button>}
                  {showGate
                    ? <button type="button" className="xk-primary" ref={primaryRef} onClick={go}>Upgrade to Pro</button>
                    : <button type="button" className="xk-primary" ref={primaryRef} aria-disabled={disabled || undefined} aria-busy={busy || undefined} onClick={go}>{label}</button>}
                </div>
              </>
            )}
          </footer>
        )}
        {!phone && stageEl}
      </div>
    </div>
  )
}
