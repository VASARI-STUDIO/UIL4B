import { useEffect, useId, useRef, useState } from 'react'
import useMediaQuery from '../../../hooks/useMediaQuery'
import ColorPickerPop from '../../ColorPickerPop'
import { pageName, placeholderFor, reachPages } from '../../../utils/kitEdits/editorModel.js'
import PagesTab from './PagesTab'
import { coarse, fieldDomId, focusAfter } from './focusAfter'

// The Edit mode's left column: the header (back, title, undo, redo), the Words and Pages tabs, and the Words fields.
// Fields are real labels over real inputs; the limit, where the words reach, and "Edited" are text, never colour alone.

const Svg = ({ d }) => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>
)

// "Website" as a place the words show carries its globe.
const Website = () => <span className="xk-web"><Svg d="M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18" />Website</span>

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

// Marks a colour field (`data-onpick`) while its square has the keyboard's focus or its picker is open, which shows the helper
// line. The line is in the flow, so it only comes and goes once a press has landed: closing it on pointer-down would move the list
// under the pointer and the click would miss.
function useOnPick(ref, on) {
  useEffect(() => {
    const el = ref.current
    if (!on || !el) return undefined
    let down = false
    let timer = 0
    let frame = 0
    const update = () => {
      if (down) return
      const chip = el.querySelector('.xk-chip-b')
      el.toggleAttribute('data-onpick', Boolean(chip) && (chip.matches(':focus-visible') || chip.getAttribute('aria-expanded') === 'true'))
    }
    const letGo = (ms) => { window.clearTimeout(timer); timer = window.setTimeout(() => { down = false; update() }, ms) }
    const press = () => { window.clearTimeout(timer); down = true }
    const click = () => letGo(0)
    // A press that ends without a click (a drag, a scroll) still has to let go.
    const release = () => letGo(80)
    // Focus moves during a press, so these only look again; they never end the press.
    const look = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(update) }
    const events = [['pointerdown', press], ['pointerup', release], ['pointercancel', release], ['click', click], ['focusin', look], ['focusout', look], ['keyup', look]]
    for (const [type, fn] of events) window.addEventListener(type, fn, true)
    const watcher = new MutationObserver(update)
    watcher.observe(el, { subtree: true, attributes: true, attributeFilter: ['aria-expanded'] })
    return () => {
      window.clearTimeout(timer)
      cancelAnimationFrame(frame)
      watcher.disconnect()
      for (const [type, fn] of events) window.removeEventListener(type, fn, true)
    }
  }, [ref, on])
}

// A tab opens at the top of its list, whichever box is the one that scrolls at this size.
const listTop = (el) => { for (const c of ['.xk-b', '.xk-pk']) el.closest(c)?.scrollTo(0, 0) }

// The box being typed in clears the pinned tabs and the foot, ring and all.
const bringWhole = (box) => { requestAnimationFrame(() => box.scrollIntoView({ block: 'nearest' })) }

