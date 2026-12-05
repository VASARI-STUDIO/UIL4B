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
  labelPrintWindow, releasePrintWindow, requestExportDocument, reservePrintWindow,
  showInPrintWindow, withPrintBootstrap,
} from '../utils/exportDocument'
import { requestExportFile, fileRefusal, zipBlob } from '../utils/exportFiles'
import { bundleDate } from '../utils/appBundlePaths'
import { buildStyleGuideHtml, buildStyleGuideMarkdown } from '../utils/styleGuideExport'
import { storePick } from '../utils/kitGalleryPick'
import { EXPORT_FORMATS } from '../config/exportFormats'
import { readExportTemplates } from '../config/exportTemplates'
import { needsNetwork, resolveUpgradeTarget } from '../config/dialogExport'
import { requestThemeExport, printInWindow } from '../utils/exportThemeRequest'
import { themedFile, themedFileIsPro, themedZipName } from '../config/exportThemePicker'
import { buildCodeFile, codeFileName, CODE_FILES, isCodeFile } from '../utils/codeFiles'
import { formatFileName } from '../utils/exportFileName'
import { documentProjectName, exportProjectName } from '../utils/projectFileName'
import { readIdentity } from '../utils/kitIdentity'

// Everything that happens between a click on Export and a file in the downloads
// folder: the gates, the build, the download. The dialog owns what is on screen;
// this owns what is true. The gates run in this order and the order matters: the
// Pro check, then the account gate, then the wait for the plan of someone who
// just signed in, then the build.
//
// run() resolves to { status } so the caller can act on the end of an export:
//   'done'      { file }  the file is saved, or opened in a print window
//   'upgrade'   { to }    a Pro file on a free account; this has already navigated
//   'cancelled'           the signup dialog was dismissed
//   'offline' | 'failed'  the line is in `error`
//   'busy'                an export is already running; nothing was started
//   'unmounted'           the dialog went away while the server worked

