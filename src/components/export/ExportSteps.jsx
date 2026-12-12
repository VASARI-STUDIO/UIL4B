import { useCallback, useEffect, useId, useRef, useState } from 'react'
import { useProject } from '../../contexts/ProjectContext'
import { useSubscription } from '../../contexts/SubscriptionContext'
import { useAuth } from '../../contexts/AuthContext'
import useExportDesign from '../../hooks/useExportDesign'
import { liveTemplates } from '../../config/exportTemplates'
import { readLogo } from '../../utils/brandLogo'
import { readIdentity, IDENTITY_LINE_MAX, IDENTITY_DESCRIPTION_MAX } from '../../utils/kitIdentity'
import { formatFileName } from '../../utils/exportFileName'
import KitIdentityFields from '../KitIdentityFields'
import BrandLogoField from '../BrandLogoField'
import ExportSignIn from './ExportSignIn'
import { busyLabel } from '../../config/dialogExport'
import { UI_KIT_PAGES, freeInPlaceLine, freePagesOf, pickerTheme, themedFile, themedZipName, zipHolds } from '../../config/exportThemePicker'

// The file details of the Export dialog (what the files are called, the layout note, the name and logo) and the dock under it.
// Everything here follows the category and file the rail and the tabs have chosen; the building is done by useExportRunner, one
// level up. The picture, the file switch and the gallery are ExportPreview's.

// What each file is called, what it is, and what the button says. Keyed by
// format id, so the book's PDF and the slides' PDF each keep their own sentence.
const FILE_COPY = {
  book: { label: 'PDF', blurb: 'The brand book as a print document, in light and dark. It opens in a print window: choose Save as PDF there.', action: 'Export PDF' },
  'book-png': { label: 'PNG pages', blurb: '2K page images, 1448 by 2048 px, in one zip.', action: 'Export PNG pages' },
  'book-html': { label: 'HTML', blurb: 'The brand book as a site, in light and dark, in one zip. It opens offline.', action: 'Export HTML' },
  guidelines: { label: 'PDF', blurb: (n) => `The brand guidelines, ${n}, as a print document. It opens in a print window: choose Save as PDF there.`, action: 'Export PDF' },
  'guidelines-html': { label: 'HTML', blurb: (n) => `The brand guidelines, ${n}, as HTML, in one zip. They open offline.`, action: 'Export HTML' },
  'guidelines-png': { label: 'PNG', blurb: (n) => `The brand guidelines, ${n}, as 2x PNG images, one per page, in one zip.`, action: 'Export PNG pages' },
  html: { label: 'HTML', blurb: 'An A4 booklet. Prints to PDF from your browser.', action: 'Export style guide' },
  png: { label: 'PNG', blurb: 'One A4 sheet at 2x, for decks and tickets.', action: 'Export style guide' },
  jpeg: { label: 'JPEG', blurb: 'The same sheet, smaller file.', action: 'Export style guide' },
  md: { label: 'Markdown', blurb: 'For Notion or Google Docs.', action: 'Export style guide' },
  'style-guide': { label: 'Themed PDF', blurb: 'The style guide in the chosen theme as a print document. It opens in a print window: choose Save as PDF there.', action: 'Export PDF' },
  'style-guide-html': { label: 'Themed HTML', blurb: 'The style guide in the chosen theme as HTML, in one zip. It opens offline.', action: 'Export HTML' },
  'style-guide-md': { label: 'Themed Markdown', blurb: 'The themed style guide as Markdown, for Notion or Google Docs.', action: 'Export Markdown' },
  kit: { label: 'ZIP', blurb: `One zip: ${UI_KIT_PAGES} pages and code`, action: 'Export UI kit' },
  css: { label: 'CSS stylesheet', blurb: 'Custom properties for your palette, tints, semantic colours and type. Drop it into any site.', action: 'Export CSS' },
  json: { label: 'JSON', blurb: 'The same tokens in the W3C Design Tokens format, for token pipelines.', action: 'Export JSON' },
  tailwind: { label: 'Tailwind theme', blurb: 'A Tailwind v4 @theme file. Import it after Tailwind and your colours, fonts and type sizes become utilities.', action: 'Export Tailwind theme' },
  'tailwind-v3': { label: 'Tailwind v3', blurb: 'A tailwind.config.js with your colours, their states and dark mode by class.', action: 'Export Tailwind v3 config' },
  scss: { label: 'SCSS', blurb: 'Colour variables, with a light map and a dark map of the states.', action: 'Export SCSS tokens' },
  'tokens-studio': { label: 'Tokens Studio', blurb: 'One JSON file for the Tokens Studio plugin: global, light and dark sets and two themes.', action: 'Export Tokens Studio file' },
  'ios-swift': { label: 'iOS Swift', blurb: 'A Swift file with Color and UIColor extensions that follow light and dark.', action: 'Export iOS colours' },
  'android-xml': { label: 'Android XML', blurb: 'colors.xml for res/values, with the night colours for res/values-night.', action: 'Export Android colors.xml' },
  'android-compose': { label: 'Compose', blurb: 'A Color.kt with LightColors, DarkColors and Material 3 colour scheme stubs.', action: 'Export Compose colours' },
  contrast: { label: 'Contrast CSV', blurb: 'Every colour on every other colour, and on white and black, with its ratio and WCAG result.', action: 'Export contrast pairs' },
  'contrast-json': { label: 'Contrast JSON', blurb: 'The same pairs as JSON, with each WCAG result as true or false.', action: 'Export contrast pairs' },
  'semantic-sheet': { label: 'PNG', blurb: 'One A4 landscape page at 2x: your four roles with their ramps and Base step, and every measured pair in light and dark.', action: 'Export semantic sheet' },
  'semantic-sheet-pdf': { label: 'PDF', blurb: 'The same page as a print document. It opens in a print window: choose Save as PDF there.', action: 'Export semantic sheet' },
  'app-bundle': { label: 'ZIP', blurb: 'Figma variables, Adobe and Affinity swatches, a Procreate palette and code tokens, in folders by app, with a README.', action: 'Export app-ready bundle' },
}