function Field({ f, ed, kit, edits, colours, phone }) {
  const uid = useId()
  const fieldRef = useRef(null)
  const value = ed.shown(f)
  const len = Array.from(value).length
  const full = len >= f.limit
  const isFocus = ed.focus?.id === f.id
  const showFull = full && isFocus
  const stored = Object.hasOwn(edits.text, f.id)
  const short = f.limit <= 12 && f.group === 'colour'
  // on a phone the brand name's notes wait for the field, so the fields under it stay on screen
  const [within, setWithin] = useState(false) // the focus is on the box or on a link under it
  const quiet = phone && f.shared === 'name' && !isFocus && !within
  const rule = f.shared === 'name' && ed.badName
  const help = f.shared === 'name' ? (quiet && !rule ? '' : ed.nameHelp) : short && isFocus && !full ? `Short word: ${f.limit} letters fit.` : ''
  const colour = f.group === 'colour'
  const label = colour ? `Colour name · ${f.label}` : f.label
  const owned = colour ? colours.colourOf(f) : ''
  const turned = colour ? colours.turnedFor(f) : null
  const jobWords = f.label.replace(/^The /, '').toLowerCase()
  const chip = turned?.hex || owned || f.jobHex || ''
  const reading = owned && !turned ? colours.readingOf(f) : ''
  const oldColour = owned ? colours.oldOf(f) : ''
  const refusal = turned && (
    <>
      <p className="xk-hp">{turned.shade === 'light' ? 'The page needs a light colour' : 'Text needs a dark colour'}, so this one can’t be used.</p>
      <button type="button" className="xk-quiet" onClick={(e) => {
        focusAfter(e.currentTarget.closest('.cpk-pop'), (pop) => pop.querySelector(coarse() ? '.cpk-close' : '.cpk-hex') || pop.querySelector('button'))
        colours.useShade(f)
      }}>Use the nearest {turned.shade} shade</button>
    </>
  )
  const shows = reachPages(f, ed.counts, ed.reg)
  const reach = !f.brand ? 'Book and PNG only' : shows.length === 0 ? <>Shows on: <Website /></> : shows.length === 1
    ? <>Shows on: <button type="button" className="xk-link" onClick={() => ed.goPage(shows[0])}>{pageName(kit, shows[0])}</button> · <Website /></>
    : <>Shows on: <button type="button" className="xk-link" onClick={(e) => { focusAfter(e.currentTarget.closest('.xk'), (root) => root.querySelector('.xk-pr[data-marked] .xk-pn')); ed.showPages(shows) }}>{shows.length} pages</button> · <Website /></>
  const big = f.limit > 140
  const Tag = big ? 'textarea' : 'input'
  const showEmpty = isFocus && !value && Boolean(f.word)
  const ids = [help && `${uid}-h`, !colour && !quiet && `${uid}-r`, showFull && `${uid}-f`, showEmpty && `${uid}-e`].filter(Boolean).join(' ')
  useOnPick(fieldRef, Boolean(owned))
  // After a Put back: the field, or on touch its colour square, else its section's heading.
  const backToField = (e) => focusAfter(e.currentTarget.closest('.xk'), () => (coarse()
    ? fieldRef.current?.querySelector('.xk-chip-b') || fieldRef.current?.closest('section')?.querySelector('h3')
    : document.getElementById(fieldDomId(f.id))))
  return (
    <div className="xk-fd" ref={fieldRef} tabIndex={-1} data-edited={stored ? '' : undefined}
      onFocus={() => setWithin(true)} onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setWithin(false) }}>
      <div className="xk-fd-l">
        <label htmlFor={fieldDomId(f.id)}>{label}</label>
        {stored && <span className="xk-em">Edited</span>}
        <span className={`xk-ct ${full ? 'full' : ''}`}>{len} / {f.limit}</span>
      </div>
      <div className="xk-fiw" data-chip={colour ? '' : undefined}>
      {colour && (owned ? (
        <ColorPickerPop
          portal
          value={chip}
          onChange={(hex) => colours.change(f, hex)}
          onClose={() => {
            colours.endChange()
            // A field can lose its picker on closing; the focus then goes to its words, not the page behind.
            requestAnimationFrame(() => { if (document.activeElement === document.body) document.getElementById(fieldDomId(f.id))?.focus() })
          }}
          ariaLabel={`${f.label} colour`}
          triggerClassName="xk-chip-b"
          triggerProps={{ 'aria-label': `Change the ${jobWords} colour` }}
          triggerChildren={<><span className="xk-chip" aria-hidden="true" style={{ background: chip }} /><Svg d="m6 9 6 6 6-6" /></>}
          popClassName="xk-cpk"
          sheetQuery="(max-width: 1023px)"
          backCloses
          scrimClassName="xk-cpk-scrim"
          closeLabel="Done"
          seedKey={colours.seed}
          note={refusal ? <div className="xk-turned" role="status">{refusal}</div> : reading && <p className="xk-read">{reading}</p>}
        />
      ) : <span className="xk-chip-n" aria-hidden="true"><span className="xk-chip" style={chip ? { background: chip } : undefined} data-none={chip ? undefined : ''} /></span>)}
      <Tag
        id={fieldDomId(f.id)}
        className="xk-fi"
        placeholder={placeholderFor(f, ed.liveWords)}
        type={big ? undefined : 'text'}
        value={value}
        autoComplete="off"
        spellCheck="false"
        aria-describedby={ids}
        onFocus={(e) => { bringWhole(e.currentTarget); ed.setFocus({ id: f.id, label: colour ? `Colour name, ${f.label}` : f.label, reach: f.brand ? 'Website' : 'Book and PNG' }) }}
        onBlur={() => { ed.leave(f); if (ed.focus?.id === f.id) ed.setFocus(null) }}
        onChange={(e) => { const next = ed.type(f, e.target.value); if (next !== e.target.value) e.target.value = next }}
      />
      </div>
      {/* a press on the link keeps the focus in the box, so the line is still there when the press ends */}
      {!colour && !quiet && <p id={`${uid}-r`} className="xk-hp" onMouseDown={(e) => { if (phone) e.preventDefault() }}>{reach}</p>}
      {showFull && <p id={`${uid}-f`} className="xk-hp">Only the first {f.limit} characters fit.</p>}
      {owned && <p className="xk-hp xk-onpick">Changes this colour on your pages.{colours.savedName ? ` ${colours.savedName} keeps the old one until you save.` : ''}</p>}
      {colour && (stored || oldColour) && (
        <div className="xk-back">
          {stored && f.word && <button type="button" className="xk-quiet" onClick={(e) => { backToField(e); ed.putBackName(f) }}>Put back {f.word}</button>}
          {oldColour && <button type="button" className="xk-quiet" onClick={(e) => { backToField(e); colours.putBack(f) }}>Put back the old colour</button>}
        </div>
      )}
      {help && <p id={`${uid}-h`} className="xk-hp">{help}</p>}
      {f.shared === 'name' && isFocus && <p className="xk-hp">Changes all four kits.</p>}
      {showEmpty && <p id={`${uid}-e`} className="xk-hp">Left empty, the page uses: {f.word}</p>}
    </div>
  )
}