// WHAT EACH PAID DOCUMENT SAYS WHEN IT IS BEHIND THE WALL.
//
// One entry per Pro format, because the funnel says WHICH wall
// converted, and because two documents with one shared modal would sell neither:
// somebody who clicked "Brand guidelines" and was answered with a description of
// a 12-page A4 token manual has been told the wrong thing about what they are
// buying. `gate` is the analytics id and is deliberately distinct per document.
//
// Keyed by format id and looked up, not branched on, so adding a third Pro
// document cannot silently inherit the book's copy.
export const PRO_GATE = {
  book: {
    gate: 'design-system-book-export',
    eyebrow: 'UI L4B Pro',
    title: 'Export the design system book',
    subtitle: 'An A4 book of your system: cover, contents, colour specimens with roles and measured contrast, type specimens and every token. The style guide stays free.',
    features: [
      'Cover, contents and section openings',
      'Three layouts to choose from: Specification, Monograph and Atlas',
      'Every colour with its role, three notations and its reading ink',
      'A contrast matrix measuring every pair in the palette',
      'Type specimens set in your own families, and all your tokens',
    ],
  },
  guidelines: {
    gate: 'brand-guidelines-export',
    eyebrow: 'UI L4B Pro',
    title: 'Export the brand guidelines',
    subtitle: 'A 16:9 landscape brand book of your system: cover, numbered sections, named swatches, alphabet grids, and your palette set in your own type. Its logo pages show a placeholder until you add a logo. The style guide stays free.',
    features: [
      'A cover and numbered section openings, with a rationale beside every page',
      'Each swatch with its name, hex and the ink that reads on it',
      'Alphabet grids and a type scale set in your own families',
      'Your logo on white, on black and on every brand colour, with a clear-space rule',
    ],
  },
  // One entry for each of the two code documents; their other file types (SCSS and Tokens Studio, Android XML and Compose) answer to it (variantOf).
  'tailwind-v3': {
    gate: 'framework-colours-export',
    eyebrow: 'UI L4B Pro',
    title: 'Export the framework colour files',
    subtitle: 'Your colours as a Tailwind v3 config, SCSS variables and a Tokens Studio file, with their states and dark values. The CSS, JSON and Tailwind v4 files stay free.',
    features: [
      'A tailwind.config.js with your colours, their states and dark mode by class',
      'SCSS variables, with a light map and a dark map',
      'One Tokens Studio file: global, light and dark sets and two themes',
      'The whole system, or only the semantic colours',
    ],
  },
  'ios-swift': {
    gate: 'native-colours-export',
    eyebrow: 'UI L4B Pro',
    title: 'Export the native colour files',
    subtitle: 'Your colours as Swift, Android XML and Compose files that follow light and dark. The CSS, JSON and Tailwind v4 files stay free.',
    features: [
      'A Swift file with Color and UIColor extensions',
      'A colors.xml for res/values, with the night colours for res/values-night',
      'A Color.kt with LightColors, DarkColors and Material 3 colour scheme stubs',
      'The whole system, or only the semantic colours',
    ],
  },
  // The sheet's PDF answers to it (variantOf).
  'semantic-sheet': {
    gate: 'semantic-sheet-export',
    eyebrow: 'UI L4B Pro',
    title: 'Export the semantic sheet',
    subtitle: 'One A4 landscape page of your four semantic roles: each ramp with its Base step, and every measured pair in light and dark. The contrast pairs files stay free.',
    features: [
      'The four roles, each ramp with its Base step marked',
      'Twenty pairs with their light and dark ratios and the result',
      'As a 3508 by 2480 px PNG, or a PDF through the print window',
    ],
  },
  'app-bundle': {
    gate: 'app-ready-bundle-export',
    eyebrow: 'UI L4B Pro',
    title: 'Export the app-ready bundle',
    subtitle: 'One zip of your system, ready for the apps you design and build in, with a folder for each app and a README that says where to start. The style guide and the code tokens stay free.',
    features: [
      'Figma variables for your colours, with light and dark modes',
      'Swatch files for Adobe, Affinity and Procreate',
      'CSS and JSON tokens for code',
      'A step-by-step import guide for each app',
    ],
  },
}

// THE PAID DOCUMENTS ARE BUILT ON THE SERVER, NOT HERE. Their generators are not
// in this bundle at all (api/_lib/exportDocument.js holds them), so there is
// nothing in the page to call: the dialog asks, the server checks the account's
// plan, and only a Pro account gets the HTML back. What is looked up here is just
// how each one is named and reported.
//
// Keyed by format id, like PRO_GATE. `activation` is the analytics name (the paid
// deliverables are not averaged into the free style guide), `fallback` is what the
// notice says when the browser blocks the print window and the file is saved
// instead, `noun` is how the errors name it. The saved file's name is
// utils/exportFileName.js's.
export const PRO_DOCUMENT = {
  book: {
    activation: 'design-system-book',
    fallback: 'The book downloaded instead.',
    noun: 'book',
    waiting: 'Preparing your design system book…',
  },
  guidelines: {
    activation: 'brand-guidelines',
    fallback: 'The guidelines downloaded instead.',
    noun: 'guidelines',
    waiting: 'Preparing your brand guidelines…',
  },
}

// What the action button says while a kit or a document is being made.
export const BUSY_LABEL = { fonts: 'Embedding fonts…', building: 'Building the kit…', document: 'Preparing your document…', pages: 'Drawing the pages…' }

// How long an export waits for the plan of an account that signed in at its own
// gate. The entitlement is one document read, so this is generous; past it the
// export stops rather than build on a guess.
export const PLAN_WAIT_MS = 8000

// What the dock says when the build needs the network and there is none.
export const OFFLINE_LINE = 'You’re offline. Nothing was exported. Your project is saved; try again when you’re back online.'
const FAILED_LINE = 'That file didn’t build. Try again.'

const isOffline = () => typeof navigator !== 'undefined' && navigator.onLine === false

