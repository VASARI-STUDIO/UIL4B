import { useEffect, useRef, useState } from 'react'
import { PNG_SIZES, USES, capsFor } from '../../utils/gradientCapabilities.js'
import { gradientSlug } from '../../utils/gradientExport.js'
import { MAX_PNG_SIDE, PNG_PRESET_SIZES, customPngSize, pngSizeFor } from '../../utils/gradientPng.js'
import { CopyLabel, useCopied } from './CopyLabel.jsx'
import { COPY_LABELS, codeText, downloadPng, downloadSvg, hasTailwind } from './exportActions.js'
import { Icon } from './Icons.jsx'
import { Pills } from './Panel.jsx'

const CLOSE_MS = 150
const SCALES = [[1, '1x'], [2, '2x', true], [4, '4x', true], ['c', 'Custom', true]]

/** The row a use opens on: its own PNG size, or the code it is for. */
export function defaultSelection(state, use) {
  const def = USES[use].exp.def
  if (def !== 'png') return def
  const sizes = PNG_SIZES[use]
  const [w, h] = use === 'post' && state.ratio === '1:1' ? sizes[1] : sizes[0]
  return `png:${w}x${h}`
}

/**
 * Every format in one list: code to copy, SVG and PNG to download. The use's own
 * row is preselected. `guard(kind)` runs before an export and returns false to stop
 * it (a Free account with grain, a signed-out download); `onPro(feature, value)` is
 * called when a Free account presses Download on a Pro size (the size row itself selects).
 */
