import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import BoardIcon from './BoardIcon'
import ProPrice from '../../ProPrice'
import useSlideIndicator from '../../../hooks/useSlideIndicator'
import { reportUpgradeGate } from '../../../contexts/ProModalContext'

// The Explore panel: suggestions made from the user's palette, the palette
// library and the brand library. Every tile is a toggle: press to try it, press
// again to go back. It sits beside the columns, or under the rows.

const TABS = [
  { id: 'variations', label: 'Suggested' },
  { id: 'community', label: 'Palettes' },
  { id: 'brands', label: 'Brands' },
]

const Glyph = ({ d }) => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false"><path d={d} /></svg>
)

const paint = (c) => (el) => { el?.style.setProperty('--pal-s', c) }

function Line({ colors }) {
  return (
    <span className="pal-exline" aria-hidden="true">
      {colors.map((c, k) => <i key={k} ref={paint(c)} />)}
    </span>
  )
}

function Tile({ id, name, colors, meta, desc, applied, onPress }) {
  return (
    <button type="button" id={`plb-sw-${id}`} className={applied ? 'plb-sw-row pal-tile is-on' : 'plb-sw-row pal-tile'}
      aria-pressed={applied} aria-label={applied ? `${name}, on your board. Press again to go back to your palette.` : desc ? `${name}: ${desc}` : name} onClick={onPress}>
      <Line colors={colors} />
      <span className="pal-cap">
        <span className="plb-sw-name">{name}</span>
        {applied && <BoardIcon name="arrow-u-up-left" />}
        {meta != null && <small>{meta}</small>}
      </span>
      {desc && <span className="pal-ds">{desc}</span>}
    </button>
  )
}

// One Tab stop for all the tiles; the arrows, Home and End move between them.
function Roving({ children }) {
  const ref = useRef(null)
  const stop = useRef(null)
  const tiles = () => [...(ref.current?.querySelectorAll('button.plb-sw-row') || [])]
  const hold = (el) => { stop.current = el; tiles().forEach((t) => { t.tabIndex = t === el ? 0 : -1 }) }
  useEffect(() => {
    const all = tiles()
    if (all.length) hold(stop.current?.isConnected ? stop.current : all[0])
  })
  const onFocus = (e) => {
    const tile = e.target.closest?.('button.plb-sw-row')
    if (tile) hold(tile)
  }
  const onKeyDown = (e) => {
    if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)) return
    const all = tiles()
    const at = all.indexOf(document.activeElement)
    if (at < 0) return
    e.preventDefault()
    const to = e.key === 'Home' ? 0 : e.key === 'End' ? all.length - 1
      : Math.min(all.length - 1, Math.max(0, at + (e.key === 'ArrowDown' ? 1 : -1)))
    all[to].focus()
    all[to].scrollIntoView?.({ block: 'nearest' })
  }
  return <div ref={ref} onFocus={onFocus} onKeyDown={onKeyDown}>{children}</div>
}

// It leaves for the plans page and closes the panel, so no dialog opens over another.
function ProLink({ gate, onNavigate }) {
  return <Link className="pal-exbtn" to="/plans" onClick={() => { reportUpgradeGate(gate); onNavigate() }}>See what Pro adds</Link>
}

function State({ title, body, children }) {
  return (
    <div className="pal-exstate">
      <h3>{title}</h3>
      <p>{body}</p>
      {children}
    </div>
  )
}