// A variant of a document (the book as PNG or HTML) answers to the same wall as the document.
export const gateOf = (formatId) => {
  const f = EXPORT_FORMATS.find((x) => x.id === formatId)
  return PRO_GATE[f?.variantOf || formatId]?.gate || 'export-pro-format'
}

// Build and download in the browser. No server round trip: the document is a
// pure function of the saved design (see utils/styleGuideExport.js), so there
// is nothing to upload and nothing to wait for — and a paid export that can
// fail on someone else's infrastructure is a support ticket waiting to happen.
//
// Free exports carry a visible footer credit; Pro exports are clean. That is
// the policy the Plans page already states, so it is read from the live
// entitlement rather than hard-coded here.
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

// Show a finished paid document in the window reserved for it and raise the
// print dialog, so "Save as PDF" is one click away. The BROWSER's print engine
// is what makes this a real deliverable: it embeds the user's actual webfont,
// keeps the type vector and selectable, and costs nothing in bundle.
//
// The print bootstrap is appended HERE, to the copy the window gets, never to
// what the server returned: the file that is downloaded keeps its no-script
// guarantee. Returns false when the browser blocked the window, and the file
// was saved instead.
const showDocument = (html, filename, win, title) => {
  const url = URL.createObjectURL(new Blob([withPrintBootstrap(html, { title })], { type: 'text/html;charset=utf-8' }))
  const shown = showInPrintWindow(win, url)
  if (!shown) {
    // Popup blocked. Fall back to the file rather than failing: the user
    // still gets the document, and is told what happened instead of watching
    // the button do nothing.
    URL.revokeObjectURL(url)
    download(new Blob([html], { type: 'text/html;charset=utf-8' }), filename)
    return false
  }
  setTimeout(() => URL.revokeObjectURL(url), 60000)
  return true
}

