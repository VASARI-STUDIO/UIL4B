import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { trackActivation } from '../utils/analytics'
import { reportUpgradeGate } from '../contexts/ProModalContext'
import useExportDesign from './useExportDesign'
import { useSubscription } from '../contexts/SubscriptionContext'
import { useAuth } from '../contexts/AuthContext'
import useExportGate from './useExportGate'
import { useProject } from '../contexts/ProjectContext'
import { loadAuthSdk } from '../utils/firebaseAccess'
import { holdOnboardingForExport } from '../utils/exportHold'
import {
  labelPrintWindow, releasePrintWindow, reservePrintWindow,
} from '../utils/exportDocument'
import { storePick } from '../utils/kitGalleryPick'
import { EXPORT_FORMATS } from '../config/exportFormats'
import { needsNetwork, resolveUpgradeTarget } from '../config/dialogExport'
import { requestThemeExport, printInWindow } from '../utils/exportThemeRequest'
import { kitEditsToSend } from '../utils/kitEdits/useKitEdits'
import { themedFile, themedFileIsPro, themedZipName } from '../config/exportThemePicker'
import { FAILED_LINE, refusalOf } from '../utils/exportRefusal'
import { formatFileName } from '../utils/exportFileName'
import { exportProjectName } from '../utils/projectFileName'
export const PRO_GATE = {
  guidelines: { gate: 'brand-guidelines-export' },
}
export const PRO_DOCUMENT = { guidelines: { activation: 'brand-guidelines' } }

// What the action button says while a kit or a document is being made.
export const BUSY_LABEL = { fonts: 'Embedding fonts…', building: 'Building the kit…', document: 'Preparing your document…', pages: 'Drawing the pages…' }

// How long an export waits for the plan of an account that signed in at its own
// gate. The entitlement is one document read, so this is generous; past it the
// export stops rather than build on a guess.
export const PLAN_WAIT_MS = 8000

// What the dock says when the build needs the network and there is none.
export const OFFLINE_LINE = 'You’re offline. Nothing was exported. Your project is saved; try again when you’re back online.'

const isOffline = () => typeof navigator !== 'undefined' && navigator.onLine === false
export const gateOf = (formatId) => {
  const f = EXPORT_FORMATS.find((x) => x.id === formatId)
  return PRO_GATE[f?.variantOf || formatId]?.gate || 'export-pro-format'
}
const download = (blob, filename) => {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  // Revoked on the next tick rather than immediately: revoking synchronously
  // races the download in Safari and produces an empty file.
  setTimeout(() => URL.revokeObjectURL(url), 1000)
  return filename
}

/**
 * The export engine behind the dialog.
 *   run(formatId, { projectId, theme, signIn })  make the file; see the statuses above. `signIn(reason)` is an
 *                                 optional async gate for a signed-out visitor: true once signed in, false if dismissed
 *   copy(formatId, { projectId, scope })  put a Code file on the clipboard: { ok, count, gated } (count is the
 *                                 number of tokens). Never asks for an account. Raises no toast.
 *   upgradeTarget(formatId, projectId)  where a Pro pick goes for this account: { to, checkout, pick, gate }
 *   reset()                       clear the notice, the error and the success line (a new pick). A 429's wait stays: it is the account's, not the pick's
 *   cancel()                      stop the export being made: nothing downloads and the window it reserved closes
 *   busy, stage                   an export is running, and which step it is on (a BUSY_LABEL key)
 *   error                         a failure line; the dock shows it as an alert
 *   notice                        { lead, detail } for a finished export that has something to say
 *   done                          null, or { file, opened } after a success: `file` is the name that
 *                                 downloaded ('' when nothing did), `opened` is a print window showing it
 *   retryIn                       whole seconds left of a 429's Retry-After (0 when there is no wait)
 */
// A server refusal for want of a Pro plan (a 403 and no file), told apart from every other failure.
const proRefusal = (line) => Object.assign(new Error(line), { proRequired: true })

// Which pick a refusal was for: the file, and the theme only when the file takes one.
export const refusedKey = (formatId, theme) => `${formatId}|${theme && themedFile(formatId) ? theme : ''}`

