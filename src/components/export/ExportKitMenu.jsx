import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useAuth } from '../../contexts/AuthContext'
import { useSubscription } from '../../contexts/SubscriptionContext'
import useMediaQuery from '../../hooks/useMediaQuery'
import useAfter from '../../hooks/useAfter'
import useSettled from '../../hooks/useSettled'
import useLargeText from '../../hooks/useLargeText'
import { KIT_MENU } from '../../config/exportKitMenu'
import { FREE_KIT } from '../../data/exportThemes'
import { themeForFile, themedFileIsPro } from '../../config/exportThemePicker'
import { brandOf, syncPreviewOwner } from './exportPreviewClient'
import useLivePage from './useLivePage'
import useKitEdits, { preloadKitEdits } from '../../utils/kitEdits/useKitEdits'
import useColourPage from './useColourPage'
import { kitPageFor } from '../../config/kitToolPages'
import PaletteExport from './PaletteExport'
import { useExport } from '../../contexts/ExportContext'
import { FAILED_LINE, LIMIT_LINE, SLOW_AFTER_MS, SLOW_LINE, failureMessage } from '../../utils/exportRefusal'
import KitRail, { PEN } from './KitRail'
import KitStage, { ICON, pagesLine } from './KitStage'
import EditRail, { EditHeader } from './kitEditor/EditRail'
import EditStage from './kitEditor/EditStage'
import EditExportFoot from './kitEditor/EditExportFoot'
import useEditor from './kitEditor/useEditor'
import useColourEdit from './kitEditor/useColourEdit'
import useKeyboardOpen from './kitEditor/useKeyboardOpen'
import ExportSignIn from './ExportSignIn'
import '../../styles/pages/export-kit-menu.css'
import '../../styles/pages/export-kit-edit.css'

// The Export menu: the guidelines in the four kits. A rail of choices (kit, shape, file) and a light wall that draws the pages. The
// dialog (ExportDialog) owns the account, the runner and the way to the other files; this owns what is picked and what is drawn.
// Every plan sees every kit's sample pages; "Your brand" is drawn live for the free kit on any plan and for every kit on Pro.

const DRAWING = 'Drawing your pages…'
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