export default function BoardExplore({
  panelRef, tab, onTab, onClose, onNavigate, docked, phone, isPro,
  mine, balance, after, onCompare, compareLabel,
  variations, freeIds, appliedVariation, onVariation,
  query, onQuery,
  palettes, paletteTotal, lockedPaletteCount,
  brands, lockedBrands, lockedBrandCount,
  importedId, brandId, onPalette, onBrand,
  library, pending,
  onProBrand,
}) {
  const [help, setHelp] = useState(false)
  const tabsRef = useRef(null)
  useSlideIndicator(tabsRef, tab)
  const suggested = tab === 'variations'
  const brand = tab === 'brands'
  const tried = after != null
  const q = query.trim().toLowerCase()
  const match = (n) => !q || String(n).toLowerCase().includes(q)
  const rows = brand ? brands.filter((b) => match(b.name)) : palettes.filter((p) => match(p.name))
  const locked = brand && q && !pending ? lockedBrands.filter((p) => match(p.label)) : []
  const noun = brand ? 'brands' : 'palettes'
  const libraryName = brand ? 'brand library' : 'palette library'
  const failed = pending && (library.status === 'error' || library.status === 'refused')
  const shown = variations.filter((v) => isPro || freeIds.has(v.id))
  const rest = isPro ? [] : variations.filter((v) => !freeIds.has(v.id))

  const onTabKey = (e) => {
    const at = TABS.findIndex((t) => t.id === tab)
    let to = -1
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') to = (at + 1) % TABS.length
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') to = (at + TABS.length - 1) % TABS.length
    else if (e.key === 'Home') to = 0
    else if (e.key === 'End') to = TABS.length - 1
    if (to < 0) return
    e.preventDefault()
    onTab(TABS[to].id)
    document.getElementById(`plb-ex-tab-${TABS[to].id}`)?.focus({ preventScroll: true })
  }

  const helpButton = (
    <button type="button" className="pal-exhelp" aria-label="What the balance score measures" aria-expanded={help} aria-describedby="pal-exbal"
      onClick={() => setHelp((o) => !o)} onBlur={() => setHelp(false)}
      onKeyDown={(e) => { if (help && e.key === 'Escape') { e.stopPropagation(); setHelp(false) } }}>
      <BoardIcon name="help" />
    </button>
  )
  const helpCard = (
    <div id="pal-exbal" className="pal-exbal" role="note" hidden={!help}>
      <b>Balance</b>
      A score out of 100 for tone range, evenness, colour strength and how distinct the colours are. A guide, not a grade.
    </div>
  )
  const now = (
    <div className="pal-now">
      <div className="pal-nowh">
        <span>{tried ? 'Before' : 'Your palette'}</span>
        <small>Balance {balance}{tried ? ` → ${after}` : ''}</small>
        {helpButton}
        {onCompare && <button type="button" className="pal-excompare" aria-label={compareLabel} onClick={onCompare}>Compare</button>}
      </div>
      <Line colors={mine} />
      {helpCard}
    </div>
  )

  const tile = (v) => (
    <Tile key={v.id} id={`var-${v.id}`} name={v.label} colors={v.colors} meta={v.score} desc={v.desc}
      applied={appliedVariation === v.id} onPress={() => onVariation(v, false)} />
  )
  const restNames = rest.map((v) => v.label)
  const restBody = ['Softer', 'Muted'].every((l) => restNames.includes(l))
    ? 'Softer, muted, high contrast and hue turns'
    : `${restNames.slice(0, 3).join(', ')} and more`

  let body
  if (suggested) {
    body = variations.length === 0 ? (
      <State title="Add one more colour" body="Suggestions need two or more colours to work from." />
    ) : isPro ? (
      <Roving>
        {[...new Set(variations.map((v) => v.group))].map((group) => (
          <section key={group} aria-label={group}>
            <h3 className="pal-grp">{group}</h3>
            <div className="pal-g2">{variations.filter((v) => v.group === group).map(tile)}</div>
          </section>
        ))}
      </Roving>
    ) : (
      <>
        <div className="pal-try">
          <h3>Try one, press again to go back</h3>
          {phone && !tried && <><small>Balance</small>{helpButton}{helpCard}</>}
        </div>
        <Roving><div className="pal-stack">{shown.map(tile)}</div></Roving>
        {rest.length > 0 && (
          <div className="pal-expro">
            <p><b>{rest.length} more {rest.length === 1 ? 'way' : 'ways'} to shift it</b>{restBody}<ProPrice /></p>
            <ProLink gate="palette-variation-apply" onNavigate={onNavigate} />
          </div>
        )}
      </>
    )
  } else {
    const total = brand ? brands.length + lockedBrandCount : paletteTotal
    body = (
      <>
        {failed && (
          <div role="status">
            <State title="The library didn’t load" body={library.status === 'refused' ? 'We couldn’t confirm your Pro access. Try again, or reload the page.' : 'Your palette is safe. Check your connection.'}>
              <button type="button" className="pal-exbtn" onClick={library.retry}>Try again</button>
            </State>
          </div>
        )}
        <div className="pal-exsearch">
          <Glyph d="M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14Zm9 16-4-4" />
          <label className="sr-only" htmlFor="plb-sx-search">{`Search ${noun}`}</label>
          <input id="plb-sx-search" type="search" enterKeyHint="search" autoComplete="off" placeholder={`Search ${total} ${noun}`}
            value={query} onChange={(e) => onQuery(e.target.value)} />
        </div>
        {pending && !failed ? (
          <>
            <p className="sr-only" role="status">{`Loading the ${libraryName}…`}</p>
            <div className="pal-stack lib" aria-hidden="true">
              {Array.from({ length: 6 }, (_, k) => <div key={k}><span className="pal-sk" /><span className="pal-sk line" /></div>)}
            </div>
          </>
        ) : q && rows.length + locked.length === 0 ? (
          <State title={`No ${brand ? 'brand' : 'palette'} called “${query.trim()}”`} body="Check the spelling or try a shorter word.">
            <button type="button" className="pal-exbtn" onClick={() => { onQuery(''); document.getElementById('plb-sx-search')?.focus() }}>Clear search</button>
          </State>
        ) : (
          <Roving>
            <div className="pal-stack lib">
              {rows.map((r) => (brand
                ? <Tile key={r.id} id={`brand-${r.id}`} name={r.name} colors={r.colors} applied={importedId === brandId(r)} onPress={() => onBrand(r)} />
                : <Tile key={r.id} id={`pal-${r.id}`} name={r.name} colors={r.colors} applied={importedId === r.id} onPress={() => onPalette(r.colors, r.name, r.id)} />
              ))}
              {locked.map((p) => (
                <button type="button" key={p.id} className="pal-exlocked" aria-label={`${p.label}, comes with Pro`} onClick={() => onProBrand(p.label)}>
                  <span>{p.label}</span><span className="pal-expill"><BoardIcon name="lock-simple" />Pro</span>
                </button>
              ))}
            </div>
          </Roving>
        )}
        {!q && !pending && brand && lockedBrandCount > 0 && (
          <div className="pal-exmore">
            <h3 className="pal-grp">{lockedBrandCount} more {lockedBrandCount === 1 ? 'brand' : 'brands'} with Pro</h3>
            <p>{lockedBrands.slice(0, 8).map((p) => p.label).join(', ')} and more.<ProPrice /></p>
            <ProLink gate="palette-builder-brand-lock" onNavigate={onNavigate} />
          </div>
        )}
        {!q && !pending && !brand && lockedPaletteCount > 0 && (
          <div className="pal-exmore">
            <h3 className="pal-grp">{lockedPaletteCount} more {lockedPaletteCount === 1 ? 'palette' : 'palettes'} with Pro</h3>
            <p>Free covers {palettes.length} of the {paletteTotal} curated palettes.<ProPrice /></p>
            <ProLink gate="palette-builder-community-lock" onNavigate={onNavigate} />
          </div>
        )}
        <Link className="pal-exlink" to="/discover" onClick={onNavigate}>Browse the full library in Discover <BoardIcon name="arrow-right" /></Link>
      </>
    )
  }

  // `plb-menuwrap` keeps the page's dismiss layer from closing it on a press
  // inside; `plb-sx` is how overlays and movement find the panel.
  return (
    <div className="plb-menuwrap plb-sx pal-ex" ref={panelRef} role={docked ? 'complementary' : 'dialog'}
      aria-modal={docked ? undefined : 'false'} aria-label="Explore palettes and brands" data-lenis-prevent>
      <div className="pal-exhead">
        <div className="pal-extitle">Explore</div>
        <button type="button" className="plb-pop-x pal-exclose" aria-label="Close" onClick={onClose}><Glyph d="M18 6 6 18M6 6l12 12" /></button>
      </div>
      <div className="pal-extabs" ref={tabsRef} role="tablist" aria-label="Explore sections" onKeyDown={onTabKey}>
        {TABS.map(({ id, label }) => (
          <button key={id} type="button" role="tab" id={`plb-ex-tab-${id}`} aria-selected={tab === id}
            aria-controls={tab === id ? `plb-ex-panel-${id}` : undefined} tabIndex={tab === id ? 0 : -1} onClick={() => onTab(id)}>
            {label}
          </button>
        ))}
      </div>
      {(!phone || tried) && now}
      <div className="plb-sx-body pal-exbody" role="tabpanel" id={`plb-ex-panel-${tab}`} aria-labelledby={`plb-ex-tab-${tab}`}>
        {body}
        {phone && !tried && !failed && now}
      </div>
    </div>
  )
}
