import { useId } from 'react'
import ColorPickerPop from '../../ColorPickerPop'
import { emptyLineWords, pageName, placeholderFor, reachPages } from '../../../utils/kitEdits/editorModel.js'
import PagesTab from './PagesTab'

// The Edit mode's left column: the header (back, title, undo, redo), the Words and Pages tabs, and the Words fields.
// Fields are real labels over real inputs; the limit, where the words reach, and "Edited" are text, never colour alone.

const Svg = ({ d }) => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>
)

export const fieldDomId = (id) => `xk-f-${String(id).replace(/[^a-zA-Z0-9-]/g, '_')}`

export function EditHeader({ titleId, kitName, onBack, ed }) {
  return (
    <header className="xk-hd sub xk-eh">
      <button type="button" className="xk-ib" aria-label="Back to export options" onClick={onBack}><Svg d="m15 6-6 6 6 6" /></button>
      <h2 className="xd-title xk-title" id={titleId} tabIndex={-1}>Edit {kitName}</h2>
      <div className="xk-eh-u">
        <button type="button" className="xk-ib" aria-label="Undo" aria-disabled={!ed.canUndo || undefined} onClick={() => ed.canUndo && ed.undo()}><Svg d="M9 14 4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3" /></button>
        <button type="button" className="xk-ib" aria-label="Redo" aria-disabled={!ed.canRedo || undefined} onClick={() => ed.canRedo && ed.redo()}><Svg d="m15 14 5-5-5-5M20 9H10a6 6 0 0 0 0 12h3" /></button>
      </div>
    </header>
  )
}

function Field({ f, ed, kit, edits, colours }) {
  const uid = useId()
  const value = ed.shown(f)
  const len = Array.from(value).length
  const full = len >= f.limit
  const isFocus = ed.focus?.id === f.id
  const stored = Object.hasOwn(edits.text, f.id)
  const short = f.limit <= 12 && f.group === 'colour'
  const help = f.shared === 'name' ? ed.nameHelp : short && (isFocus || full) ? `Short word: ${f.limit} letters fit.` : ''
  const colour = f.group === 'colour'
  const label = colour ? `Colour name · ${f.label}` : f.label
  const owned = colour ? colours.colourOf(f.id) : ''
  const chip = colour ? owned || ed.swatches[f.id] : ''
  const shows = reachPages(f, ed.counts, ed.reg)
  const reach = !f.brand ? 'Book and PNG only' : shows.length === 1
    ? <>Shows on: <button type="button" className="xk-link" onClick={() => ed.goPage(shows[0])}>{pageName(kit, shows[0])}</button> · Website</>
    : <>Shows on: <button type="button" className="xk-link" onClick={() => ed.showPages(shows)}>{shows.length} {shows.length === 1 ? 'page' : 'pages'}</button> · Website</>
  const big = f.limit > 140
  const Tag = big ? 'textarea' : 'input'
  const emptyWords = emptyLineWords(f, ed.liveWords, ed.shape)
  const showEmpty = !value && Boolean(emptyWords)
  const ids = [help && `${uid}-h`, `${uid}-r`, showEmpty && `${uid}-e`].filter(Boolean).join(' ')
  return (
    <div className="xk-fd" data-edited={stored ? '' : undefined}>
      <div className="xk-fd-l">
        <label htmlFor={fieldDomId(f.id)}>{label}</label>
        {stored && <span className="xk-em">Edited</span>}
        <span className={`xk-ct ${full ? 'full' : ''}`}>{len} / {f.limit}</span>
      </div>
      <div className="xk-fiw" data-chip={colour ? '' : undefined}>
      {colour && (owned ? (
        <ColorPickerPop
          portal
          value={owned}
          onChange={(hex) => colours.change(f.id, hex)}
          onClose={() => {
            colours.endChange()
            // A field can lose its picker on closing; the focus then goes to its words, not the page behind.
            requestAnimationFrame(() => { if (document.activeElement === document.body) document.getElementById(fieldDomId(f.id))?.focus() })
          }}
          ariaLabel={`${f.label} colour`}
          triggerClassName="xk-chip-b"
          triggerChildren={<span className="xk-chip" aria-hidden="true" style={{ background: owned }} />}
        />
      ) : <span className="xk-chip" aria-hidden="true" style={chip ? { background: chip } : undefined} data-none={chip ? undefined : ''} />)}
      <Tag
        id={fieldDomId(f.id)}
        className="xk-fi"
        placeholder={placeholderFor(f, ed.liveWords)}
        type={big ? undefined : 'text'}
        value={value}
        autoComplete="off"
        spellCheck="false"
        aria-describedby={ids}
        onFocus={() => ed.setFocus({ id: f.id, label: colour ? `Colour name, ${f.label}` : f.label, reach: f.brand ? 'Website' : 'Book and PNG' })}
        onBlur={() => ed.focus?.id === f.id && ed.setFocus(null)}
        onChange={(e) => { const next = ed.type(f, e.target.value); if (next !== e.target.value) e.target.value = next }}
      />
      </div>
      {owned && <p className="xk-hp">Changes this design’s colours</p>}
      {help && <p id={`${uid}-h`} className="xk-hp">{help}</p>}
      <p id={`${uid}-r`} className="xk-hp">{reach}</p>
      {showEmpty && <p id={`${uid}-e`} className="xk-hp">Left empty, the page uses: {emptyWords}</p>}
    </div>
  )
}

export default function EditRail({ kit, ed, shape, colours }) {
  if (!ed.ready) return <div className="xk-opt xk-ed"><p className="xk-hp" role="status">Opening your words…</p></div>
  const { fields, edits } = ed
  const group = (title, list, sub) => list.length > 0 && (
    <section className="xk-eg" aria-label={title}>
      <h3>{title}</h3>
      {sub && <p className="xk-hp">{sub}</p>}
      {list.map((f) => <Field key={f.id} f={f} ed={ed} kit={kit} edits={edits} colours={colours} />)}
    </section>
  )
  return (
    <div className="xk-opt xk-ed">
      <div className="xk-seg xk-tabs" role="tablist" aria-label="Edit">
        <button type="button" role="tab" id="xk-tab-words" aria-selected={ed.tab === 'words'} aria-controls="xk-tp" onClick={() => ed.setTab('words')}>Words</button>
        <button type="button" role="tab" id="xk-tab-pages" aria-selected={ed.tab === 'pages'} aria-controls="xk-tp" onClick={() => ed.setTab('pages')}>Pages <span className="xk-tn">{ed.counts.tab}</span></button>
      </div>
      <div id="xk-tp" role="tabpanel" aria-labelledby={`xk-tab-${ed.tab}`} className="xk-fields xk-ef">
        {ed.tab === 'words' ? (
          <>
            <p className="xk-hp">What your pages say. Only the name, colour names, brand line and about text also change your website.</p>
            {colours.blocked && <p className="xk-hp">{colours.blocked}</p>}
            {group('Name and colours', [...(fields.name ? [fields.name] : []), ...fields.colours, ...fields.rest])}
            {group(`On this page: ${ed.nameOfPage}`, fields.onPage, 'Book and PNG only.')}
            {fields.onPage.length === 0 && <section className="xk-eg"><h3>{`On this page: ${ed.nameOfPage}`}</h3><p className="xk-hp">Nothing else on this page can be changed.</p></section>}
          </>
        ) : (
          <PagesTab kit={kit} ed={ed} shape={shape} />
        )}
      </div>
      <p className="xk-sr" role="status" aria-live="polite">{ed.say}</p>
    </div>
  )
}