// Where the free credit sits in each code file, for the dock line. The contrast
// files carry none.
const CREDIT_LINE = {
  css: 'The file ends with a small ‘Made with UI L4B’ credit comment.',
  tailwind: 'The file ends with a small ‘Made with UI L4B’ credit comment.',
  json: 'The file’s description carries a small ‘Made with UI L4B’ credit.',
  contrast: 'This file carries no credit line.',
  'contrast-json': 'This file carries no credit line.',
}
const copyOf = (id) => FILE_COPY[id] || { label: String(id).toUpperCase(), blurb: '', action: 'Export' }

/** The file types a category makes, as the switch lists them: { id, label }. */
// eslint-disable-next-line react-refresh/only-export-components
export const fileOptions = (cat) => cat.files.map((id) => ({ id, label: copyOf(id).label }))

// What the dock tells someone whose PDF has opened in a print window.
const PRINT_LINE = 'In the print dialog choose Save as PDF, Margins None, and turn Headers and footers off.'

// Who the name on the file belongs to, by the kind of document.
const NAME_LEAD = { book: 'Name on every page', guidelines: 'Name on every slide', guide: 'Name on the cover', kit: 'Name on the kit' }

// The name line: "Name on every page: Lumen Studio", with a Rename link when a
// saved project is open. Renaming is the project's own (ProjectContext). While
// the field is open, Escape closes the field and not the dialog: the dialog
// hands that Escape to `stop`, which is passed up through `onRenameState`.
function NameLine({ lead, name, project, onRenameState, field = false }) {
  const { renameProject } = useProject()
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState('')
  const trigger = useRef(null)
  const stop = useCallback(() => {
    setEditing(false)
    requestAnimationFrame(() => trigger.current?.focus())
  }, [])
  useEffect(() => {
    if (!editing) return undefined
    onRenameState(stop)
    return () => onRenameState(null)
  }, [editing, stop, onRenameState])

  const save = (e) => {
    e.preventDefault()
    if (draft.trim() && project) renameProject(project.id, draft.trim())
    stop()
  }

  if (editing) {
    return (
      <form className="xd-rename" onSubmit={save}>
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          aria-label={`Rename ${name}`}
          autoComplete="off"
          spellCheck="false"
          autoFocus
        />
        <button type="submit" className="btn btn-accent xd-rename-b">Save</button>
        <button type="button" className="btn xd-rename-b" onClick={stop}>Cancel</button>
      </form>
    )
  }
  // `field`: the Export menu's Edit content, a label over the value and its Rename button.
  if (field) {
    return (
      <div className="xd-name xd-name--field">
        <span className="xd-name-l">{lead}</span>
        <span className="xd-name-v">
          <strong>{name}</strong>
          {project && <button type="button" className="xd-link" ref={trigger} onClick={() => { setDraft(name); setEditing(true) }}>Rename</button>}
        </span>
      </div>
    )
  }
  return (
    <p className="xd-name">
      <span>{lead}: <strong>{name}</strong></span>
      {project && (
        <button type="button" className="xd-link" ref={trigger} onClick={() => { setDraft(name); setEditing(true) }}>Rename</button>
      )}
    </p>
  )
}

