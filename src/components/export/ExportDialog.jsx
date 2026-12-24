import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { useProject } from '../../contexts/ProjectContext'
import { useSubscription } from '../../contexts/SubscriptionContext'
import { stashResumeTarget } from '../../contexts/LoginPromptContext'
import useExportDesign from '../../hooks/useExportDesign'
import useMediaQuery from '../../hooks/useMediaQuery'
import useModalDialog from '../../hooks/useModalDialog'
import { useCloseOnBack, useInertBehind } from '../../hooks/useCloseOnBack'
import useExportRunner from '../../hooks/useExportRunner'
import { rememberExport } from '../../utils/exportReturn'
import { exportProjectName } from '../../utils/projectFileName'
import { readLastTheme, storeLastPick } from '../../config/dialogExport'
import { pickerThemesFor, themeForFile } from '../../config/exportThemePicker'
import ExportKitMenu from './ExportKitMenu'
// The reused pieces (pills, tiles, fields, the Pro preview) are styled by the
// overlay sheet; the dialog's own layout is in export-dialog.css.
import '../../styles/deferred/overlay.css'
import '../../styles/pages/export-dialog.css'

// The four-kit export popup, with the current project's name, content editor and shared runner.

// The layout is chosen by width and height, as PalettePreviewDialog does: rail
// from 1024px (and 500px tall), a narrower rail from 768px, the phone sheet below
// that. A window under 500px tall keeps the narrower rail from 560px wide, as a
// full-bleed sheet, so a landscape phone isn't squeezed into a strip. While a
// field has focus the layout holds still: the on-screen keyboard shrinks the
// window, and a layout switch would unmount the field being typed in.
const PRO_KIT = '38-foundry'
const FIELD = 'input:not([type=checkbox],[type=radio],[type=button],[type=submit],[type=file],[type=color]),textarea,select,[contenteditable="true"]'
const isField = (el) => Boolean(el && el.matches && el.matches(FIELD))