export default function useExportRunner() {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  // The file (and theme) the SERVER refused for want of a Pro plan, as refusedKey() spells it; '' until one is.
  // The server's 403 is the verdict, not this page's plan read: once it has said no, the dialog shows the one
  // Upgrade offer for that pick, and the next click on it goes to checkout or /plans instead of asking again.
  // It outlives reset(): the answer stays true for as long as this dialog is open.
  const [refused, setRefused] = useState('')
  // A finished export that still has something to say (a font it could not
  // embed, a print window the browser blocked). { lead, detail }: the lead says
  // what happened, the detail what follows from it. Announced politely, and
  // never styled as an error.
  const [notice, setNotice] = useState(null)
  // Which step a long export is on, for the button label: 'fonts' | 'building' | 'document' | 'pages'.
  const [stage, setStage] = useState('')
  const [done, setDone] = useState(null)
  // Seconds left of a 429's Retry-After; 0 when there is no wait. One tick a second; a new pick does not clear it.
  const [retryIn, setRetryIn] = useState(0)
  // The error line a 429 put up, so the countdown can take back its own line (and only that one) when it ends.
  const limitLine = useRef('')
  useEffect(() => {
    if (retryIn <= 0) {
      // The button is live again: drop the rate-limit line, but never a different error raised since.
      if (limitLine.current) {
        const line = limitLine.current
        limitLine.current = ''
        setError((e) => (e === line ? '' : e))
      }
      return undefined
    }
    const id = setTimeout(() => setRetryIn((n) => Math.max(0, n - 1)), 1000)
    return () => clearTimeout(id)
  }, [retryIn])
  const design = useExportDesign()
  const { design: working, projects } = useProject()
  const { isPro, planKnown } = useSubscription()
  const { user } = useAuth()
  // A file needs an account; a copy never does. See useExportGate.js.
  const requireExportAccount = useExportGate()
  const navigate = useNavigate()
  // What an export in flight reads AFTER its awaits. run's closure holds
  // the render it was clicked in, which for a visitor who signs in at the account
  // gate is the signed-out one: free, and "known". These follow the latest render.
  const live = useRef({ isPro, planKnown, user })
  useEffect(() => { live.current = { isPro, planKnown, user } })
  // False once the dialog has unmounted, so an export waiting on the plan does
  // not go on to build for a dialog nobody can see.
  const mounted = useRef(true)
  useEffect(() => {
    mounted.current = true
    return () => { mounted.current = false }
  }, [])
  // Resolves true once an account is signed in AND its own plan has been read
  // (planKnown is false from the render the account appears until its entitlement
  // answers), false if the dialog closes or the wait runs out.
  const waitForPlan = () => new Promise((resolve) => {
    const until = Date.now() + PLAN_WAIT_MS
    const tick = () => {
      if (!mounted.current) resolve(false)
      else if (live.current.user && live.current.planKnown) resolve(true)
      else if (Date.now() > until) resolve(false)
      else setTimeout(tick, 50)
    }
    tick()
  })

  const upgradeTarget = (formatId, projectId) => ({
    ...resolveUpgradeTarget({ formatId, projectId, signedIn: Boolean(user) }),
    gate: gateOf(formatId),
  })

  // The export being made: its AbortController and the print window it reserved. Null when there is none.
  const job = useRef(null)
  useEffect(() => () => { job.current?.control.abort() }, [])

  // A line that stops an export before it starts.
  const stop = (line) => {
    setNotice(null)
    setDone(null)
    setError(line)
  }

  // ── WHERE A PRO FILE SENDS A FREE ACCOUNT. ────────────────────────────
  // A signed-in account with a saved project goes straight to the trial checkout,
  // with the pick stored so "Back to your export" reopens it; anyone else goes to
  // /plans, which is where a visitor with no account starts one, and the gate id
  // is reported so the funnel can say WHICH wall converted. The checkout address
  // is the gallery's own (see kitGalleryPick.js).
  const goUpgrade = (formatId, projectId, signedIn) => {
    const target = resolveUpgradeTarget({ formatId, projectId, signedIn })
    if (target.checkout) {
      // Checkout cannot load offline, so say so here and keep the pick.
      if (isOffline()) { stop(OFFLINE_LINE); return { status: 'offline' } }
      storePick(projectId, target.pick, { uid: live.current.user?.uid })
    } else {
      reportUpgradeGate(gateOf(formatId))
    }
    navigate(target.to)
    return { status: 'upgrade', to: target.to }
  }

  const runExport = async (format, projectId, theme, signIn, page) => {
    // The name the dialog shows on the file: the open project's, else the design's own.
    // `fileProject` is that name as typed ('' for an unnamed project), which the file
    // names are made from and what the kit documents print.
    const fileProject = exportProjectName({ projects, projectId, design, working })
    const fmt = EXPORT_FORMATS.find((f) => f.id === format)
    if (!fmt?.live) { stop(FAILED_LINE); return { status: 'failed' } }

    // ── ENTITLEMENT GATE. FAILS CLOSED. ───────────────────────────────────
    // The check lives HERE, at the top of the function that builds the file,
    // and not only on the button. A disabled or relabelled button is a hint;
    // this is the gate. Nothing has been generated at this point, so a free
    // user cannot reach the artefact by calling this directly either.
    //
    // This runs BEFORE the account gate: the plans page is where a visitor with
    // no account starts one, so asking them to sign in first would put a login
    // popup in front of a Pro CTA.
    //
    // This check is a hint and a courtesy: it spares a free account a round
    // trip. It is not what protects the document. The server decides, from the
    // account's own record, and the generators are not in this page (see
    // PRO_DOCUMENT above), so a forged `isPro` here reaches a 403 and no file.
    // A file that takes a theme is Pro or free by the route's own table (isThemeExportPro), so the button and the server agree.
    const themed = theme && themedFile(format) ? themedFile(format) : null
    // The guidelines as PNG pages: the same print document, drawn into images here instead of printed.
    const guidePng = format === 'guidelines-png'
    const needsPro = themed ? themedFileIsPro(format, theme) : Boolean(fmt.pro)
    if (needsPro && !isPro) return goUpgrade(format, projectId, Boolean(user))
    // A pick the server has already refused goes the same way, whatever the plan read here says.
    if (refused === refusedKey(format, theme)) return goUpgrade(format, projectId, Boolean(user))
    if (needsNetwork(format) && isOffline()) { stop(OFFLINE_LINE); return { status: 'offline' } }
    const paidFile = needsPro
    let printWin = themed?.format === 'pdf' && !guidePng ? reservePrintWindow() : null
    const closePrintWin = () => { releasePrintWindow(printWin); printWin = null }

    // ── ACCOUNT GATE ──────────────────────────────────────────────────────
    // Producing a FILE needs a free account; copying a value never does
    // (sign-in only for saving, exporting and account actions). See
    // src/hooks/useExportGate.js for the map that puts the line here.
    const reason = 'export these brand guidelines'
    const signedOut = !user
    // A caller with its own sign-in (the dialog's inline panel) passes `signIn`; it resolves true once an account is signed in.
    const accountOk = !user && signIn ? await signIn(reason) : await requireExportAccount(reason)
    if (!accountOk) { closePrintWin(); return { status: 'cancelled' } }

    // ── THE PLAN OF AN ACCOUNT THAT JUST SIGNED IN. ───────────────────────
    // `isPro` above is the signed-out visitor's: free. Someone who is Pro and
    // signs in at the gate would get a watermarked, free-tier file, so wait for
    // their own entitlement and read it again. If it does not arrive the export
    // stops with the dialog open: the button already says "Checking your plan…"
    // or has the right label by then, and a file built on a guess cannot be
    // taken back.
    if (signedOut) {
      if (!(await waitForPlan())) {
        closePrintWin()
        if (mounted.current) setError('You are signed in, but your plan has not loaded yet. Try again in a moment.')
        return { status: 'failed' }
      }
      const proNow = live.current.isPro
      // The same Pro gate as above, read against the plan that just arrived.
      if (paidFile && !proNow) {
        closePrintWin()
        return goUpgrade(format, projectId, Boolean(live.current.user))
      }
    }

    setBusy(true)
    setError('')
    setNotice(null)
    setDone(null)
    setRetryIn(0)
    // Which activation this export completed.
    const activation = 'brand-guidelines'
    // The file this export handed over, and whether a print window is showing it.
    let savedFile = ''
    let opened = false
    const control = new AbortController()
    const { signal } = control
    job.current = { control, closeWindow: () => closePrintWin() }
    try {
      if (themed) {
        // A themed file: the server builds it in the chosen theme. A zip is saved under the name the dialog lists (themedZipName); a print row is written
        // into the reserved window and printed from here (utils/exportThemeRequest.js), never opened from a blob.

        setStage(themed.format === 'pdf' ? 'document' : 'building')
        labelPrintWindow(printWin, 'Preparing your document…')
        // A kit takes the project's name as typed, with no stand-in: the server falls back to the identity name, then "Your brand", as for the preview.

        const kitEdits = await kitEditsToSend(projectId, theme, user?.uid)
        const answer = await requestThemeExport({ theme, row: themed.row, format: themed.format, design, projectName: fileProject, page, kitEdits }, { loadAuth: loadAuthSdk, signal })
        if (signal.aborted) { closePrintWin(); return { status: 'cancelled' } }
        if (!mounted.current) { closePrintWin(); return { status: 'unmounted' } }
        if (answer.status !== 'ok') {
          // A 429 that said how long to wait: the button counts it down instead of staying live for a click that will be refused again.
          const refusal = refusalOf(answer, theme)
          if (answer.retryAfter) { limitLine.current = refusal.line; setRetryIn(answer.retryAfter) }
          if (refusal.proRequired) throw proRefusal(refusal.line)
          throw new Error(refusal.line)
        }
        if (answer.zip) {
          savedFile = download(answer.zip, themedZipName(fileProject, format, theme) || answer.name)
        } else if (answer.file) {
          savedFile = download(answer.file, answer.name)
        } else if (guidePng) {
          // Every page of the print document drawn at 2x. A browser that cannot draw it says so (PagesRasterError); nothing fails silently.
          setStage('pages')
          const { renderPagePngs, zipPagePngs } = await import('../utils/pagesRaster')
          const pngs = await renderPagePngs(answer.html, { signal })
          const zip = await zipPagePngs(pngs)
          if (signal.aborted) return { status: 'cancelled' }
          if (!mounted.current) return { status: 'unmounted' }
          savedFile = download(zip, themedZipName(fileProject, format, theme))
        } else {
          const file = formatFileName(fileProject, format, { saved: true })
          opened = printInWindow(printWin, answer.html, { title: formatFileName(fileProject, format).replace(/\.pdf$/, '') })
          printWin = null
          if (!opened) {
            // No usable window: the same script-free document is saved instead.
            savedFile = download(new Blob([answer.html], { type: 'text/html;charset=utf-8' }), file)
            setNotice({ lead: 'The document downloaded instead.', detail: 'Your browser blocked the print window. Open the file and print to PDF.' })
          }
        }
      } else { throw new Error(FAILED_LINE) }
      // ACTIVATION (export half). Fired only after the file actually
      // downloaded — an export that threw is not a piece of completed work,
      // and counting the attempt would inflate the one number meant to say
      // whether the product was useful. The book reports under its own name so
      // the paid deliverable is not averaged into the free one.
      try { trackActivation(activation, 'export') } catch { /* never break an export */ }
      if (!mounted.current) {
        // The dialog went away while the file was building, so there is no dock to say
        // what downloaded. Raised through the app's one toast host (useToast listens for this event).
        if (savedFile) {
          window.dispatchEvent(new CustomEvent('uil4b:toast', { detail: { message: `Downloaded ${savedFile}`, type: 'success' } }))
        }
        return { status: 'done', file: savedFile }
      }
      // The dialog stays open: a second file is one more click.
      setBusy(false)
      setStage('')
      setDone({ file: savedFile, opened })
      return { status: 'done', file: savedFile }
    } catch (err) {
      // The dialog stays open on failure: closing it would leave the user with
      // no file and no explanation, which reads as the button doing nothing.
      closePrintWin()
      if (signal.aborted) return { status: 'cancelled' }
      if (!mounted.current) return { status: 'failed' }
      setBusy(false)
      setStage('')
      setError(err?.message || FAILED_LINE)
      // The server said this file needs Pro (a 403, no file). That answer, not the plan read on this
      // page, is what counts: the dialog turns this pick's button into the Upgrade offer, with the free option beside it.
      if (err?.proRequired) {
        setRefused(refusedKey(format, theme))
        return { status: 'pro-required' }
      }
      return { status: 'failed' }
    } finally {
      if (job.current?.control === control) job.current = null
    }
  }

  // The click handler. A second click that lands before the first has set `busy`
  // (the account gate and the plan wait both await before it) would reserve a
  // second window and send a second request. The ref is set synchronously, so
  // the second call sees it at once; state would not be updated yet.
  const exporting = useRef(null)
  const run = async (formatId, { projectId, theme, signIn, page } = {}) => {
    if (exporting.current) return { status: 'busy' }
    const turn = {}
    exporting.current = turn
    // Signed out, the account gate may create a new account; onboarding waits
    // until this export has saved its file.
    const release = user ? null : holdOnboardingForExport()
    try { return await runExport(formatId, projectId, theme, signIn, page) } finally {
      // A cancelled export has already given up its turn.
      if (exporting.current === turn) exporting.current = null
      if (release) release()
    }
  }

  const cancel = () => {
    const now = job.current
    if (!now) return
    job.current = null
    exporting.current = null
    now.control.abort()
    now.closeWindow()
    setBusy(false)
    setStage('')
    setNotice({ lead: 'Export cancelled.', detail: 'Nothing was downloaded.' })
  }

  const reset = () => { setError(''); setNotice(null); setDone(null); setStage('') }

  // True when the server refused this file (in this theme) for want of a Pro plan while this dialog was open.
  const isRefused = (formatId, theme) => Boolean(refused) && refused === refusedKey(formatId, theme)

  return { run, busy, stage, error, notice, done, reset, cancel, upgradeTarget, retryIn, isRefused }
}