export function ExportDialog({ use, state, isPro, signedOut, guard, onPro, toast, onClose, writeCode }) {
  const dlg = useRef(null)
  const closing = useRef(false)
  const caps = capsFor(state.type, use)
  const mesh = state.type === 'mesh'
  const [sel, setSel] = useState(() => defaultSelection(state, use))
  const [scale, setScale] = useState(1)
  const [custom, setCustom] = useState({ w: 2048, h: 2048 })
  const [busy, setBusy] = useState(false)
  const { copied, copy } = useCopied(writeCode)

  useEffect(() => {
    const d = dlg.current
    if (d && !d.open) d.showModal()
    return () => { if (d?.open) d.close() }
  }, [])

  const close = () => {
    const d = dlg.current
    if (closing.current || !d) return
    closing.current = true
    const reduce = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches
    if (reduce) { onClose(); return }
    d.classList.add('gu-is-closing')
    setTimeout(onClose, CLOSE_MS)
  }

  const tw = hasTailwind(state, use)
  const isPng = sel.startsWith('png:')
  const base = isPng ? sel.slice(4).split('x').map(Number) : null
  const [cw, ch] = customPngSize(custom.w, custom.h)
  const sized = !base ? null : scale === 'c' ? { w: cw, h: ch, capped: false } : pngSizeFor(base, scale)
  const effective = sized && [sized.w, sized.h]
  const capped = !!sized?.capped
  const label = COPY_LABELS[sel] || (sel === 'svg' ? 'Download SVG' : `Download PNG ${effective?.[0]} x ${effective?.[1]}`)
  const code = sel === 'css' || sel === 'cssvar' || sel === 'tw'

  const go = async () => {
    if (busy) return
    // A larger size selects and shows its pixels; the Download press is the catch.
    if (isPng && scale !== 1 && !isPro && onPro) { onPro('pngScale', { scale, w: effective[0], h: effective[1] }); return }
    if (!(await guard(code ? sel : sel === 'svg' ? 'svg' : 'png'))) return
    if (code) {
      if (!(await copy(codeText(sel, state, use)))) toast?.('Copy did not work. Select the code in the panel and copy it', 'error')
      return
    }
    if (sel === 'svg') {
      if (!downloadSvg(state, use)) toast?.('This gradient has no SVG form. Download a PNG instead', 'info')
      return
    }
    setBusy(true)
    try { await downloadPng(state, use, effective[0], effective[1]) } catch { toast?.('The PNG could not be made. Try a smaller size', 'error') } finally { setBusy(false) }
  }

  const onKeys = (e) => {
    const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key]
    if (!step || !e.target.matches('[role="radio"]')) return
    const all = [...dlg.current.querySelectorAll('[role="radio"]')]
    const next = all[(all.indexOf(e.target) + step + all.length) % all.length]
    e.preventDefault()
    next.focus()
    next.click()
  }

  const row = (id, name, sub) => <button
    key={id}
    type="button"
    className="gu-fmt"
    role="radio"
    aria-checked={sel === id}
    tabIndex={sel === id ? 0 : -1}
    onClick={() => setSel(id)}
  ><span className="gu-fn"><span>{name}</span><small>{sub}</small></span><Icon name="check" className="gu-ck" /></button>

  const slug = gradientSlug(state.name)
  return <dialog
    ref={dlg}
    className="gu-dlg gu-sheetd"
    aria-labelledby="gu-xd-t"
    onCancel={(e) => { e.preventDefault(); close() }}
    onClick={(e) => { if (e.target === dlg.current) close() }}
  >
    <div className="gu-xd-card" role="group" aria-labelledby="gu-xd-t">
      <div className="gu-xd-head">
        <h2 id="gu-xd-t">Export</h2>
        <button type="button" className="gu-xd-x" aria-label="Close" onClick={close}><Icon name="x" /></button>
      </div>
      <div className="gu-xd-scroll" onKeyDown={onKeys}>
        <p className="gu-xd-g" id="gu-xg1">Code</p>
        <div role="radiogroup" aria-labelledby="gu-xg1">
          {row('css', 'Copy CSS', mesh ? 'Close match: the PNG is smoother' : 'A background rule with an OKLCH line')}
          {caps.exports.cssVar && row('cssvar', 'Copy CSS variable', `--gradient-${slug}`)}
          {caps.exports.tailwind && tw && row('tw', 'Copy Tailwind', 'Arbitrary value, plus the v4 utility when it fits')}
        </div>
        <p className="gu-xd-g" id="gu-xg2">Image</p>
        <div role="radiogroup" aria-labelledby="gu-xg2">
          {caps.exports.svg && row('svg', 'SVG', 'Vector, at the scene size')}
          {PNG_PRESET_SIZES.map(([w, h, name]) => row(`png:${w}x${h}`, `PNG ${w} x ${h}`, name))}
        </div>
        {isPng && <div className="gu-xd-opts">
          <Pills label="Size" value={scale} options={SCALES} onPick={setScale} />
          {scale === 'c' && <div className="gu-row">
            <input className="gu-field gu-field--num" type="number" min="1" max={MAX_PNG_SIDE} value={custom.w} aria-label="Width in pixels" onChange={(e) => setCustom({ ...custom, w: e.target.value })} />
            <span className="gu-lbl">x</span>
            <input className="gu-field gu-field--num" type="number" min="1" max={MAX_PNG_SIDE} value={custom.h} aria-label="Height in pixels" onChange={(e) => setCustom({ ...custom, h: e.target.value })} />
            <span className="gu-lbl">px, up to {MAX_PNG_SIDE}</span>
          </div>}
          {capped && <p className="gu-xd-note">Sides go up to {MAX_PNG_SIDE} px, so this one downloads at {effective[0]} x {effective[1]}.</p>}
        </div>}
      </div>
      <div className="gu-xd-dock">
        <button type="button" className="gu-tl-btn gu-tl-btn--accent gu-tl-btn--wide" disabled={busy} onClick={go}>
          {code ? <CopyLabel label={label} copied={copied} /> : <>{!busy && <Icon name="down" />}{busy ? 'Making PNG' : label}</>}
        </button>
        {signedOut && !code && <p className="gu-xd-note">SVG and PNG need a free account.</p>}
      </div>
    </div>
  </dialog>
}
