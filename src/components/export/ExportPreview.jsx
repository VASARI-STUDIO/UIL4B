import { useId, useMemo, useState } from 'react'
import { useAuth } from '../../contexts/AuthContext'
import { defaultTemplate } from '../../config/exportTemplates'
import { pickerTheme, themedFile, themedFileIsPro } from '../../config/exportThemePicker'
import ExportFormatSwitch from '../ExportFormatSwitch'
import ExportProPreview from '../ExportProPreview'
import ExportFreePreview from './ExportFreePreview'
import ExportStage from './ExportStage'
import ExportKitPrompt from './ExportKitPrompt'
import ExportPageGallery from './ExportPageGallery'
import usePageCarousel from './usePageCarousel'
import useLivePage from './useLivePage'
import { pagesOf } from './exportPages'
import { brandOf, syncPreviewOwner } from './exportPreviewClient'
import useSettled from '../../hooks/useSettled'

// The work area of the Export dialog: the main picture, the file switch and the "Show the sample" box under it, and the
// gallery of pages beside it (under it on a phone).
//
// A themed file (the guidelines, the book, the UI kit) shows one page of the chosen template. It is drawn with the person's brand
// from the server (useLivePage) when that is on offer; "Show the sample" swaps to the stock picture, and the box is ticked
// and disabled when only the stock picture exists (signed out, a Pro template on a free plan, or no live preview yet). A template
// the account cannot export is drawn as a sample in every document, the UI kit included: its 1x picture under a tiled mark, with no retina version.
// A file with no templates shows its own preview in the stage, and has no gallery.
// The page opened at its own size in a tab of its own. The document carries its own policy (no script, nothing fetched), so it may be a blob.
function openFullSize(html) {
  const url = URL.createObjectURL(new Blob([html], { type: 'text/html' }))
  window.open(url, '_blank', 'noopener')
  setTimeout(() => URL.revokeObjectURL(url), 60000)
}

// What a Code file holds: the four semantic roles' colours alone, or the whole system. Passed to the file's builder as `scope`.
const SCOPES = [{ id: 'semantic', label: 'Semantic colours only' }, { id: 'system', label: 'Whole system' }]

// A 12px arrow out of a box, after the words: the page opens in a tab of its own.
const ExternalGlyph = () => (
  <svg className="xd-full-glyph" viewBox="0 0 12 12" width="12" height="12" fill="none" aria-hidden="true" focusable="false">
    <path d="M5 2.5H3.5a1 1 0 0 0-1 1v5a1 1 0 0 0 1 1h5a1 1 0 0 0 1-1V7M7 2.5h2.5V5M9.5 2.5L5.5 6.5" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
)

function PlainPreview({ cat, file, name, fileProject, isPro, design, chosen, scope, locked }) {
  const kind = cat.preview
  if (kind === 'book' || kind === 'guidelines') {
    // The book as page images has its own single layout, so it shows the default one.
    const template = file === 'book-png' ? defaultTemplate('book') : chosen[cat.layouts]
    return (
      <div className={`xd-frame xd-frame--${kind}`}>
        <ExportProPreview kind={kind} template={template} design={design} projectName={name} blurred={!isPro} showLock={false} fit />
      </div>
    )
  }
  return (
    <div className="xd-prev">
      <ExportFreePreview kind={kind} file={file} watermark={!isPro && !locked} project={fileProject} scope={scope} locked={locked} />
    </div>
  )
}

