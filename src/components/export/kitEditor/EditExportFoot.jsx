import { useEffect, useRef } from 'react'
import { fileLine } from '../../../utils/kitEdits/editorModel.js'
import { LIMIT_LINE, failureMessage } from '../../../utils/exportRefusal'
import { FREE_KIT } from '../../../data/exportThemes'
import ColourSave from './ColourSave'
import EditFoot from './EditFoot'
import ResetNote from './ResetNote'

// The foot of the kit editor: the save line, what the file will hold and what changed in it, and the export button.
export default function EditExportFoot({ kit, ed, store, colours, runner, project, online, web, file, shape, pages, checking, blocked, isPro, signedIn, primaryRef, go, onFreeKit, onWebsite }) {
  const { busy, done, error, notice, retryIn } = runner
  const doneInfo = done && typeof done === 'object' ? done : null
  const savedFile = doneInfo?.file || doneInfo?.filename || ''
  const isPdf = !web && file === 'PDF'
  const counted = !web && file === 'PNG'
  const shownPages = ed.ready && ed.shape === 'project' ? ed.counts.total : pages
  const changed = fileLine(ed.changedPages, colours.unsaved, Object.keys(ed.edits.text).length > 0)
  const what = web ? 'website' : `${shape === 'a4-portrait' ? 'A4' : 'Wide'} ${file}${shownPages ? `, ${shownPages} ${shownPages === 1 ? 'page' : 'pages'}` : ''}`
  let label = web ? 'Export website' : `Export ${file}`
  let msg = ''
  let tone = ''
  let disabled = false
  if (busy) { label = 'Exporting'; disabled = true; msg = counted ? 'Drawing your pages…' : isPdf ? 'Drawing your pages. A print window opens when they’re ready.' : 'Making your file…' }
  else if (checking) { label = 'Checking your plan…'; disabled = true }
  else if (retryIn > 0) { label = `Try again in ${retryIn >= 60 ? `${Math.floor(retryIn / 60)}:${String(retryIn % 60).padStart(2, '0')}` : `${retryIn}s`}`; disabled = true; msg = error || LIMIT_LINE; tone = 'err' }
  else if (blocked) label = 'Get Pro'
  else if (error) { label = 'Try again'; tone = 'err'; msg = failureMessage(error, web) }
  else if (done) { label = 'Done'; tone = 'ok'; msg = notice ? `${notice.lead} ${notice.detail}` : doneInfo?.opened ? 'The print window is open. Choose Save as PDF, then Save.' : savedFile ? `${savedFile} is in your downloads.` : 'Your file is in your downloads.' }
  else if (!online) { disabled = true; msg = 'Export comes back when you’re connected.' }
  else if (!signedIn) { label = 'Log in to export'; msg = 'Log in to download Toolbook. It’s free.' }
  else if (!isPro) msg = 'Free, with a small “Made with UI L4B” line.'
  if (!busy && !done && !error && notice) msg = `${notice.lead} ${notice.detail}`

  const showGate = blocked && !busy && !done
  // With larger text the foot is taller, or part of the page: what the export says comes on screen with its buttons.
  const btns = useRef(null)
  const said = busy ? '' : error ? 'failed' : done ? 'done' : ''
  useEffect(() => {
    if (!said || !btns.current?.closest('.xk')?.hasAttribute('data-large')) return undefined
    const raf = requestAnimationFrame(() => btns.current?.scrollIntoView({ block: 'nearest' }))
    return () => cancelAnimationFrame(raf)
  }, [said])
  const press = (e) => { if (!disabled) go(e) }

  return (
    <>
      {busy && <div className="xk-bar"><span /></div>}
      <ResetNote note={ed.resetNote} onUndo={ed.undoReset} onDone={ed.dismissReset} />
      <div className="xk-lines">
        <ColourSave colours={colours} />
        <EditFoot kit={kit} store={store} online={online} projectName={project?.name} />
      </div>
      {showGate ? (
        <section className="xk-gate" aria-labelledby="xk-gate-h">
          <div>
            <h2 id="xk-gate-h" tabIndex={-1}>Your brand in {kit.name}, with Pro</h2>
            <p>Every page, drawn with your brand, with no credit line.</p>
          </div>
          <dl>
            <dt>Free</dt><dd>Toolbook in full, with a small “Made with UI L4B” line.</dd>
            <dt>Pro</dt><dd>All four kits, with no credit line.</dd>
          </dl>
        </section>
      ) : (
        <div className="xk-tx">
          <p className="xk-fileline"><b>{kit.name}</b>, {what}{'\u00a0· '}<span className="xk-nw">{changed}</span></p>
          {msg && <p className={`xk-msg ${tone}`} role={tone === 'err' ? 'alert' : 'status'} aria-live="polite">{tone === 'ok' && <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7" /></svg>}<span>{msg}</span></p>}
        </div>
      )}
      <div className="xk-btns" ref={btns}>
        {showGate && kit.id !== FREE_KIT && <button type="button" className="xk-quiet" onClick={onFreeKit}>Use Toolbook instead</button>}
        {!showGate && error && !web && !busy && <button type="button" className="xk-quiet" onClick={() => { runner.reset(); onWebsite() }}>Export the website instead</button>}
        {!showGate && done && !busy && <button type="button" className="xk-quiet" onClick={() => runner.reset()}>Get another file</button>}
        {showGate
          ? <button type="button" className="xk-primary" ref={primaryRef} onClick={go}>Get Pro</button>
          : <button type="button" className="xk-primary" ref={primaryRef} aria-disabled={disabled || undefined} aria-busy={busy || undefined} onClick={press}>{label}</button>}
      </div>
    </>
  )
}
