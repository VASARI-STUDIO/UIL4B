import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { useProject } from '../../contexts/ProjectContext'
import { useSubscription } from '../../contexts/SubscriptionContext'
import { stashResumeTarget } from '../../contexts/LoginPromptContext'
import useExportDesign from '../../hooks/useExportDesign'
import useMediaQuery from '../../hooks/useMediaQuery'
import useModalDialog from '../../hooks/useModalDialog'
import { useCloseOnBack, useInertBehind } from '../../hooks/useCloseOnBack'
import useExportRunner from '../../hooks/useExportRunner'
import { documentProjectName, exportProjectName } from '../../utils/projectFileName'
import { DEFAULT_PRESET, EXPORT_TYPES, freeWayOut, readLastPick, readLastTheme, resolvePreset, startFor, storeLastPick } from '../../config/dialogExport'
import { readExportTemplates } from '../../config/exportTemplates'
import { isCodeFile } from '../../utils/codeFiles'
import { defaultThemeId, pickerThemesFor, themeFitsFile, themeForFile, themedFile, themedFileIsPro } from '../../config/exportThemePicker'
import ExportKitMenu from './ExportKitMenu'
import ExportNav, { ExportTabs } from './ExportNav'
import ExportPreview from './ExportPreview'
import ExportPremiumStrip from './ExportPremiumStrip'
import ExportTemplates from './ExportTemplates'
import ExportSteps, { ExportDock, fileOptions } from './ExportSteps'
// The reused pieces (pills, tiles, fields, the Pro preview) are styled by the
// overlay sheet; the dialog's own layout is in export-dialog.css.
import '../../styles/deferred/overlay.css'
import '../../styles/pages/export-dialog.css'

// The Export popup: a rail of four kinds of export, a bar of tabs for what the chosen kind makes, one scrolling area (the page
// preview and its gallery, the file switch, the file details; or the grid of templates) and a dock with View templates on the left and
// Export on the right. It works from any page; `preset` says where it opens and
// `projectId` is the saved project, if one is open (it enables Rename and the
// trial path). Files are built by useExportRunner; nothing here makes one.
//
// The layout is chosen by width and height, as PalettePreviewDialog does: rail
// from 1024px (and 500px tall), a narrower rail from 768px, the phone sheet below
// that. A window under 500px tall keeps the narrower rail from 560px wide, as a
// full-bleed sheet, so a landscape phone isn't squeezed into a strip. While a
// field has focus the layout holds still: the on-screen keyboard shrinks the
// window, and a layout switch would unmount the field being typed in.
const PRO_KIT = '38-foundry'
const FILES_START = Object.freeze(resolvePreset({ type: 'branding', category: 'guide' }))
const FIELD = 'input:not([type=checkbox],[type=radio],[type=button],[type=submit],[type=file],[type=color]),textarea,select,[contenteditable="true"]'
const isField = (el) => Boolean(el && el.matches && el.matches(FIELD))
const calmMotion =() => window.matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.dataset.reducedMotion === 'true'