export default function EditRail({ kit, ed, shape, colours, onRetry, signedIn }) {
  const phone = useMediaQuery('(max-width: 767px)')
  // Escape in a word box leaves the box, with its words; the next one goes back to Export. The window listens first, ahead of the dialog.
  useEffect(() => {
    const onEsc = (e) => {
      if (e.key !== 'Escape' || e.isComposing || !e.target?.classList?.contains('xk-fi')) return
      e.preventDefault()
      e.stopPropagation()
      e.target.closest('.xk-fd')?.focus({ preventScroll: true })
    }
    window.addEventListener('keydown', onEsc, true)
    return () => window.removeEventListener('keydown', onEsc, true)
  }, [])
  if (!ed.ready) {
    return (
      <div className="xk-opt xk-ed">
        {ed.loadFailed ? (
          <div className="xk-nocol">
            <p className="xk-hp" role="status">Your words didn’t load.</p>
            <button type="button" className="xk-retry" onClick={(e) => { e.currentTarget.closest('.xk')?.querySelector('.xk-title')?.focus({ preventScroll: true }); ed.retryLoad() }}>Try again</button>
          </div>
        ) : <p className="xk-hp" role="status">Opening your words…</p>}
      </div>
    )
  }
  // Arrow keys, Home and End move between the two tabs and choose as they go.
  const onTabKey = (e) => {
    const to = { ArrowLeft: ed.tab === 'words' ? 'pages' : 'words', ArrowRight: ed.tab === 'words' ? 'pages' : 'words', Home: 'words', End: 'pages' }[e.key]
    if (!to) return
    e.preventDefault()
    ed.setTab(to)
    listTop(e.currentTarget)
    e.currentTarget.querySelector(`#xk-tab-${to}`)?.focus()
  }
  const { fields, edits } = ed
  const touch = typeof window !== 'undefined' && Boolean(window.matchMedia?.('(pointer: coarse)').matches)
  const colourPage = !ed.waiting && fields.colours.length > 0 ? ed.colourPage : ''
  const group = (title, list, sub, after, onPage) => list.length > 0 && (
    <section className="xk-eg" aria-label={title} data-onpage={onPage}>
      <h3 tabIndex={-1}>{title}</h3>
      {typeof sub === 'string' && sub ? <p className="xk-hp">{sub}</p> : sub}
      {list.map((f) => f.node || <Field key={f.id} f={f} ed={ed} kit={kit} edits={edits} colours={colours} phone={phone} />)}
      {after}
    </section>
  )
  const square = `${touch ? 'Tap' : 'Press'} a ${phone ? 'square to change a colour.' : 'colour square to change it. Type in the box to rename it.'}`
  // Until the page has said which colour is which, no field can be named, so the fields wait.
  const wait = ed.waiting === 'loading' ? (
    <div className="xk-cw" key="wait">
      <p className="xk-hp" role="status">Loading your colours…</p>
      {Array.from({ length: ed.colourCount }, (_, i) => <span key={i} className="xk-cw-r" aria-hidden="true" />)}
    </div>
  ) : ed.waiting === 'none' && (onRetry ? (
    <div className="xk-nocol" key="wait">
      <p className="xk-hp" role="status">Your colours didn’t load.</p>
      <button type="button" className="xk-retry" onClick={(e) => { e.currentTarget.closest('.xk')?.querySelector('.xk-title')?.focus({ preventScroll: true }); onRetry() }}>Try again</button>
    </div>
  ) : <p className="xk-hp" key="wait">{signedIn ? 'Your colours show here once the page with them is drawn.' : 'Log in to change your colours.'}</p>)
  const nameAndColours = [...(fields.name ? [fields.name] : []), ...(wait ? [{ id: 'wait', node: wait }] : []), ...fields.colours]
  const namesOn = colourPage && <p className={phone ? 'xk-hp' : 'xk-hp xk-tip'}>Colour names show on <Website /> and on <button type="button" className="xk-link" onClick={() => ed.goPage(colourPage)}>{pageName(kit, colourPage)}</button> in the book and PNG.</p>
  return (
    <div className="xk-opt xk-ed">
      <div className="xk-seg xk-tabs" role="tablist" aria-label="Edit" onKeyDown={onTabKey}>
        <button type="button" role="tab" id="xk-tab-words" aria-selected={ed.tab === 'words'} tabIndex={ed.tab === 'words' ? 0 : -1} aria-controls="xk-tp" onClick={(e) => { ed.setTab('words'); listTop(e.currentTarget) }}>Words</button>
        <button type="button" role="tab" id="xk-tab-pages" aria-selected={ed.tab === 'pages'} tabIndex={ed.tab === 'pages' ? 0 : -1} aria-controls="xk-tp" onClick={(e) => { ed.setTab('pages'); listTop(e.currentTarget) }}>Pages <span className="xk-tn">{ed.counts.tab}</span></button>
      </div>
      <div id="xk-tp" role="tabpanel" aria-labelledby={`xk-tab-${ed.tab}`} className="xk-fields xk-ef">
        {ed.tab === 'words' ? (
          <>
            {!phone && <p className="xk-hp xk-tip">What your pages say. Only the name, colour names, brand line and about text also change your website.</p>}
            {colours.blocked && <p className="xk-hp">{colours.blocked}</p>}
            {phone ? (
              <div className="xk-eg xk-eg-main">
                {group('Name and colours', nameAndColours, colourPage && <p className="xk-hp xk-tap">{square}</p>, namesOn)}
                {fields.rest.map((f) => <Field key={f.id} f={f} ed={ed} kit={kit} edits={edits} colours={colours} phone />)}
              </div>
            ) : group('Name and colours', [...nameAndColours, ...fields.rest], colourPage && <><p className="xk-hp xk-tip">{square}</p>{namesOn}</>)}
            {!fields.unread && group(`On this page: ${ed.nameOfPage}`, fields.onPage, 'Book and PNG only.', undefined, '')}
            {!fields.unread && fields.onPage.length === 0 && <section className="xk-eg" data-onpage=""><h3 tabIndex={-1}>{`On this page: ${ed.nameOfPage}`}</h3><p className="xk-hp">Nothing else on this page can be changed.</p></section>}
            {/* a phone has no bar over the page, so the way to reset it ends the list */}
            {phone && ed.edited && <button type="button" className="xk-quiet xk-rp" onClick={(e) => {
              focusAfter(e.currentTarget.closest('.xk'), (root) => root.querySelector('#xk-tab-words'))
              ed.resetPageWords()
            }}>Reset page</button>}
          </>
        ) : (
          <PagesTab kit={kit} ed={ed} shape={shape} />
        )}
      </div>
      <p className="xk-sr" role="status" aria-live="polite">{ed.say}</p>
    </div>
  )
}
