import { exportMade } from '../../utils/productEvents'
import { useEffect, useRef, useState } from 'react'
import { useProModal } from '../../contexts/ProModalContext'
import useKitPageExport, { KIT_PAGE_PNG } from '../../hooks/useKitPageExport'
import useAfter from '../../hooks/useAfter'
import useColourPage from './useColourPage'
import { themedFileIsPro, themeForFile } from '../../config/exportThemePicker'
import { kitPageFor } from '../../config/kitToolPages'
import { samplePageUrl } from '../../config/exportKitMenu'
import { FREE_KIT } from '../../data/exportThemes'
import { FAILED_LINE, LIMIT_LINE, SLOW_AFTER_MS, SLOW_LINE } from '../../utils/exportRefusal'
import { KIT_PAGE_PRO, ScaledPage } from './KitPageSheet'
import { KitCards } from './KitRail'
import { ICON } from './KitStage'

// "This palette" in the Export screen: the palette as one picture (the kit's colour page, as the tool's PNG sheet makes it) or as the
// CSS the builder copies. It takes the same two places as the brand kit: a stage and the choices.

const FILES = [
  { id: 'image', name: 'Image', use: 'PNG for slides, posts and chats', draw: 'M3 5h18v14H3zM3 16l5-5 4 4 3-3 6 5' },
  { id: 'code', name: 'Code', use: 'CSS to paste into your site', draw: 'M8 7l-5 5 5 5M16 7l5 5-5 5' },
]
const TICK = 'm5 12.5 4.5 4.5L19 7'
const STOP = 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7.5v5.5M12 16.4v.1'
const CLOCK = 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3.5 2'
const CREDIT = 'a “Made with UI\u00a0L4B” credit.'