/**
 * The export engine behind the dialog.
 *   run(formatId, { projectId, theme, signIn, scope })  make the file; see the statuses above. `signIn(reason)` is an
 *                                 optional async gate for a signed-out visitor: true once signed in, false if dismissed
 *   copy(formatId, { projectId, scope })  put a Code file on the clipboard: { ok, count, gated } (count is the
 *                                 number of tokens). Never asks for an account. Raises no toast.
 *   upgradeTarget(formatId, projectId)  where a Pro pick goes for this account: { to, checkout, pick, gate }
 *   reset()                       clear the notice, the error and the success line (a new pick)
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
  // Seconds left of a 429's Retry-After; 0 when there is no wait. One tick a second, cleared when the dialog unmounts or resets.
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
  // The template picked for each format lives on the working design, beside the
  // identity, so it follows the project.
  const { design: working, projects } = useProject()
  const chosenTemplates = readExportTemplates(working)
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

  const runExport = async (format, projectId, theme, signIn, scope) => {
    // The name the dialog shows on the file: the open project's, else the design's own.
    // `fileProject` is that name as typed ('' for an unnamed project), which the file
    // names are made from; `projectName` is what the documents print, with a stand-in.
    const fileProject = exportProjectName({ projects, projectId, design, working })
    const projectName = documentProjectName(fileProject)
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

    // ── OFFLINE. ───────────────────────────────────────────────────────────
    // The server builds the book and the slides and the kit fetches its fonts, so
    // they say so and send nothing. The style guide and the token files are made here.
    if (needsNetwork(format) && isOffline()) { stop(OFFLINE_LINE); return { status: 'offline' } }

    // A paid file the server builds (the book as PDF or HTML, the guidelines) asks the
    // server; a paid file drawn here (the book as PNG) does not. Both are behind the same plan check.
    // Only the PDF opens a print window; the HTML is saved as a file.
    const paidFile = needsPro
    const bookPng = format === 'book-png'
    // The app-ready zip is built on the server too and comes back as a zip.
    const appBundle = format === 'app-bundle'
    // The semantic sheet: the server lays it out and answers with draw operations, painted here. A PNG is saved; the PDF is the same image in a print window.
    const semanticSheet = format === 'semantic-sheet' || format === 'semantic-sheet-pdf'
    // A Pro code file (the framework and native files) is text the server builds, saved as it is.
    const proCodeFile = isCodeFile(format) && needsPro
    // Saved as a file and never printed: the HTML variants, the Pro code files and the sheet's PNG. Only the PDFs open a print window.
    const htmlDocument = format === 'book-html' || format === 'guidelines-html' || proCodeFile || format === 'semantic-sheet'
    const proDocument = paidFile && !themed && !bookPng && !appBundle
    // The format the server is asked for: a variant (the HTML book, the SCSS file, the sheet's PDF) is a file of the same request.
    const documentKey = fmt.variantOf || format

    // The window the document will print in, opened NOW, inside the click. The
    // server round trip below is a network wait, and a window opened after it is
    // blocked by Safari. Every way out of this function closes it again.
    let printWin = (proDocument && !htmlDocument) || (themed && themed.format === 'pdf' && !guidePng) ? reservePrintWindow() : null
    const closePrintWin = () => { releasePrintWindow(printWin); printWin = null }

    // ── ACCOUNT GATE ──────────────────────────────────────────────────────
    // Producing a FILE needs a free account; copying a value never does
    // (sign-in only for saving, exporting and account actions). See
    // src/hooks/useExportGate.js for the map that puts the line here.
    const tokenFile = isCodeFile(format)
    const reason = format === 'kit' ? 'export this UI kit' : tokenFile ? 'export these design tokens' : bookPng ? 'export this design system book' : semanticSheet ? 'export this semantic sheet' : appBundle ? 'export this app-ready bundle' : 'export this style guide'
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
    let proNow = isPro
    if (signedOut) {
      if (!(await waitForPlan())) {
        closePrintWin()
        if (mounted.current) setError('You are signed in, but your plan has not loaded yet. Try again in a moment.')
        return { status: 'failed' }
      }
      proNow = live.current.isPro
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
    let activation = 'style-guide'
    // The file this export handed over, and whether a print window is showing it.
    let savedFile = ''
    let opened = false
    try {
      if (themed) {
        // A themed file: the server builds it in the chosen theme. A zip is saved under the name the dialog lists (themedZipName); a print row is written
        // into the reserved window and printed from here (utils/exportThemeRequest.js), never opened from a blob.
        activation = themed.row === 'ui-kit' ? 'ui-kit' : themed.row === 'guide' ? 'style-guide' : themed.row === 'book' ? PRO_DOCUMENT.book.activation : PRO_DOCUMENT.guidelines.activation
        setStage(themed.format === 'pdf' ? 'document' : 'building')
        labelPrintWindow(printWin, 'Preparing your document…')
        // A Pro kit is named for the identity name typed in the panel, in the request and on the zip; any other file keeps the project's name.
        const kitName = themed.row === 'ui-kit' && proNow ? readIdentity(design).name : ''
        const answer = await requestThemeExport({ theme, row: themed.row, format: themed.format, design, projectName: kitName || projectName }, { loadAuth: loadAuthSdk })
        if (!mounted.current) { closePrintWin(); return { status: 'unmounted' } }
        if (answer.status !== 'ok') {
          // A 429 that said how long to wait: the button counts it down instead of staying live for a click that will be refused again.
          if (answer.retryAfter) { limitLine.current = answer.line; setRetryIn(answer.retryAfter) }
          if (answer.code === 'pro-required') throw proRefusal(answer.line)
          throw new Error(answer.line)
        }
        if (answer.zip) {
          savedFile = download(answer.zip, themedZipName(kitName || fileProject, format, theme) || answer.name)
        } else if (answer.file) {
          // A single file such as the Markdown style guide: saved under the server's name.
          savedFile = download(answer.file, answer.name)
        } else if (guidePng) {
          // Every page of the print document drawn at 2x. A browser that cannot draw it says so (PagesRasterError); nothing fails silently.
          setStage('pages')
          const { renderPagePngs, zipPagePngs } = await import('../utils/pagesRaster')
          const pngs = await renderPagePngs(answer.html)
          const zip = await zipPagePngs(pngs)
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
      } else if (bookPng) {
        // The book as page images. The server lays the pages out (Pro only) and answers with draw
        // operations; utils/bookPainter.js measures the fonts for it and then paints them on a canvas.
        // Loaded on demand: the painter, the zip writer and the font wait cost nothing to anyone who
        // never exports them.
        activation = PRO_DOCUMENT.book.activation
        setStage('pages')
        const { measureBookFaces, paintBookPng } = await import('../utils/bookPainter')
        const { metrics, missingFonts } = await measureBookFaces(design)
        const answer = await requestExportFile({
          format: 'book-png', design, projectName,
          extra: { metrics, missingFonts, date: new Date().toISOString().slice(0, 10), watermark: !proNow },
        }, { loadAuth: loadAuthSdk })
        if (!mounted.current) return { status: 'unmounted' }
        const refusal = fileRefusal(answer, PRO_DOCUMENT.book.noun)
        if (refusal) throw answer.status === 'pro-required' ? proRefusal(refusal) : new Error(refusal)
        const blob = await paintBookPng(answer.book)
        savedFile = download(blob, formatFileName(fileProject, 'book-png'))
      } else if (semanticSheet) {
        // The server checks the plan and lays the sheet out (api/_lib/semanticSheetDocument.js); it answers with draw
        // operations and utils/semanticSheetPaint.js paints them. The PNG is saved; the PDF is the same image in a
        // print-ready page, shown in the window reserved inside the click.
        activation = 'semantic-sheet'
        setStage('pages')
        labelPrintWindow(printWin, 'Preparing your sheet…')
        const answer = await requestExportFile({ format: 'semantic-sheet', design, projectName }, { loadAuth: loadAuthSdk })
        if (!mounted.current) { closePrintWin(); return { status: 'unmounted' } }
        const refusal = fileRefusal(answer, 'sheet')
        if (refusal) throw answer.status === 'pro-required' ? proRefusal(refusal) : new Error(refusal)
        const { paintSemanticSheet, semanticSheetPrintHtml } = await import('../utils/semanticSheetPaint').catch(() => { throw new Error(FAILED_LINE) })
        const blob = await paintSemanticSheet(answer.ops).catch(() => { throw new Error(FAILED_LINE) })
        if (format === 'semantic-sheet') {
          savedFile = download(blob, formatFileName(fileProject, format))
        } else {
          const html = await semanticSheetPrintHtml(blob, { title: 'Semantic sheet' }).catch(() => { throw new Error(FAILED_LINE) })
          const file = formatFileName(fileProject, format, { saved: true })
          opened = printInWindow(printWin, html, { title: formatFileName(fileProject, format).replace(/\.pdf$/, '') })
          printWin = null
          if (!opened) {
            // No usable window: the same script-free page is saved instead.
            savedFile = download(new Blob([html], { type: 'text/html;charset=utf-8' }), file)
            setNotice({ lead: 'The sheet downloaded instead.', detail: 'Your browser blocked the print window. Open the file and print to PDF.' })
          }
        }
      } else if (proCodeFile) {
        // The framework files (Tailwind v3, SCSS, Tokens Studio) and the native files (Swift, Android XML, Compose) are built
        // on the server, which answers with every file of the group; this one is picked out by its id and saved.
        activation = 'design-tokens'
        const answer = await requestExportFile({ format: documentKey, design, projectName, extra: { scope } }, { loadAuth: loadAuthSdk })
        if (!mounted.current) return { status: 'unmounted' }
        const refusal = fileRefusal(answer, documentKey === 'tailwind-v3' ? 'framework files' : 'native files')
        if (refusal) throw answer.status === 'pro-required' ? proRefusal(refusal) : new Error(refusal)
        const text = answer.files[format]
        if (typeof text !== 'string' || !text) throw new Error(FAILED_LINE)
        savedFile = download(new Blob([text], { type: CODE_FILES[format].mime }), codeFileName(format, fileProject))
      } else if (proDocument) {
        // The book and the brand guidelines, as a PDF or as HTML. The server checks the plan and builds
        // the document; a refusal means there is no file to hand over.
        const doc = PRO_DOCUMENT[documentKey]
        activation = doc.activation
        setStage('document')
        labelPrintWindow(printWin, doc.waiting)
        const answer = await requestExportDocument({ format: documentKey, design, projectName, template: chosenTemplates[documentKey] }, { loadAuth: loadAuthSdk })
        // The dialog can unmount while the server works (the route changed under
        // it). Nobody is left to read a result, so close the blank window that was
        // reserved and touch nothing else.
        if (!mounted.current) { closePrintWin(); return { status: 'unmounted' } }
        // A refusal stays in the dialog and says so, and the button becomes the one Upgrade offer
        // (see the catch below). Nothing navigates on its own: this account passed the plan read on
        // this page a moment ago, so the person reads why before choosing Upgrade or the free option.
        if (answer.status === 'pro-required') {
          throw proRefusal(`We couldn’t find a Pro plan on this account, so the ${doc.noun} wasn’t made.`)
        }
        if (answer.status === 'signed-out') {
          throw new Error(`You’re signed out. Sign in again, then export the ${doc.noun}.`)
        }
        // These two are the design's fault, not the connection's, and trying again
        // changes nothing, so they get their own words.
        if (answer.status === 'too-large') {
          throw new Error('This design is too large to export. Try a smaller logo.')
        }
        if (answer.status === 'too-many-colours') {
          throw new Error('This palette has more colours than the document can hold (200 max).')
        }
        if (answer.status !== 'ok') {
          throw new Error(`The ${doc.noun} couldn’t be made. Check your connection and try again.`)
        }
        const file = formatFileName(fileProject, format, { saved: true })
        if (htmlDocument) {
          savedFile = download(new Blob([answer.html], { type: 'text/html;charset=utf-8' }), file)
        } else {
          // The print window is titled with the PDF's name, so "Save as PDF" offers the name the manifest shows.
          opened = showDocument(answer.html, file, printWin, formatFileName(fileProject, format).replace(/\.pdf$/, ''))
          printWin = null
          if (!opened) {
            // The document WAS produced, so this is a notice and not an error: the
            // dialog carries it rather than closing over it.
            savedFile = file
            setNotice({ lead: doc.fallback, detail: 'Your browser blocked the print window. Open the file and print to PDF.' })
          }
        }
      } else if (appBundle) {
        // One zip with a folder per app. The server builds it (Pro only, api/_lib/exportDocument.js)
        // and sends it as base64; the date and name go with the request so the folder is named as the
        // panel's preview shows it.
        activation = 'app-ready-bundle'
        const answer = await requestExportFile({
          format: 'app-bundle', design, projectName,
          extra: { date: bundleDate(new Date()), name: fileProject },
        }, { loadAuth: loadAuthSdk })
        if (!mounted.current) return { status: 'unmounted' }
        const refusal = fileRefusal(answer, 'app bundle')
        if (refusal) throw answer.status === 'pro-required' ? proRefusal(refusal) : new Error(refusal)
        savedFile = download(zipBlob(answer.zip), formatFileName(fileProject, 'app-bundle'))
      } else if (tokenFile) {
        // The token, Tailwind and contrast files all read one token list
        // (utils/designTokens.js), so they carry the same names and values. Built by
        // utils/codeFiles.js, which loads each generator on demand.
        activation = 'design-tokens'
        // A generator that throws is the file's failure, not something to read out to the person.
        const body = await buildCodeFile(format, design, { projectName, watermark: !proNow, scope }).catch(() => { throw new Error(FAILED_LINE) })
        savedFile = download(new Blob([body], { type: CODE_FILES[format].mime }), codeFileName(format, fileProject))
      } else if (format === 'png' || format === 'jpeg') {
        // Drawn on a canvas rather than rasterised from the HTML — see the note
        // at the top of utils/styleGuideRaster.js. Loaded on demand so the
        // raster path costs nothing to anyone exporting HTML.
        const { renderStyleGuideImage } = await import('../utils/styleGuideRaster')
        const blob = await renderStyleGuideImage(design, { projectName, watermark: !proNow, format })
        savedFile = download(blob, formatFileName(fileProject, format))
      } else {
        const markdown = format === 'md'
        const body = markdown
          ? buildStyleGuideMarkdown(design, { projectName, watermark: !proNow })
          : buildStyleGuideHtml(design, { projectName, watermark: !proNow })
        savedFile = download(
          new Blob([body], { type: markdown ? 'text/markdown;charset=utf-8' : 'text/html;charset=utf-8' }),
          formatFileName(fileProject, format),
        )
      }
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
    }
  }

  // The click handler. A second click that lands before the first has set `busy`
  // (the account gate and the plan wait both await before it) would reserve a
  // second window and send a second request. The ref is set synchronously, so
  // the second call sees it at once; state would not be updated yet.
  const exporting = useRef(false)
  const run = async (formatId, { projectId, theme, signIn, scope } = {}) => {
    if (exporting.current) return { status: 'busy' }
    exporting.current = true
    // Signed out, the account gate may create a new account; onboarding waits
    // until this export has saved its file.
    const release = user ? null : holdOnboardingForExport()
    try { return await runExport(formatId, projectId, theme, signIn, scope) } finally {
      exporting.current = false
      if (release) release()
    }
  }

  // Copy a Code file: the same text the download carries (with the credit
  // comment on a free account), straight to the clipboard. A copy is free forever and
  // needs no account (useExportGate.js), so none of the gates above run. It waits for
  // the plan like the file does, so a Pro account is never handed the credit.
  // A Pro file is not copied on a free account: { ok: false, gated: true, gate } and nothing is built, so the caller raises the Pro popup.
  // A Pro file on a Pro account is asked of the server like the download, and the server's refusal (a 403) is gated too.
  const copy = async (formatId, { projectId, scope } = {}) => {
    const none = { ok: false, count: 0 }
    if (!isCodeFile(formatId) || !design || live.current.planKnown === false) return none
    const fmt = EXPORT_FORMATS.find((f) => f.id === formatId)
    if (fmt?.pro && !live.current.isPro) return { ...none, gated: true, gate: gateOf(formatId) }
    try {
      const projectName = documentProjectName(exportProjectName({ projects, projectId, design, working }))
      const watermark = !live.current.isPro
      let text
      if (fmt?.pro) {
        // A Pro file is made on the server, the same as the download; this account's plan is the server's to check, not ours.
        const answer = await requestExportFile({ format: fmt.variantOf || formatId, design, projectName, extra: { scope } }, { loadAuth: loadAuthSdk })
        if (answer.status === 'pro-required') return { ...none, gated: true, gate: gateOf(formatId) }
        text = answer.status === 'ok' ? answer.files?.[formatId] : ''
        if (typeof text !== 'string' || !text) return none
      } else {
        text = await buildCodeFile(formatId, design, { projectName, watermark, scope })
      }
      await navigator.clipboard.writeText(text)
      // The count is the tokens the file was made from; the contrast files are not made of them.
      const count = formatId.startsWith('contrast') ? 0 : (await import('../utils/designTokens')).designTokens(design, { scope }).length
      return { ok: true, count }
    } catch { return none }
  }

  const reset = () => {
    setError('')
    setNotice(null)
    setDone(null)
    setRetryIn(0)
  }

  // True when the server refused this file (in this theme) for want of a Pro plan while this dialog was open.
  const isRefused = (formatId, theme) => Boolean(refused) && refused === refusedKey(formatId, theme)

  return { run, copy, busy, stage, error, notice, done, reset, upgradeTarget, retryIn, isRefused }
}