export default function ExportKitMenu({ dialogRef, titleId, runner, design, name, project, kitId, onKit, signingIn, onSignIn, askToSignIn, primaryRef, onRun, onClose, onStop, onRenameState }) {
  const { isPro, planKnown } = useSubscription()
  const { user } = useAuth()
  const phone = !useMediaQuery('(min-width: 768px)')
  const desk = useMediaQuery('(min-width: 1024px)')
  const upright = useMediaQuery('(orientation: portrait)')
  const online = useOnline()
  const probeRef = useRef(null)
  const large = useLargeText(probeRef)
  const checking = planKnown === false
  syncPreviewOwner(user?.uid, isPro)

  const kit = KIT_MENU.find((k) => k.id === kitId) || KIT_MENU[0]
  const [own, setOwn] = useState(true)
  const [shape, setShape] = useState('16x9')
  const [file, setFile] = useState('PDF') // 'PDF' (the book), 'PNG' (page images) or 'web'
  const [one, setOne] = useState(0)
  const [tries, setTries] = useState(0) // how often the sample pictures were asked for again
  const [device, setDevice] = useState('desk')
  const [view, setView] = useState('')
  // "This palette" is offered where the palette builder has handed its live board over, with the CSS it copies itself.
  const { exportActions } = useExport()
  const css = !project && exportActions?.path === '/create/palette' ? exportActions.css || '' : ''
  const [tab, setTab] = useState('kit')
  const [toolRun, setToolRun] = useState('')
  // Offline, a shape that was never drawn can't be: the pages already on show stay.
  const [drawnShape, setDrawnShape] = useState(ONE_PAGE_SIZE[shape])
  if (online && drawnShape !== ONE_PAGE_SIZE[shape]) setDrawnShape(ONE_PAGE_SIZE[shape])
  const [toolZoom, setToolZoom] = useState(false)
  const [askedFor, setAskedFor] = useState('')
  const tool = tab === 'tool' && Boolean(css)
  // Set by "Edit words and pages": the content view is then the kit editor.
  const [kitEditing, setKitEditing] = useState(false)
  const { store, version, kitEdits } = useKitEdits(project?.id == null ? null : String(project.id), kit.id, user?.uid)
  const editorOn = kitEditing && view === 'edit' && !tool
  const toolBig = tool && toolZoom && !desk
  const web = file === 'web'
  const bookShape = ONE_PAGE_SIZE[shape] || '16x9'
  const fileId = web ? 'guidelines-html' : file === 'PNG' ? 'guidelines-png' : 'guidelines'

  // The shape on show: offline, the last one drawn, so the person's own pages stay up with it.
  const seenShape = online ? bookShape : drawnShape

  // Pro kits are drawn in your own brand for Pro only; a plan without it sees the sample, and the foot says why.
  const locked = !checking && !isPro && themedFileIsPro('guidelines', kit.id)
  const blocked = locked || runner.isRefused(fileId, kit.id)
  const canLive = !blocked
  // The preview redraws once typing in Edit content has paused, not on every key.
  const typed = useMemo(() => brandOf(design, name), [design, name])
  const brand = useSettled(typed)
  // The live answers: the book (its page count and ids are the customer's real ones) and the website. Only asked for when the person
  // sees their own brand and the plan may.
  const wantLive = (own || editorOn) && canLive && Boolean(user)
  // In the kit editor the page redraws once typing has paused; the words themselves show at once (the stage echoes them to the frame).
  const settledEdits = useSettled(kitEdits, 400)
  const sameKit = (x, y) => (x?.kit ?? kit.id) === (y?.kit ?? kit.id)
  const liveEdits = editorOn && sameKit(settledEdits, kitEdits) ? settledEdits : kitEdits
  const live = useLivePage({ enabled: wantLive && !web, theme: kit.id, page: 'guideBook', brand, size: seenShape, kitEdits: liveEdits, offline: !online })
  const site = useLivePage({ enabled: wantLive && web, theme: kit.id, page: 'guideSite', brand, kitEdits: liveEdits, offline: !online })
  const liveOk = wantLive && !web && live.status === 'ok' && Boolean(live.count)
  const ed = useEditor({ kit, store, version, active: editorOn, live, liveOk, settled: liveEdits === kitEdits, wantLive: wantLive && !web, own: canLive && Boolean(user) && !web, ownName: typed.name, kitEdits, size: seenShape, design, owner: user?.uid || '' })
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
  // Signed out, the free kit still shows the person's own colour page: the same no-login picture "This palette" shows. Asked for only
  // when they came with a palette of their own, and never for a Pro kit.
  const owner = `${user?.uid || ''}:${isPro}`
  const colourNo = kit.sample.names.indexOf(kit.own.names[kitPageFor('palette', kit.id)]) + 1
  const maybeMine = !user && canLive && kit.id === FREE_KIT && Boolean(css) && !exportActions?.untouched && !web
  const colour = useColourPage({ kit: kit.id, allowed: maybeMine && online && own && !tool, design, name, owner, page: seenShape === '16x9' ? undefined : seenShape })
  // Offline, a page that was already drawn stays; one that wasn't can't be asked for.
  const canMine = maybeMine && (online || Boolean(colour.html))
  const mine = canMine && own && !colour.failed
  // The page count is shown once the server has drawn the book; before that, and when it can't, nothing is claimed.
  const pages = !web && live.status === 'ok' && live.count ? live.count : 0

  const { busy, done, error, notice, retryIn } = runner
  // On a phone or tablet an opened page can be seen bigger still: as tall as the screen, slid sideways.
  const bigPage = !desk && view === 'page' && one > 0

  // One page and Edit content take Escape first; the dialog asks `onStop` before it closes.
  useEffect(() => {
    onStop(one || view ? () => { if (bigPage) setView(''); else if (one) setOne(0); else { setView(''); setKitEditing(false) } } : null)
    return () => onStop(null)
  }, [one, view, bigPage, onStop])

  // Focus on a view change: into the new view's heading, and back to the control the person came from when they leave it. The control
  // is remembered when a view opens (a page button is found again by its number, as the wall is drawn afresh).
  const opener = useRef(null)
  const remember = () => {
    const el = document.activeElement
    opener.current = !el || el === document.body ? null : el.classList.contains('xk-edit-kit') ? '.xk-edit-kit' : el.dataset?.n ? `.xk-pg[data-n="${el.dataset.n}"]` : el
  }
  const openOne = useCallback((n) => { if (n && !one) { remember(); setView('') } setOne(n) }, [one])
  const openView = useCallback((v) => { if (v && v !== 'page' && !view) remember(); setView(v) }, [view])
  const viewKey = editorOn ? 'kit' : bigPage ? 'page' : one ? 'one' : view === 'page' ? '' : view
  const prevKey = useRef(viewKey)
  useEffect(() => {
    const prev = prevKey.current
    prevKey.current = viewKey
    if (prev === viewKey) return undefined
    const raf = requestAnimationFrame(() => {
      const root = dialogRef.current
      if (!root) return
      const o = opener.current
      const back = !viewKey || (prev === 'one' && !bigPage)
      // The All pages / One page switch stays on screen, so it keeps the focus it was pressed with.
      const on = document.activeElement
      if (back && root.contains(on) && on.closest('.xk-seg[aria-label="View"]')) { opener.current = null; return }
      let to
      if (back) {
        opener.current = null
        to = typeof o === 'string' ? root.querySelector(o) : o?.isConnected ? o : null
        to = to || root.querySelector(prev === 'edit' || prev === 'kit' ? '.xk-edit' : '.xk-seeall, .xk-seg[aria-label="View"] button')
      } else {
        to = viewKey === 'edit' ? root.querySelector('#xk-edit-h') || root.querySelector('.xk-title') : viewKey === 'one' ? root.querySelector(prev === 'page' ? '.xk-grow' : '#xk-one-t') : root.querySelector('.xk-title')
      }
      // Out of the kit editor, the button that opened it takes the focus where it is on screen.
      if (back && prev === 'kit') {
        // With a file just made the options are switched off, so its message takes the focus instead.
        const main = () => [...root.querySelectorAll('.xk-edit-kit, #xk-run-h')].find((el) => !el.closest('[inert]'))
        to = main() || to
        // The press that left the editor can still be settling, so look once more.
        setTimeout(() => { if (document.activeElement === document.body) (main() || root).focus() }, 80)
      }
      // Going back in the one-column layout, the page moves to the control too.
      ;(to || root).focus({ preventScroll: !(back && root.hasAttribute('data-large')) })
    })
    return () => cancelAnimationFrame(raf)
  }, [viewKey, bigPage, dialogRef])
  // The large-text layout scrolls as one column, so a new view starts at its top.
  // Back from the log-in, the control that has the focus is brought on screen instead.
  const wasSigningIn = useRef(signingIn)
  useEffect(() => {
    const left = wasSigningIn.current && !signingIn
    wasSigningIn.current = signingIn
    const root = dialogRef.current
    if (!root?.hasAttribute('data-large')) return undefined
    if (!left) { root.querySelector('.xk-b')?.scrollTo(0, 0); return undefined }
    const t = setTimeout(() => { if (root.contains(document.activeElement)) document.activeElement.scrollIntoView({ block: 'nearest' }) }, 60)
    return () => clearTimeout(t)
  }, [viewKey, tab, signingIn, dialogRef])

  const pickKit = (id) => { if (runner.busy || signingIn) return; runner.reset(); setOne(0); onKit(id) }
  const pickTab = (id) => { if (runner.busy || signingIn || id === tab) return; runner.reset(); setOne(0); setView(''); setToolRun(''); setTab(id) }
  const pickShape = (id) => { runner.reset(); setOne(0); setShape(id) }
  const pickFile = (id) => { runner.reset(); setOne(0); setFile(id) }
  // The sample pages stand in when their own didn't draw, so asking for their brand again draws it again.
  const drawn = web ? site : live
  const pickOwn = (v) => {
    if (v && own && wantLive && drawn.retry) { drawn.retry(); return }
    // From an opened sample page, "Your brand" goes to the page that is theirs.
    if (v && own && mine && one && colourNo) { setOne(colourNo); return }
    // Signed out there is no brand to show, so asking for it opens the log-in.
    if (v && canMine && colour.failed) colour.retry()
    if (v && canLive && !user && !canMine) { if (!runner.busy && !signingIn) askToSignIn(); return }
    setOwn(v)
    // A locked kit answers beside the switch: the line about its pages comes forward.
    setAskedFor(v && blocked ? kit.id : '')
    if (v && locked && phone) document.getElementById('xk-gate-h')?.focus({ preventScroll: true })
  }

  // ── the foot
  const slow = useAfter(busy, SLOW_AFTER_MS)
  // The quiet buttons go away when they are used, so focus moves to the button that stays.
  const toPrimary = () => requestAnimationFrame(() => primaryRef.current?.focus({ preventScroll: true }))
  const doneInfo = done && typeof done === 'object' ? done : null
  const savedFile = doneInfo?.file || doneInfo?.filename || ''
  const isPdf = file === 'PDF'
  const noun = web ? 'website' : isPdf ? 'book' : 'page images'
  const wait = retryIn > 0 ? `Try again in ${retryIn >= 60 ? `${Math.floor(retryIn / 60)}:${String(retryIn % 60).padStart(2, '0')}` : `${retryIn}s`}` : ''
  const run = busy ? 'making' : done ? 'done' : error && !blocked ? 'failed' : ''
  let label = web ? 'Download website' : isPdf ? 'Save as PDF' : 'Download images'
  let disabled = false
  let msg = isPro ? 'Every page, in your brand, with no credit line.' : `Free${user ? '' : ' with login'}. Has a “Made with UI\u00a0L4B” credit.`
  // A phone has one line for it all: what the pages on show are, and how to see your own. The log-in names the credit.
  const line = phone && !user && !tool && pagesLine({ web, canLive, mine, one, yoursShown: Boolean(colour.html) && one === colourNo })
  if (line && (mine ? colour.html : web)) msg = `${line}.`
  if (checking) { label = 'Checking your plan…'; disabled = true; msg = '' }
  else if (blocked) label = runner.upgradeTarget?.(fileId, project?.id)?.checkout ? 'Get Pro' : 'See what Pro adds'
  else if (wait) { label = wait; disabled = true; msg = LIMIT_LINE }
  else if (!online) { disabled = true; msg = 'Export comes back when you’re connected.' }
  if (notice && !done) msg = `${notice.lead} ${notice.detail}`

  // Cancel gives its place back to this button, so the second click of a double-click never starts an export.
  const go = (e) => { if (disabled || e?.detail > 1) return; onRun(fileId, kit.id, blocked, web ? undefined : shape) }

  // Making, done and failed take the choices' place: focus goes to what they say, and back to the main button after them.
  const ran = useRef(run)
  useEffect(() => {
    const prev = ran.current
    ran.current = run
    if (prev === run || editorOn) return undefined
    const raf = requestAnimationFrame(() => (run ? document.getElementById('xk-run-h') : primaryRef.current)?.focus({ preventScroll: true }))
    return () => cancelAnimationFrame(raf)
  }, [run, primaryRef, editorOn])
  // In the large-text layout the panel can start below the screen: show it down to its button.
  const running = tool ? toolRun : run
  useEffect(() => {
    if (!running || !dialogRef.current?.hasAttribute('data-large')) return undefined
    const raf = requestAnimationFrame(() => dialogRef.current?.querySelector('.xk-run')?.scrollIntoView({ block: 'end' }))
    return () => cancelAnimationFrame(raf)
  }, [running, dialogRef])

  const showGate = blocked && !busy && !done
  const back = signingIn && !desk
  const sub = back || toolBig || !desk && (view === 'all' || view === 'edit' || bigPage)
  const full = toolBig || bigPage || (!desk && view === 'all' && !one)
  const count = pages || kit.sample.names.length
  const brandWords = mine ? 'Log in to see the rest' : pages ? 'Your brand' : wantLive && !web && live.status === 'loading' ? DRAWING : 'Sample brand'
  // An opened page on a phone is a step in: its way back takes the tabs' place.
  const pageView = phone && one > 0 && !web && !sub && !tool
  const fullTitle = back ? 'Export your kit' : toolBig ? <>{locked ? `${kit.name} sample` : 'Your colours'}<span> Slide to see it all</span></> : bigPage ? <>Page {one}{(phone || bookShape === '16x9') && <span> Slide to see it all</span>}</> : view === 'all' && web ? <>{kit.name}<span>{device === 'desk' && upright ? 'Slide to see it all' : own && canLive && user ? 'Your website' : 'Sample website'}</span></> : view === 'all' ? <>{kit.name}<span>{pages || !own ? `${count} pages. ${brandWords}` : brandWords}</span></> : 'Edit content'
  const editing = view === 'edit'

  // The stage comes last for a keyboard on a computer (after the choices and the button) and first below 1024px.
  const stageEl = editorOn ? (
    <EditStage key={user?.uid || ''} stale={liveEdits !== kitEdits} kit={kit} ed={ed} live={live} liveOk={liveOk} shape={seenShape} locked={locked} signedIn={Boolean(user)} offline={!online} phone={phone} onClose={onClose} design={design} />
  ) : (
      <KitStage
        kit={kit}
        own={own}
        canLive={canLive}
        signedIn={Boolean(user)}
        live={live}
        site={site}
        wantLive={wantLive}
        shape={seenShape}
        held={!online && !web && drawnShape !== bookShape ? (bookShape === '16x9' ? 'Wide' : 'A4') : ''}
        web={web}
        one={one}
        setOne={openOne}
        device={device}
        setOwn={pickOwn}
        mine={mine}
        colourNo={colourNo}
        colourHtml={mine ? colour.html : ''}
        phone={phone}
        desk={desk}
        view={view}
        setView={openView}
        offline={!online}
        onClose={onClose}
        full={full}
        bigPage={bigPage}
        asked={askedFor === kit.id && blocked}
        tries={tries}
        onRetrySamples={() => setTries((n) => n + 1)}
        onRetry={() => { pickOwn(true); toPrimary() }}
      />
  )

  const mark = (d) => <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>
  // A wait counts down in its button, so it is not a live region: the focus on its heading says it once.
  const panel = run && (
    <section className={`xk-run ${run} ${wait ? 'is-wait' : ''}`} {...(wait ? { role: 'group', 'aria-labelledby': 'xk-run-h', 'aria-describedby': 'xk-run-p' } : { role: run === 'failed' ? 'alert' : 'status' })}>
      {run === 'making' && (
        <>
          <h3 id="xk-run-h" tabIndex={-1}>Making your {noun}</h3>
          <p>{slow ? SLOW_LINE : isPdf ? 'A print window opens when it’s ready.' : 'Keep this open until it’s done.'}</p>
          <div className="xk-bar" role="progressbar" aria-label={`Making your ${noun}`}><span /></div>
          <button type="button" className="xk-primary xk-hollow ui-pill-out" ref={primaryRef} onClick={(e) => { if (e.detail > 1) return; runner.cancel(); toPrimary() }}>Cancel</button>
        </>
      )}
      {run === 'done' && (
        <>
          <h3 id="xk-run-h" tabIndex={-1}>{mark('m5 12.5 4.5 4.5L19 7')}{notice ? notice.lead : doneInfo?.opened ? 'Your book is ready to save' : `${web ? 'Website' : isPdf ? 'Book' : 'Page images'} downloaded`}</h3>
          <p>{notice ? notice.detail : doneInfo?.opened ? 'In the print window, choose Save as PDF, then Save.' : savedFile ? `${savedFile} is in your downloads.${web ? ' Unzip it, then open index.html.' : ''}` : 'Your file is in your downloads.'}</p>
          <button type="button" className="xk-primary" ref={primaryRef} onClick={() => { runner.reset(); toPrimary() }}>Get another file</button>
        </>
      )}
      {run === 'failed' && (
        <>
          <h3 id="xk-run-h" tabIndex={-1}>{mark(wait ? 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3.5 2' : 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7.5v5.5M12 16.4v.1')}{wait ? 'A short wait, then export again' : <>Your {noun} {error === FAILED_LINE ? 'didn’t build' : file === 'PNG' ? 'aren’t ready' : 'isn’t ready'}</>}</h3>
          <p id="xk-run-p">{wait ? error || LIMIT_LINE : failureMessage(error, web)}</p>
          <div className="xk-ways">
            <button type="button" className="xk-link" onClick={() => { runner.reset(); toPrimary() }}>Change file</button>
            {!web && !wait && <button type="button" className="xk-link" onClick={() => { pickFile('web'); toPrimary() }}>Get the website instead</button>}
          </div>
          <button type="button" className="xk-primary" ref={primaryRef} aria-disabled={disabled || undefined} onClick={go}>{wait || 'Try again'}</button>
        </>
      )}
    </section>
  )

  return (
    <div
      className="xk"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      tabIndex={-1}
      ref={dialogRef}
      data-phone={(editorOn ? !phone : desk) ? undefined : ''}
      data-full={full && !editorOn ? '' : undefined}
      data-run={(tool ? toolRun : editorOn ? '' : run) || undefined}
      data-kit-editing={editorOn ? '' : undefined}
      data-large={large || undefined}
      data-kb={kb.open ? '' : undefined}
      style={kb.open ? { '--xk-vvh': `${kb.height}px` } : undefined}
      data-signin={signingIn ? '' : undefined}
      data-edit={editing && !tool ? '' : undefined}
    >
      <span className="xk-probe" ref={probeRef} aria-hidden="true">Aa</span>
      {editorOn ? (
        <div className="xk-b">
          <EditHeader titleId={titleId} kitName={kit.name} ed={ed} onBack={() => { setKitEditing(false); setView('') }} />
          <div className="xk-mid" data-signin={signingIn ? '' : undefined}>
            {phone && stageEl}
            <section className="xk-pk" aria-label="Export options" inert={runner.busy || undefined}>
              <EditRail signedIn={Boolean(user)} kit={kit} ed={ed} shape={seenShape} colours={colours} onRetry={live.status === 'unavailable' ? live.retry : undefined} />
            </section>
          </div>
          <footer className="xk-ft">
            {signingIn ? (
              <div className="xd-dock xd-dock--signin"><ExportSignIn onDone={onSignIn} kit={kit.name} /></div>
            ) : (
              <EditExportFoot kit={kit} ed={ed} store={store} colours={colours} runner={runner} project={project} online={online} web={web} file={file} shape={bookShape} pages={pages} checking={checking} blocked={blocked} isPro={isPro} signedIn={Boolean(user)} primaryRef={primaryRef} go={go} onFreeKit={() => pickKit(themeForFile('guidelines', FREE_KIT))} onWebsite={() => pickFile('web')} />
            )}
          </footer>
          {!phone && stageEl}
        </div>
      ) : (
        <div className="xk-b">
          <header className={`xk-hd ${sub ? 'sub' : ''}`}>
            {sub && <button type="button" className="xk-ib" aria-label="Back" onClick={() => { if (back) onSignIn(false); else { setToolZoom(false); setKitEditing(false); setView('') } }}><Icon d={ICON.l} /></button>}
            <h2 className={`xd-title xk-title ${(css && !sub) || pageView ? 'xk-sr' : ''}`} id={titleId} tabIndex={-1}>{sub ? fullTitle : 'Export your brand'}</h2>
            {pageView && <button type="button" className="xk-seeall" onClick={() => setOne(0)}><Icon d={ICON.l} />All pages</button>}
            {css && !sub && !pageView && (
              <div className="xk-seg xk-tabs" role="group" aria-label="What to export">
                {[['tool', 'This palette'], ['kit', 'Whole brand kit']].map(([id, text]) => <button key={id} type="button" aria-pressed={id === tab} aria-disabled={busy || signingIn || undefined} onClick={() => pickTab(id)}>{text}</button>)}
            </div>
          )}
            {!desk && !back && <button type="button" className="xk-ib" aria-label="Close" onClick={onClose}><Icon d={ICON.x} /></button>}
          </header>
          {tool && (
            <PaletteExport kit={kit} onKit={onKit} isPro={isPro} checking={checking} design={design} name={name} owner={owner} css={css} desk={desk} primaryRef={primaryRef} onClose={onClose} onStop={onStop} onRunState={setToolRun} big={toolBig} setBig={setToolZoom} />
          )}
          {!tool && !desk && stageEl}
          {!tool && !full && (
            <div className="xk-ch">
              <div className="xk-ch-in" inert={!!run || undefined}>
                <section className="xk-mid xk-pk" aria-label="Export options">
                  <KitRail
                    offline={!online}
                    tries={tries}
                    note={user ? '' : 'Your words show on the pages once you log in.'}
                    kitId={kit.id}
                    onKit={pickKit}
                    isPro={isPro}
                    loading={checking}
                    shape={bookShape}
                    setShape={pickShape}
                    file={file}
                    setFile={pickFile}
                    device={device}
                    setDevice={setDevice}
                    desk={desk}
                    phone={phone}
                    onEdit={() => openView('edit')}
                  onEditKit={() => { setKitEditing(true); openView('edit') }}
                  onEditIntent={() => preloadKitEdits(kit.id)}
                  edited={editedKits}
                    edit={editing}
                    onBack={() => setView('')}
                    name={name}
                    project={project}
                    onRenameState={onRenameState}
                  />
                </section>
                <footer className="xk-ft">
                  <p className="xk-sr" role="status">{showGate && !signingIn ? `Your brand in ${kit.name}, with Pro.` : ''}</p>
                  {signingIn ? (
                    <div className="xd-dock xd-dock--signin"><ExportSignIn onDone={onSignIn} kit={kit.name} back={back} /></div>
                  ) : (
                    <>
                      {showGate ? (
                        <section className="xk-gate" aria-labelledby="xk-gate-h">
                          <p id="xk-gate-h" className={phone ? undefined : 'xk-sr'} tabIndex={-1}>Your brand in {kit.name}, with Pro.</p>
                          {!phone && kit.id !== FREE_KIT && <button type="button" className="xk-link" onClick={() => { pickKit(themeForFile('guidelines', FREE_KIT)); toPrimary() }}>Use Toolbook, free</button>}
                        </section>
                      ) : msg && <p className="xk-msg" role="status">{msg}</p>}
                      <div className="xk-go">
                        {phone && !editing && !checking && <button type="button" className="xk-edit ui-pill-out" onClick={() => openView('edit')}><Icon d={PEN} />Edit content</button>}
                        <button type="button" className="xk-primary" ref={run ? undefined : primaryRef} aria-disabled={(!showGate && disabled) || undefined} onClick={go}>{label}</button>
                      </div>
                    </>
                  )}
                </footer>
              </div>
              {panel}
            </div>
          )}
          {!tool && desk && stageEl}
        </div>
      )}
    </div>
  )
}