export default function ExportDialog({ onClose, projectId, startKit }) {
  const wide = useMediaQuery('(min-width: 1024px)')
  const mid = useMediaQuery('(min-width: 768px)')
  const roomy = useMediaQuery('(min-width: 560px)')
  const tall = useMediaQuery('(min-height: 500px)')
  const [held, setHeld] = useState(null)
  const fitted = wide && tall ? 'rail' : (mid || (!tall && roomy)) ? 'menu' : 'strip'
  const layout = held || fitted
  const strip = layout === 'strip'

  const runner = useExportRunner()
  const { busy } = runner
  const { isPro } = useSubscription()
  const { projects, design: working } = useProject()
  const signInGate = useRef(null)
  const [signingIn, setSigningIn] = useState(false)
  const design = useExportDesign()
  const project = projectId ? projects.find((p) => String(p.id) === String(projectId)) || null : null
  const name = exportProjectName({ projects, projectId, design, working })

  // Back from the plans page, the kit it was left on comes first.
  const [lastKit] = useState(() => startKit || readLastTheme('guidelines'))
  const kitSaved = pickerThemesFor('guidelines').some((t) => t.id === lastKit)
  const [kitPick, setKitPick] = useState(() => (kitSaved ? lastKit : isPro ? PRO_KIT : themeForFile('guidelines', undefined)))
  const kitTouched = useRef(false)
  useEffect(() => { if (isPro && !kitSaved && !kitTouched.current) setKitPick(PRO_KIT) }, [isPro, kitSaved])
  const kitStop = useRef(null)
  const onKitStop = useCallback((stop) => { kitStop.current = stop }, [])
  // The close the modal hooks call. It reads refs so its identity never changes
  // (a new one would re-run the modal hook and pull focus back to the dialog).
  const busyRef = useRef(false)
  const cancelRef = useRef(null)
  const onCloseRef = useRef(onClose)
  const renameStop = useRef(null)
  // Layout effect: the refs are current at commit, before paint and before any key event can reach requestClose.
  useLayoutEffect(() => { busyRef.current = busy; cancelRef.current = runner.cancel; onCloseRef.current = onClose })
  // The inline sign-in: askToSignIn() opens the panel and resolves true once signed in, false when it is dismissed.
  // Escape and Cancel close only the panel and put focus back on what opened it.
  const primaryRef = useRef(null)
  const askedFrom = useRef(null)
  const finishSignIn = useCallback((ok) => {
    const resolve = signInGate.current
    if (!resolve) return
    signInGate.current = null
    setSigningIn(false)
    // A dismissed panel drops the stashed return path, so a later unrelated sign-up does not land back here.
    if (!ok) stashResumeTarget('/')
    resolve(ok)
    // The button is back one frame after the panel goes; while the plan loads it is disabled, so the card holds focus instead.
    requestAnimationFrame(() => {
      const from = !ok && askedFrom.current?.isConnected ? askedFrom.current : null
      const btn = primaryRef.current
      ;(from || (btn && !btn.disabled ? btn : btn?.closest('.xd-card')))?.focus({ preventScroll: true })
    })
  }, [])
  const askToSignIn = () => new Promise((resolve) => {
    // A new account lands on onboarding; this is where it comes back to.
    stashResumeTarget()
    signInGate.current = resolve
    askedFrom.current = document.activeElement === document.body ? null : document.activeElement
    setSigningIn(true)
  })
  useEffect(() => () => { signInGate.current?.(false) }, [])
  // The page's messages wait behind the window (export-kit-menu.css); their clock waits too.
  useEffect(() => {
    const cover = (on) => window.dispatchEvent(new CustomEvent('uil4b:toast-cover', { detail: { on } }))
    cover(true)
    return () => cover(false)
  }, [])
  // Returns false when the window stays open. While a file is being made, the first close cancels it.
  const requestClose = useCallback(() => {
    if (signInGate.current) { finishSignIn(false); return false }
    if (busyRef.current) { cancelRef.current(); return false }
    // An open rename field takes the Escape first.
    if (renameStop.current) { renameStop.current(); return false }
    // One page and Edit content in the guidelines menu step back first.
    if (kitStop.current) { kitStop.current(); return false }
    onCloseRef.current()
    return true
  }, [finishSignIn])
  const onRenameState = useCallback((stop) => { renameStop.current = stop }, [])

  useCloseOnBack(true, requestClose)
  useInertBehind(true)
  const dialogRef = useModalDialog(requestClose, { initialFocus: '.xd-title' })
  // The guidelines menu's Export: the same runner and the same sign-in. A kit the plan cannot export goes to the Pro offer, as the
  // file view's button does, and the kit is saved with the pick so the way back from checkout finds it.
  const onKitRun = async (file, kit, blocked, page) => {
    // A wait holds back an export, never the way to the Pro offer.
    if (busy || (runner.retryIn > 0 && !blocked)) return
    if (runner.done) { onCloseRef.current(); return }
    if (signingIn) return
    storeLastPick({ type: 'branding', category: 'slides', file }, { theme: kit })
    if (blocked) rememberExport(window.location.pathname, kit)
    const result = await runner.run(file, { projectId, theme: kit, signIn: askToSignIn, page })
    if (result?.status === 'upgrade') onCloseRef.current()
  }
  const onKitPick = (id) => { kitTouched.current = true; setKitPick(id) }

  // Export disables while it builds, and a disabled button drops focus to the
  // page behind. Hold focus on the dialog meanwhile, then hand it back.
  const wasBusy = useRef(false)
  useEffect(() => {
    if (busy) {
      wasBusy.current = true
      // The kits' button stays focusable while it works, so it keeps the focus.
      if (primaryRef.current?.disabled !== false) dialogRef.current?.focus({ preventScroll: true })
    } else if (wasBusy.current) {
      wasBusy.current = false
      // A 429 leaves the button counting down and disabled; the dialog keeps focus until it is live again.
      const btn = primaryRef.current
      ;(btn && !btn.disabled ? btn : dialogRef.current)?.focus({ preventScroll: true })
    }
  }, [busy, dialogRef])

  // The phone sheet follows the visual viewport, so the on-screen keyboard shrinks
  // the sheet and the dock steps aside instead of the page scrolling behind it.
  useEffect(() => {
    const vv = window.visualViewport
    const card = dialogRef.current
    if (!strip || !vv || !card) return undefined
    const sync = () => {
      const kbd = window.innerHeight - vv.height > 120
      if (kbd) {
        card.style.setProperty('--xd-vh', `${Math.round(vv.height)}px`)
        card.style.setProperty('--xd-top', `${Math.round(vv.offsetTop)}px`)
        card.setAttribute('data-kbd', '')
        const at = document.activeElement
        if (isField(at) && at.closest('.xd-scroll')) at.scrollIntoView({ block: 'center', behavior: 'auto' })
      } else {
        card.style.removeProperty('--xd-vh')
        card.style.removeProperty('--xd-top')
        card.removeAttribute('data-kbd')
      }
    }
    sync()
    vv.addEventListener('resize', sync)
    vv.addEventListener('scroll', sync)
    return () => {
      vv.removeEventListener('resize', sync)
      vv.removeEventListener('scroll', sync)
      card.style.removeProperty('--xd-vh')
      card.style.removeProperty('--xd-top')
      card.removeAttribute('data-kbd')
    }
  }, [strip, dialogRef])

  // A field being typed in holds the layout; focusing anything else lets it follow the window again.
  const onFocus = (e) => setHeld(isField(e.target) ? (h) => h || fitted : null)
  const onBlur = (e) => { if (!isField(e.relatedTarget)) setHeld(null) }
  // The veil closes on click, and only when the press began on it too, so a text
  // selection dragged out of the card doesn't close the dialog.
  const veilDown = useRef(false)

  const titleId = useId()

  const veil = {
    className: 'xd xd--kit',
    'data-layout': layout,
    onFocus,
    onBlur,
    onPointerDown: (e) => { veilDown.current = e.target === e.currentTarget },
    onMouseDown: (e) => { if (e.target === e.currentTarget) e.preventDefault() },   // a press on the veil never takes the focus out of the window
    onClick: (e) => { if (veilDown.current && e.target === e.currentTarget && !busy) requestClose(); veilDown.current = false },
  }
  return (
      <div {...veil}>
        <ExportKitMenu
          dialogRef={dialogRef}
          titleId={titleId}
          runner={runner}
          design={design}
          name={name}
          project={project}
          kitId={themeForFile('guidelines', kitPick, { isPro, lastKit: kitPick })}
          onKit={onKitPick}
          signingIn={signingIn}
          onSignIn={finishSignIn}
          askToSignIn={askToSignIn}
          primaryRef={primaryRef}
          onRun={onKitRun}
          onClose={requestClose}
          onStop={onKitStop}
          onRenameState={onRenameState}
        />
      </div>
    )
}