export default function ExportDialog({ onClose, preset, projectId }) {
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
  // What a Code file holds: the semantic colours alone when the dialog is opened from the semantic colour tool, else the whole system.
  const { pathname } = useLocation()
  const [scope, setScope] = useState(() => (pathname.startsWith('/create/semantic-color') ? 'semantic' : 'system'))
  const { isPro, planKnown } = useSubscription()
  const { projects, design: working } = useProject()
  const signInGate = useRef(null)
  const [signingIn, setSigningIn] = useState(false)
  const design = useExportDesign()
  const project = projectId ? projects.find((p) => String(p.id) === String(projectId)) || null : null
  const name = exportProjectName({ projects, projectId, design, working })

  // An account without Pro, signed in or out, starts on a free file: the slides in the free kit, else the UI kit. The pick the dialog was given (or the last
  // one this session, with its theme) stands only when it is free for them; a Pro document is still one click away.
  const nonPro = planKnown !== false && !isPro
  const [start] = useState(() => {
    const p = resolvePreset(preset || readLastPick() || DEFAULT_PRESET)
    const t = readLastTheme(p.file) || undefined
    return nonPro ? startFor(false, p, t) : { pick: p, theme: t }
  })
  const [picked, setPick] = useState(start.pick)
  // The dialog opens on the brand guidelines menu (the four kits). A caller that asks for another kind of file lands on the file view,
  // and "UI and code files" goes there from the menu; "Brand kits" comes back.
  const [mode, setMode] = useState(() => (preset && resolvePreset(preset).category !== 'slides' ? 'files' : 'kits'))
  // The guidelines are the menu's own: the file view does not list them, and a pick that lands on them there shows the Style guide instead.
  const pick = mode === 'files' && picked.category === 'slides' ? FILES_START : picked
  // The kit the menu opens on: the last one used; else Foundry for a Pro account, Toolbook for any other. The plan can still be unknown
  // at first, so a Pro account that has not chosen a kit moves to Foundry once it is known.
  const lastKit = readLastTheme('guidelines')
  const kitSaved = pickerThemesFor('guidelines').some((t) => t.id === lastKit)
  const [kitPick, setKitPick] = useState(() => (kitSaved ? lastKit : isPro ? PRO_KIT : themeForFile('guidelines', undefined)))
  const kitTouched = useRef(false)
  useEffect(() => { if (isPro && !kitSaved && !kitTouched.current) setKitPick(PRO_KIT) }, [isPro, kitSaved])
  const kitStop = useRef(null)
  const onKitStop = useCallback((stop) => { kitStop.current = stop }, [])
  // The theme chosen for the themed files (the UI kit, the book and the slides as PDF or HTML). Until a pick is made it is the plan's own default for the file: Presentation for Pro; otherwise the first theme
  // the file is free in (the free kit for the guidelines, when one is set), else the first that draws it. A pick the file's row is missing from (a
  // guidelines-only theme, then the UI kit) gives way to that default, and comes back when a file it draws is chosen again.
  const [themePick, setThemePick] = useState(start.theme ?? null)
  // The plan can be unknown when the dialog opens (the session is still being read); once it settles for a free account, the start applies if nothing has been picked.
  const touched = useRef(false)
  useEffect(() => {
    if (!nonPro || touched.current) return
    const next = startFor(false, pick, themePick || undefined)
    setPick(next.pick)
    setThemePick(next.theme ?? null)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nonPro])
  const type = EXPORT_TYPES.find((t) => t.id === pick.type) || EXPORT_TYPES[0]
  const cat = type.categories.find((c) => c.id === pick.category) || type.categories[0]
  // The file last chosen in each category, so leaving Style guide on PNG and coming back finds PNG.
  const lastFile = useRef({ [cat.id]: pick.file })

  // The close the modal hooks call. It reads refs so its identity never changes
  // (a new one would re-run the modal hook and pull focus back to the dialog).
  const busyRef = useRef(false)
  const onCloseRef = useRef(onClose)
  const renameStop = useRef(null)
  useEffect(() => { busyRef.current = busy; onCloseRef.current = onClose })
  // The inline sign-in: askToSignIn() opens the panel and resolves true once signed in, false when it is dismissed.
  // Escape and Cancel close only the panel and put focus back on Export.
  const primaryRef = useRef(null)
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
      const btn = primaryRef.current
      ;(btn && !btn.disabled ? btn : btn?.closest('.xd-card'))?.focus({ preventScroll: true })
    })
  }, [])
  const askToSignIn = () => new Promise((resolve) => {
    // A new account lands on onboarding; this is where it comes back to.
    stashResumeTarget()
    signInGate.current = resolve
    setSigningIn(true)
  })
  useEffect(() => () => { signInGate.current?.(false) }, [])
  const requestClose = useCallback(() => {
    if (signInGate.current) { finishSignIn(false); return }
    if (busyRef.current) return
    // An open rename field takes the Escape first.
    if (renameStop.current) { renameStop.current(); return }
    // One page and Edit content in the guidelines menu step back first.
    if (kitStop.current) { kitStop.current(); return }
    onCloseRef.current()
  }, [finishSignIn])
  const onRenameState = useCallback((stop) => { renameStop.current = stop }, [])

  useCloseOnBack(true, requestClose)
  useInertBehind(true)
  const dialogRef = useModalDialog(requestClose, { initialFocus: '.xd-title' })
  // Between the kit menu and the other files the control that was pressed unmounts: focus goes to the new view's heading, and back
  // to "UI and code files" when the person returns to the kits.
  const shownMode = useRef(mode)
  useEffect(() => {
    if (shownMode.current === mode) return undefined
    shownMode.current = mode
    const raf = requestAnimationFrame(() => {
      const root = dialogRef.current
      const to = mode === 'kits' ? root?.querySelector('.xk-link') : root?.querySelector('.xd-title')
      ;(to || root)?.focus({ preventScroll: true })
    })
    return () => cancelAnimationFrame(raf)
  }, [mode, dialogRef])

  const mainRef = useRef(null)
  const panelId = useId()
  // 'main' is the preview; 'templates' is the grid of templates for the chosen file, in place of it.
  const [view, setView] = useState('main')
  const [localError, setLocalError] = useState('')
  const theme = themePick && themeFitsFile(themePick, pick.file) ? themePick : defaultThemeId(isPro, pick.file)

  const apply = (next) => {
    if (next.type === pick.type && next.category === pick.category && next.file === pick.file) return
    const moved = next.type !== pick.type || next.category !== pick.category
    touched.current = true
    setView('main')
    setPick(next)
    storeLastPick(next)
    runner.reset()
    setLocalError('')
    // A new document starts at the top; a new file type in the same one keeps its place.
    // In a short window the whole body scrolls, so it is reset with the column.
    if (moved && mainRef.current) {
      mainRef.current.scrollTop = 0
      const body = mainRef.current.closest('.xd-body')
      if (body) body.scrollTop = 0
    }
  }
  const pickCategory = (typeId, catId) => {
    const c = EXPORT_TYPES.find((t) => t.id === typeId).categories.find((x) => x.id === catId)
    apply({ type: typeId, category: catId, file: lastFile.current[catId] || c.files[0] })
  }
  const onType = (id) => pickCategory(id, EXPORT_TYPES.find((t) => t.id === id).categories.find((c) => c.id !== 'slides').id)
  const onCategory = (id) => pickCategory(type.id, id)

  // Coming back from the templates grid (a pick, "Back to preview", a way out) lands on the top of the preview. The column keeps
  // the grid's scroll position otherwise, and the stage and its Pro chip come back cut off. In a short window the whole body
  // scrolls, so it is reset with the column. Instant, and no focus moves: the dock button that was pressed keeps it.
  const lastView = useRef(view)
  useLayoutEffect(() => {
    const from = lastView.current
    lastView.current = view
    if (from !== 'templates' || view !== 'main') return
    const col = mainRef.current
    col?.scrollTo({ top: 0, behavior: 'auto' })
    col?.closest('.xd-body')?.scrollTo({ top: 0, behavior: 'auto' })
  }, [view])
  const onFile = (id) => {
    lastFile.current[cat.id] = id
    apply({ ...pick, file: id })
  }

  const checking = planKnown === false
  const themedNow = Boolean(themedFile(pick.file))
  const chosen = readExportTemplates(working)
  const locked = themedNow ? !isPro && themedFileIsPro(pick.file, theme) : cat.pro && !isPro
  // Locked by the route table for this plan, or because the server already refused this pick with a 403: either way the button is the one Upgrade offer.
  const blocked = locked || runner.isRefused(pick.file, themedNow ? theme : undefined)

  // run() sends a free account on a Pro file to checkout or /plans itself; the
  // dialog only has to get out of the way. After an export the button is "Done": it closes the dialog.
  // A Pro template's way out: the free document, with its free template, in one click.
  const wayOut = blocked ? freeWayOut(pick, theme) : null
  const onWayOut = () => {
    if (!wayOut) return
    // The guidelines live in the kits menu: the way out opens it on the free kit, not a file tab.
    if (wayOut.pick.category === 'slides') { onKitPick(wayOut.theme ?? themeForFile('guidelines', undefined)); runner.reset(); setLocalError(''); setMode('kits'); return }
    lastFile.current[wayOut.pick.category] = wayOut.pick.file
    apply(wayOut.pick)
    setView('main')
    setThemePick(wayOut.theme ?? null)
    runner.reset()
  }
  // "See all" on the premium strip: the link unmounts with the main view, so focus moves to the chosen card in the gallery, else its first card.
  const seeAll = () => {
    setView('templates')
    requestAnimationFrame(() => {
      const grid = mainRef.current?.querySelector('.xd-tpl-grid')
      ;(grid?.querySelector('.xd-tpl-card.is-on') || grid?.querySelector('.xd-tpl-card'))?.focus()
    })
  }
  const onTemplate = (id) => {
    touched.current = true
    setThemePick(id)
    setView('main')
    runner.reset()
    setLocalError('')
  }

  // The guidelines menu's Export: the same runner and the same sign-in. A kit the plan cannot export goes to the Pro offer, as the
  // file view's button does, and the kit is saved with the pick so the way back from checkout finds it.
  const onKitRun = async (file, kit) => {
    if (busy || runner.retryIn > 0) return
    if (runner.done) { onCloseRef.current(); return }
    setLocalError('')
    if (signingIn) return
    touched.current = true
    storeLastPick({ type: 'branding', category: 'slides', file }, { theme: kit })
    const result = await runner.run(file, { projectId, theme: kit, signIn: askToSignIn, scope })
    if (result?.status === 'upgrade') onCloseRef.current()
  }
  const onKitPick = (id) => { kitTouched.current = true; setKitPick(id); setThemePick(id) }

  // The scope applies to every Code file but the contrast pairs, which hold every pair.
  const scoped = cat.preview === 'code' && cat.id !== 'contrast'
  const onScope = (next) => {
    setScope(next)
    runner.reset()
    setLocalError('')
  }

  const onPrimary = async () => {
    if (busy || checking || runner.retryIn > 0) return
    if (runner.done) { onCloseRef.current(); return }
    setLocalError('')
    if (signingIn) return
    // The Pro button leaves the dialog for checkout or /plans; the theme goes into the saved pick so the way back finds it.
    if (blocked) storeLastPick(pick, { theme })
    const result = await runner.run(pick.file, { projectId, theme: themedNow ? theme : undefined, signIn: askToSignIn, scope })
    if (result?.status === 'upgrade') onCloseRef.current()
  }
  // "Export another file": the finished line goes, the column goes back to the top (the File step), and focus returns to the dialog.
  const onAnother = () => {
    runner.reset()
    setLocalError('')
    if (mainRef.current) {
      mainRef.current.scrollTop = 0
      const body = mainRef.current.closest('.xd-body')
      if (body) body.scrollTop = 0
    }
    // The File step's own switch when the category has one (several files), else the dialog.
    const first = mainRef.current?.querySelector('.exp-switch [role="radio"][tabindex="0"]')
    ;(first || dialogRef.current)?.focus({ preventScroll: true })
  }
  const onCopy = async () => {
    const result = await runner.copy(pick.file, { projectId, scope })
    // A free account on a Pro file: the same Upgrade to Pro the dock offers, straight to checkout or /plans.
    if (result?.gated) { await onPrimary(); return }
    const message = result?.ok ? (result.count ? `Copied ${result.count} tokens` : 'Copied') : 'That didn’t copy. Select the text and copy it instead.'
    window.dispatchEvent(new CustomEvent('uil4b:toast', { detail: { message, type: result?.ok ? 'success' : 'error' } }))
  }

  // Export disables while it builds, and a disabled button drops focus to the
  // page behind. Hold focus on the dialog meanwhile, then hand it back.
  const wasBusy = useRef(false)
  useEffect(() => {
    if (busy) {
      wasBusy.current = true
      dialogRef.current?.focus({ preventScroll: true })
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
  const onScrollFocus = (e) => {
    if (strip && isField(e.target)) e.target.scrollIntoView({ block: 'center', behavior: calmMotion() ? 'auto' : 'smooth' })
  }
  // The veil closes on click, and only when the press began on it too, so a text
  // selection dragged out of the card doesn't close the dialog.
  const veilDown = useRef(false)

  const titleId = useId()
  const title = name ? `Export ${name}` : 'Export your design system'

  const veil = {
    className: `xd${mode === 'kits' ? ' xd--kit' : ''}`,
    'data-layout': layout,
    onFocus,
    onBlur,
    onPointerDown: (e) => { veilDown.current = e.target === e.currentTarget },
    onClick: (e) => { if (veilDown.current && e.target === e.currentTarget) requestClose(); veilDown.current = false },
  }
  if (mode === 'kits') {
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
          primaryRef={primaryRef}
          onRun={onKitRun}
          onUI={() => { runner.reset(); setLocalError(''); setMode('files') }}
          onClose={requestClose}
          onStop={onKitStop}
          onRenameState={onRenameState}
        />
      </div>
    )
  }

  return (
    <div
      className="xd"
      data-layout={layout}
      onFocus={onFocus}
      onBlur={onBlur}
      onPointerDown={(e) => { veilDown.current = e.target === e.currentTarget }}
      onClick={(e) => { if (veilDown.current && e.target === e.currentTarget) requestClose(); veilDown.current = false }}
    >
      <div className="xd-card" role="dialog" aria-modal="true" aria-labelledby={titleId} tabIndex={-1} ref={dialogRef}>
        <header className="xd-head">
          <h2 className="xd-title" id={titleId} tabIndex={-1}>{title}</h2>
          <button type="button" className="btn btn-ghost xd-act xd-kits" disabled={busy || signingIn} onClick={() => { runner.reset(); setLocalError(''); setMode('kits') }}>Brand kits</button>
          <button type="button" className="xd-x" aria-label="Close export" aria-disabled={busy || undefined} onClick={requestClose}>
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" aria-hidden="true">
              <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
            </svg>
          </button>
        </header>
        <div className="xd-body">
          <ExportNav types={EXPORT_TYPES} typeId={type.id} onType={onType} disabled={busy || signingIn} />
          <div className="xd-col">
            <ExportTabs
              typeName={type.name}
              categories={type.categories.filter((c) => c.id !== 'slides')}
              categoryId={cat.id}
              onCategory={onCategory}
              disabled={busy || signingIn}
              showTags={!isPro && !checking}
              panelId={panelId}
            />
            <div className="xd-scroll" ref={mainRef} onFocus={onScrollFocus} role="tabpanel" id={panelId} aria-labelledby={`${panelId}-tab-${cat.id}`}>
              {/* Keyed by category: a swap replays the 150ms fade. Fields stop while a file builds. */}
              <fieldset className="xd-swap" key={`${type.id}/${cat.id}`} disabled={busy || signingIn}>
                {view === 'templates' && themedNow ? (
                  <ExportTemplates file={pick.file} value={theme} onPick={onTemplate} isPro={isPro} checking={checking} label={`${cat.name} templates`} />
                ) : (
                  <>
                    <ExportPreview
                      cat={cat}
                      file={pick.file}
                      files={fileOptions(cat)}
                      onFile={onFile}
                      themeId={theme}
                      name={documentProjectName(name)}
                      fileProject={name}
                      isPro={isPro}
                      checking={checking}
                      design={design}
                      chosen={chosen}
                      scope={scope}
                      onScope={scoped ? onScope : undefined}
                      locked={blocked && !checking && isCodeFile(pick.file)}
                      wayOut={runner.done ? null : wayOut}
                      onWayOut={onWayOut}
                    />
                    {themedNow && (cat.id === 'slides' || cat.id === 'kit') && (
                      <ExportPremiumStrip
                        file={pick.file}
                        value={theme}
                        onPick={onTemplate}
                        isPro={isPro}
                        checking={checking}
                        catName={cat.name}
                        count={layout === 'rail' ? 4 : layout === 'menu' ? 3 : 2}
                        onSeeAll={seeAll}
                      />
                    )}
                    <details className="xd-more">
                      <summary>File details</summary>
                      <ExportSteps
                        cat={cat}
                        file={pick.file}
                        name={documentProjectName(name)}
                        fileProject={name}
                        project={project}
                        strip={strip}
                        onRenameState={onRenameState}
                        theme={theme}
                      />
                    </details>
                  </>
                )}
              </fieldset>
            </div>
            <ExportDock
              cat={cat}
              file={pick.file}
              theme={theme}
              busy={busy}
              stage={runner.stage}
              error={runner.error || localError}
              notice={runner.notice}
              done={runner.done}
              retryIn={runner.retryIn}
              onPrimary={onPrimary}
              onAnother={onAnother}
              onCopy={onCopy}
              primaryRef={primaryRef}
              locked={blocked}
              signingIn={signingIn}
              onSignIn={finishSignIn}
              templates={themedNow ? { open: view === 'templates', onClick: () => setView((v) => (v === 'templates' ? 'main' : 'templates')) } : null}
            />
          </div>
        </div>
      </div>
    </div>
  )
}