// The files a category makes, one row each: the name as it will download, then what
// is in it. The row for the chosen file is marked. On the phone sheet a category with
// several files folds to one line ("4 files") that opens in place.
function Manifest({ rows, file, folded }) {
  const rowsId = useId()
  const [open, setOpen] = useState(false)
  const shown = !folded || open
  return (
    <div className="xd-man">
      {folded && (
        <button type="button" className="xd-man-t" aria-expanded={open} aria-controls={rowsId} onClick={() => setOpen((o) => !o)}>
          <span>{rows.length} files</span>
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" aria-hidden="true">
            <path d={open ? 'M6 15l6-6 6 6' : 'M6 9l6 6 6-6'} stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      )}
      <ul className="xd-man-rows" id={rowsId} hidden={!shown}>
        {rows.map((r) => (
          <li key={r.id} className="xd-man-row" aria-current={r.id === file ? 'true' : undefined}>
            <span className={`xd-man-n${r.plain ? ' is-plain' : ''}`}>{r.saved}</span>
            <span className="xd-man-d">{r.blurb}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

// The guidelines' own content fields (the name on every slide and the logo), as the Export menu's Edit content view shows them.
export function ContentFields({ name, project, onRenameState }) {
  const { design: working, updateDesign } = useProject()
  const hasLogo = Boolean(readLogo(working))
  const id = useId()
  const raw = working?.identity && typeof working.identity === 'object' ? working.identity : {}
  const value = (v) => (typeof v === 'string' ? v : '')
  const set = (key) => (e) => updateDesign({ identity: { [key]: e.target.value } })
  return (
    <>
      <label className="xd-name xd-name--field xk-in" htmlFor={`${id}-line`}>
        <span className="xd-name-l">Brand line</span>
        <input id={`${id}-line`} type="text" value={value(raw.line)} onChange={set('line')} maxLength={IDENTITY_LINE_MAX} autoComplete="off" />
      </label>
      <label className="xd-name xd-name--field xk-in" htmlFor={`${id}-about`}>
        <span className="xd-name-l">About the brand</span>
        <textarea id={`${id}-about`} rows={3} value={value(raw.description)} onChange={set('description')} maxLength={IDENTITY_DESCRIPTION_MAX} />
      </label>
      <NameLine field lead="Name on every page" name={name} project={project} onRenameState={onRenameState} />
      <BrandLogoField />
      {!hasLogo && <p className="xd-note">Until you add a logo, the logo pages show a placeholder.</p>}
    </>
  )
}

export default function ExportSteps({ cat, file, name, fileProject = '', project, strip, onRenameState, theme }) {
  const uid = useId()
  const { isPro } = useSubscription()
  const { design: working } = useProject()
  const design = useExportDesign()
  // The guidelines blurbs count the chosen theme's pages: a guidelines-only theme draws twelve, a kit its own count.
  const guidePages = pickerTheme(theme).guideCount
  const files = cat.files.map((id) => {
    const copy = copyOf(id)
    return { id, ...copy, blurb: typeof copy.blurb === 'function' ? copy.blurb(guidePages) : copy.blurb }
  })
  // A Pro kit is filed under its identity name when it has one (uiKitExport.js).
  const identityName = isPro ? readIdentity(design).name : ''
  // A themed zip is named for its theme; a themed PDF is not saved at all, it opens as a print document, so it carries no file name.
  const rows = files.map((f) => {
    if (!themedFile(f.id)) return { ...f, saved: formatFileName(f.id === 'kit' && identityName ? identityName : fileProject, f.id) }
    const zip = themedZipName(f.id === 'kit' && identityName ? identityName : fileProject, f.id, theme)
    return zip ? { ...f, saved: zip } : { ...f, saved: 'Print document', plain: true }
  })
  const themed = Boolean(themedFile(file))
  const showLayout = !themed && Boolean(cat.layouts) && liveTemplates(cat.layouts).length > 1
  const lead = NAME_LEAD[cat.preview]
  const hasLogo = Boolean(readLogo(working))

  let details = null
  if (cat.preview === 'book') {
    details = <><NameLine lead={lead} name={name} project={project} onRenameState={onRenameState} /><BrandLogoField /></>
  } else if (cat.preview === 'guidelines') {
    details = (
      <>
        <NameLine lead={lead} name={name} project={project} onRenameState={onRenameState} />
        <BrandLogoField />
        {!hasLogo && <p className="xd-note">Until you add a logo, the logo slides show a placeholder.</p>}
      </>
    )
  } else if (cat.preview === 'guide') {
    details = <NameLine lead={lead} name={name} project={project} onRenameState={onRenameState} />
  } else if (cat.preview === 'kit') {
    details = isPro
      ? <KitIdentityFields />
      : (
        <>
          <NameLine lead={lead} name={name} project={project} onRenameState={onRenameState} />
          <p className="xd-note">Pro adds your description and logo, and removes the UI L4B mark.</p>
        </>
      )
  }

  return (
    <>
      <section className="xd-step" aria-labelledby={`${uid}-file`}>
        <h3 className="xd-step-l" id={`${uid}-file`}>File</h3>
        <Manifest rows={rows} file={file} folded={strip && rows.length > 1} />
      </section>

      {showLayout && (
        <section className="xd-step" aria-labelledby={`${uid}-layout`}>
          <h3 className="xd-step-l" id={`${uid}-layout`}>Layout</h3>
          <p className="xd-note">PNG pages use one layout.</p>
        </section>
      )}

      {details && (
        <section className="xd-step" aria-labelledby={`${uid}-details`}>
          <h3 className="xd-step-l" id={`${uid}-details`}>Details</h3>
          {details}
        </section>
      )}
    </>
  )
}

// A file name with its middle cut when the dock is too narrow: the head shrinks with an ellipsis, the last 14 characters (the
// theme tail and ".zip") always stay. The full name is the tooltip and, on one line, the text itself.
const FN_TAIL = 14
function FileName({ name }) {
  return (
    <span className="xd-fn" title={name}>
      <span className="xd-fn-h">{name.slice(0, -FN_TAIL)}</span>
      <span className="xd-fn-t">{name.slice(-FN_TAIL)}</span>
    </span>
  )
}

// The line after a download: a tick, the file's name, and for a zip what is inside it.
function DownloadedLine({ file, holds }) {
  return (
    <span className="xd-done">
      <span className="xd-done-l">
        <svg className="xd-tick" viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
          <path d="M3.5 8.5l3 3 6-7" />
        </svg>
        <strong>Downloaded</strong>
      </span>
      {file && <> <FileName name={file} /></>}
      {holds && <> <span className="xd-holds">The zip holds {holds}.</span></>}
    </span>
  )
}

// The dock: what the click will make, then the buttons. The status line is one live
// region, mounted empty; an error is its own alert. A Pro file says the same thing
// whether the click goes to checkout or to /plans (one offer, one wording; the page
// it lands on carries the price). The work in progress is said on the button only.
// `onPrimary` decides what the click does: after an export it is "Done" and closes the
// dialog, and `onAnother` is the other way on, back to the file step. After a 429 the
// button counts `retryIn` seconds down (aria-disabled, and still readable), then is live again.
export function ExportDock({ cat, file, theme, busy, stage, error, notice, done, retryIn = 0, onPrimary, onAnother, onCopy, primaryRef, locked: lockedBy, signingIn = false, onSignIn, templates = null }) {
  const { isPro, planKnown } = useSubscription()
  const { user } = useAuth()
  const checking = planKnown === false
  const locked = lockedBy ?? (cat.pro && !isPro)
  const { guideCount: allPages, name: themeName } = pickerTheme(theme)
  // The whole book of the free kit, for an account that is not Pro (null for every other theme, and while no kit is free).
  const freeKitPages = !isPro && cat.preview === 'guidelines' ? freePagesOf(theme) : null
  const waiting = retryIn > 0
  const doneInfo = done && typeof done === 'object' ? done : null
  const savedFile = doneInfo?.file || doneInfo?.filename || ''

  let line
  if (error || busy) line = null
  else if (notice) line = <><strong>{notice.lead}</strong> {notice.detail}</>
  else if (done) {
    line = doneInfo?.opened
      ? <><strong>Opened</strong> in a new tab. {PRINT_LINE}</>
      : <DownloadedLine file={savedFile} holds={zipHolds(file, theme)} />
  } else if (checking) line = 'Checking your plan…'
  else if (locked) {
    // The bundle has no free, marked version, so "no watermark" would promise a difference that isn't there.
    line = cat.preview === 'bundle' ? <><strong>Pro</strong> unlocks the app-ready bundle.</>
      : cat.preview === 'kit' || cat.preview === 'guidelines' ? <><strong>Pro template.</strong> {freeInPlaceLine(cat.preview)}</>
        : file === 'book-png' ? <>Brand book pages as PNG, light and dark. <strong>Included in Pro.</strong></>
          : file === 'book' || file === 'book-html' ? <>Brand book PDF and HTML, light and dark. <strong>Included in Pro.</strong></>
            : <><strong>Pro</strong> unlocks this file.</>
  } else if (isPro) {
    // What the file holds, in the words the download line uses; a file with nothing to count says only that it is included.
    const holds = zipHolds(file, theme)
    line = holds ? <><strong>Included in Pro.</strong> The zip holds {holds}.</>
      : file === 'guidelines' ? <><strong>Included in Pro.</strong> All {allPages}.</>
        : <strong>Included in Pro.</strong>
  }
  else if (freeKitPages && !user) line = <><strong>Free with an account.</strong> Log in to export the whole {freeKitPages}-page {themeName} book, with a small ‘Made with UI L4B’ credit.</>
  else if (freeKitPages) line = <><strong>Free.</strong> The whole {freeKitPages}-page {themeName} book, with a small ‘Made with UI L4B’ credit.</>
  else if (!user) line = <><strong>Free with an account.</strong> The file carries a small ‘Made with UI L4B’ credit.</>
  else if (cat.preview === 'code') line = <><strong>Free.</strong> {CREDIT_LINE[file] || CREDIT_LINE.css}</>
  else line = <><strong>Free.</strong> The file carries a small ‘Made with UI L4B’ mark.</>

  let label = copyOf(file).action
  if (busy) label = busyLabel(file, stage)
  else if (checking) label = 'Checking your plan…'
  else if (waiting) label = `Try again in ${retryIn >= 60 ? `${Math.floor(retryIn / 60)}:${String(retryIn % 60).padStart(2, '0')}` : `${retryIn}s`}`
  else if (locked) label = 'Upgrade to Pro'
  else if (done) label = 'Done'
  else if (error) label = 'Try again'
  else if (!user) label = 'Log in to export'
  // Say that nothing was saved, unless the message already does.
  const errorText = error ? (/nothing was|wasn.t made/i.test(String(error)) ? error : `${error} Nothing was downloaded.`) : ''

  // The sign-in step takes the dock over: the same form as the account dialog, in place.
  if (signingIn) return <div className="xd-dock xd-dock--signin"><ExportSignIn onDone={onSignIn} /></div>

  return (
    <div className="xd-dock">
      <div className="xd-dock-line">
        <p className="xd-status" role="status" aria-live="polite">{line}</p>
        {error && (
          <p className="xd-error" role="alert">
            <svg className="xd-error-icon" viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true" focusable="false">
              <circle cx="8" cy="8" r="6.25" />
              <path d="M8 4.75v3.75M8 11h.01" />
            </svg>
            <span>{errorText}</span>
          </p>
        )}
      </div>
      <div className="xd-dock-acts">
        {templates && (
          <button type="button" className="btn xd-act xd-templates" onClick={templates.onClick} aria-pressed={templates.open} disabled={busy}>
            {templates.open ? 'Back to preview' : 'View templates'}
          </button>
        )}
        {cat.preview === 'code' && (
          <button type="button" className="btn xd-act" onClick={onCopy} disabled={busy}>
            Copy file
          </button>
        )}
        {done && !busy && (
          <button type="button" className="btn btn-ghost xd-act xd-act--quiet" onClick={onAnother}>
            Export another file
          </button>
        )}
        <button type="button" className="btn btn-accent xd-act xd-primary" ref={primaryRef} onClick={onPrimary} disabled={busy || checking} aria-disabled={waiting || undefined} data-busy={busy ? '' : undefined} aria-busy={busy ? 'true' : undefined}>
          {busy && <span className="xd-spin" aria-hidden="true" />}
          {label}
        </button>
      </div>
    </div>
  )
}