export default function ExportPreview({ cat, file, files, onFile, themeId, name, fileProject, isPro, checking, design, chosen, scope, onScope, locked = false, wayOut = null, onWayOut }) {
  const { user } = useAuth()
  // Before any page is read from memory: a sign-out, another account or a change of plan empties what the last one was shown.
  syncPreviewOwner(user?.uid, isPro)
  const kind = cat.preview
  const shown = pickerTheme(themeId)
  const pages = useMemo(() => (themedFile(file) ? pagesOf(themeId, kind) : []), [file, themeId, kind])
  // A themed file whose theme has no stock pages for it (the themed style guide) shows its document's plain preview.
  const themed = pages.length > 0
  const [carousel, dispatch] = usePageCarousel(pages.length, `${themeId}|${cat.id}`)
  const page = pages[Math.min(carousel.index, pages.length - 1)] || null

  // Whether the viewer may export this template. A template they cannot export is drawn as a 1x sample under the mark, in every document.
  const proTemplate = themed && !isPro && themedFileIsPro(file, themeId)
  const [stock, setStock] = useState(false)
  // The project's own name, as typed; the 'Design System' stand-in is for the unnamed and must not stand in the brand, where it would
  // print on a project that has a name (the server has its own wording for none).
  const typed = useMemo(() => brandOf(design, fileProject), [design, fileProject])
  const brand = useSettled(typed)
  const live = useLivePage({ enabled: Boolean(user) && !proTemplate && !checking && themed && !stock, theme: themeId, page: page?.id, brand })
  // The server's 403 is the account's real plan. When it disagrees with the plan this screen holds, the page is treated as a Pro
  // template: the sample with the Pro mark, and the default template one click away.
  const refused = live.status === 'upgrade'
  // A signed-in person whose plan is still being read is waiting for their own page, as one whose page is being drawn is: plain tiles,
  // never the sample brand's pictures. Whether the template is Pro is not known yet, so no sample mark either.
  const waiting = checking && Boolean(user) && !stock
  const sample = (proTemplate || refused) && !waiting
  const noLive = !user || proTemplate || checking || live.status === 'unavailable' || refused
  // A guideline kit that is Pro only: the dialog's own Pro prompt stands where the stage would (ExportKitPrompt).
  const kitPrompt = proTemplate && !checking && Boolean(shown.v2)
  const showStock = stock || (noLive && !waiting)
  const shownLive = !showStock && live.status === 'ok'
  const drawing = live.status === 'loading'
  // Why the stock picture is showing, or that the live page is on its way: one line under the stage, and the reason the box below it is disabled.
  const statusId = useId()
  let status = ''
  if (kitPrompt) status = ''
  else if (themed) {
    if (checking) status = 'Checking your plan…'
    else if (!user) status = 'Log in to see this page with your brand. Showing the sample.'
    // A file that is Pro whatever its template (the brand book) is not a Pro template.
    else if (sample) status = cat.pro ? 'Pro file: showing the sample.' : 'Pro template: showing the sample.'
    else if (live.status === 'unavailable') status = 'Live preview unavailable. Showing the sample.'
    else if (drawing) status = 'Drawing your brand…'
  }

  const hold = (on) => dispatch({ type: 'hover', on })
  const stage = themed
    ? <ExportStage page={page} theme={shown} sample={sample} locked={(proTemplate && !checking) || refused} badge={cat.pro ? 'Pro file' : 'Pro template'} html={shownLive ? live.html : ''} expectLive={!showStock && (drawing || waiting)} loading={(drawing || waiting) && !showStock} />
    : <ExportStage plain={<PlainPreview cat={cat} file={file} name={name} fileProject={fileProject} isPro={isPro} design={design} chosen={chosen} scope={scope} locked={locked} />} />
  return (
    <div className="xd-work" data-pages={pages.length > 1 ? 'many' : 'one'}>
      <div
        className="xd-stagecol"
        onMouseEnter={() => hold(true)}
        onMouseLeave={() => hold(false)}
        onFocus={() => hold(true)}
        onBlur={() => hold(false)}
      >
        {kitPrompt
          ? <ExportKitPrompt theme={shown} fallback={stage} />
          : stage}
        {(themed || wayOut) && (
          <div className="xd-meta">
            {themed && <p className="xd-stage-status" id={statusId} aria-live="polite">{status}</p>}
            {shownLive && <button type="button" className="xd-full" onClick={() => openFullSize(live.html)} aria-label="Open full size, in a new tab">Open full size<ExternalGlyph /></button>}
            {wayOut && <button type="button" className="xd-link xd-wayout" onClick={onWayOut}>{wayOut.label}</button>}
          </div>
        )}
        <div className="xd-under">
          {themed && !noLive && (
            <label className="xd-stock">
              <input type="checkbox" checked={showStock} onChange={(e) => setStock(e.target.checked)} />
              <span>Show the sample</span>
            </label>
          )}
          {files.length > 1 && (
            <ExportFormatSwitch
              label={`${cat.name} file type`}
              options={files.map((f) => ({ id: f.id, label: f.label }))}
              value={file}
              onChange={onFile}
            />
          )}
          {onScope && (
            <ExportFormatSwitch
              label="Colours in the file"
              options={SCOPES}
              value={scope}
              onChange={onScope}
            />
          )}
        </div>
      </div>
      {pages.length > 1 && (
        <div
          className="xd-galcol"
          onMouseEnter={() => hold(true)}
          onMouseLeave={() => hold(false)}
          onFocus={() => hold(true)}
          onBlur={() => hold(false)}
        >
          <ExportPageGallery pages={pages} state={carousel} dispatch={dispatch} sample={sample} neutral={!showStock} />
        </div>
      )}
    </div>
  )
}