const Icon = ({ d, size = 20, sw = 2.2 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>
)

/** The CSS as it is copied, a colour square beside each line that names a colour. */
const CssView = ({ css }) => (
  <div className="xk-css" tabIndex={0} role="region" aria-label="Your CSS">
    {css.split('\n').map((line, n) => {
      const hex = /:\s*(#[0-9a-f]{3,8});/i.exec(line)?.[1]
      return <div key={n}>{hex && <i aria-hidden="true" style={{ background: hex }} />}{line || ' '}</div>
    })}
  </div>
)

export default function PaletteExport({ kit, onKit, isPro, checking, design, name, owner, css, desk, primaryRef, onClose, onStop, onRunState, big, setBig }) {
  const { openProModal } = useProModal()
  const exporter = useKitPageExport()
  const { busy, done, error, retryIn, reset } = exporter
  const [file, setFile] = useState('image')
  const [copied, setCopied] = useState('')
  const code = file === 'code'
  const locked = !code && !checking && !isPro && themedFileIsPro('guidelines', kit.id)
  const allowed = !locked && (kit.id === FREE_KIT || isPro)
  const colour = useColourPage({ kit: kit.id, allowed: allowed && !code, design, name, owner })
  const sample = locked ? samplePageUrl(kit, '16x9', Math.max(1, kit.sample.names.indexOf(kit.own.names[kitPageFor('palette', kit.id)]) + 1)) : ''
  const picked = FILES.find((f) => f.id === file)
  const wait = !code && retryIn > 0 ? `Try again in ${retryIn}s` : ''
  const run = code ? '' : busy ? 'making' : done ? 'done' : error ? 'failed' : ''
  const slow = useAfter(busy, SLOW_AFTER_MS)

  // Escape cancels a picture being made, or leaves the bigger picture, before it closes the screen.
  useEffect(() => {
    onStop(busy ? reset : big ? () => setBig(false) : null)
    return () => onStop(null)
  }, [busy, reset, big, setBig, onStop])
  // The bigger picture takes the focus to its heading, and gives it back to the picture's own button.
  const sheet = useRef(null)
  const wasBig = useRef(big)
  useEffect(() => {
    if (wasBig.current === big) return undefined
    wasBig.current = big
    const raf = requestAnimationFrame(() => {
      const root = sheet.current?.closest('.xk')
      root?.querySelector(big ? '.xk-title' : '.xk-seeall')?.focus({ preventScroll: true })
    })
    return () => cancelAnimationFrame(raf)
  }, [big])
  useEffect(() => { onRunState(run) }, [run, onRunState])

  // Focus goes to what making, done and failed say, and back to the main button after them.
  const [ran, setRan] = useState('')
  useEffect(() => {
    if (ran === run) return undefined
    const raf = requestAnimationFrame(() => {
      setRan(run)
      ;(run ? document.getElementById('xk-run-h') : primaryRef.current)?.focus({ preventScroll: true })
    })
    return () => cancelAnimationFrame(raf)
  }, [run, ran, primaryRef])

  const pickKit = (id) => { if (!busy) { reset(); onKit(id) } }
  const pickFile = (id) => { reset(); setCopied(''); setFile(id) }
  const toPrimary = () => requestAnimationFrame(() => primaryRef.current?.focus({ preventScroll: true }))
  const copy = async () => {
    try { await navigator.clipboard.writeText(css); setCopied('CSS copied.'); exportMade('copy', { tool: 'palette' }) } catch { setCopied('Copying didn’t work. Select the text and copy it.') }
  }
  // Cancel gives its place back to this button, so the second click of a double-click never starts an export.
  const go = (e) => {
    if (e?.detail > 1) return
    if (code) { copy(); return }
    if (checking || wait) return
    if (locked) { onClose(); openProModal({ ...KIT_PAGE_PRO, gate: KIT_PAGE_PRO.gate }); return }
    exporter.run({ theme: kit.id, pageId: kitPageFor('palette', kit.id), design, projectName: name })
  }

  let label = code ? 'Copy CSS' : 'Download image'
  let msg = code ? 'Free to copy. No login.' : isPro ? 'In your colours, with no credit line.' : `Free. No login. Has ${CREDIT}`
  if (checking && !code) { label = 'Checking your plan…'; msg = '' }
  else if (locked) label = 'See what Pro adds'
  else if (wait) { label = wait; msg = LIMIT_LINE }
  if (copied) msg = copied

  const stage = (
    <section className="xk-st" aria-label="Preview" key="stage">
      {desk && <div className="xk-sbar" />}
      <div className="xk-tv" ref={sheet} {...(big ? { 'data-big': '', tabIndex: 0, role: 'group', 'aria-label': 'Picture, slides sideways' } : {})}>
        {code ? <CssView css={css} /> : (
          <div className="xk-sheet">
            <ScaledPage html={colour.html} sample={sample} loading={allowed && !colour.html && !colour.failed} label title={locked ? `${kit.name} page, sample` : 'Your colours'} />
            {colour.failed && !locked && (
              <div className="xk-miss" role="status"><p>The preview didn’t load.</p><button type="button" className="xk-link" onClick={colour.retry}>Try again</button></div>
            )}
          </div>
        )}
      </div>
      {!(code && desk) && !big && (
        <div className="xk-tcap">
          <p>{code ? picked.use : locked ? `${kit.name} sample` : <>{!desk && 'PNG, '}<span>{KIT_PAGE_PNG.width} × {KIT_PAGE_PNG.height}</span></>}</p>
          {!desk && !code && !run && (locked || colour.html) && <button type="button" className="xk-seeall" onClick={() => setBig(true)}><Icon d="M14 4h6v6M20 4l-7 7M10 20H4v-6M4 20l7-7" size={18} sw={2} />See it bigger</button>}
        </div>
      )}
      {desk && <div className="xk-rt"><button type="button" className="xk-ib" aria-label="Close" onClick={onClose}><Icon d={ICON.x} size={16} sw={2} /></button></div>}
    </section>
  )

  const kits = !code && (
    <div className="xk-kits" key="kits">
      <h3 className="xk-lb xk-lb--kit">Kit <span>shown in our brand</span></h3>
      <KitCards kitId={kit.id} onKit={pickKit} isPro={isPro} loading={checking} />
    </div>
  )
  const files = (
    <div className="xk-files" key="files">
      {desk ? (
        <>
          <h3 className="xk-lb">File <span>{picked.use}</span></h3>
          <div className="xk-tiles xk-n2" role="group" aria-label="File">
            {FILES.map((f) => <button key={f.id} type="button" className="xk-tile" aria-pressed={f.id === file} onClick={() => pickFile(f.id)}><Icon d={f.draw} size={26} sw={1.8} />{f.name}</button>)}
          </div>
        </>
      ) : (
        <div className="xk-seg xk-big" role="group" aria-label="File">
          {FILES.map((f) => <button key={f.id} type="button" aria-pressed={f.id === file} onClick={() => pickFile(f.id)}>{f.name}</button>)}
        </div>
      )}
    </div>
  )

  const panel = run && (
    <section className={`xk-run ${run} ${wait ? 'is-wait' : ''}`} {...(wait ? { role: 'group', 'aria-labelledby': 'xk-run-h', 'aria-describedby': 'xk-run-p' } : { role: run === 'failed' ? 'alert' : 'status' })}>
      {run === 'making' && (
        <>
          <h3 id="xk-run-h" tabIndex={-1}>Making your image</h3>
          <p>{slow ? SLOW_LINE : 'Keep this open until it’s done.'}</p>
          <div className="xk-bar" role="progressbar" aria-label="Making your image"><span /></div>
          <button type="button" className="xk-primary xk-hollow ui-pill-out" ref={primaryRef} onClick={(e) => { if (e.detail > 1) return; reset(); toPrimary() }}>Cancel</button>
        </>
      )}
      {run === 'done' && (
        <>
          <h3 id="xk-run-h" tabIndex={-1}><Icon d={TICK} />Image downloaded</h3>
          <p>{done.file} is in your downloads.</p>
          <button type="button" className="xk-primary" ref={primaryRef} onClick={() => { reset(); toPrimary() }}>Get another file</button>
        </>
      )}
      {run === 'failed' && (
        <>
          <h3 id="xk-run-h" tabIndex={-1}><Icon d={wait ? CLOCK : STOP} />{wait ? 'A short wait, then export again' : `Your image ${error === FAILED_LINE ? 'didn’t build' : 'isn’t ready'}`}</h3>
          <p id="xk-run-p">{error === FAILED_LINE ? 'Nothing was downloaded. Try again.' : error}</p>
          <div className="xk-ways"><button type="button" className="xk-link" onClick={() => { reset(); toPrimary() }}>Change file</button></div>
          <button type="button" className="xk-primary" ref={primaryRef} aria-disabled={wait ? true : undefined} onClick={go}>{wait || 'Try again'}</button>
        </>
      )}
    </section>
  )

  const choices = (
    <div className="xk-ch" key="choices">
      <div className="xk-ch-in" inert={!!run || undefined}>
        <section className="xk-mid xk-pk" aria-label="Export options">
          <div className="xk-opt">{desk ? [files, kits] : [kits, files]}</div>
        </section>
        <footer className="xk-ft">
          <p className="xk-sr" role="status">{locked ? `Your colours in ${kit.name}, with Pro.` : ''}</p>
          {locked ? (
            <section className="xk-gate" aria-labelledby="xk-gate-h">
              <p id="xk-gate-h" tabIndex={-1}>Your colours in {kit.name}, with Pro.</p>
              {desk && <button type="button" className="xk-link" onClick={() => { pickKit(themeForFile('guidelines', FREE_KIT)); toPrimary() }}>Use Toolbook, free</button>}
            </section>
          ) : msg && <p className="xk-msg" role="status">{msg}</p>}
          <button type="button" className="xk-primary" ref={run ? undefined : primaryRef} aria-disabled={(checking && !code) || wait ? true : undefined} onClick={go}>{label}</button>
        </footer>
      </div>
      {panel}
    </div>
  )

  return desk ? [choices, stage] : big ? [stage] : [stage, choices]
}
