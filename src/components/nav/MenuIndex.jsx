import { Suspense, useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { lazyRoute } from '../../utils/lazyRoute'
import useOnline from '../../hooks/useOnline'
import { lineOf } from '../../data/toolLines'
import { ONLINE_ONLY, loadScenes, menuColumns, menuFamilies, menuFootLinks, menuViewAll } from './menuModel'
import { MenuPins } from './MenuStage'
import { makeTrail } from './menuAim'

const MenuScenes = lazyRoute(loadScenes)
const ARROW = <svg className="mx-arr" viewBox="0 0 12 12" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M2.5 6h7M6.5 3l3 3-3 3" /></svg>

/** The strip at the foot of the phone sheet. */
export function MenuFoot({ section, start = false, onPick, onBrandKit }) {
  return <div className="mx-sh-foot">{menuFootLinks(section).map((link) => link.brandKit ? <button key={link.label} type="button" className="pnav-ring" onClick={onBrandKit}>{link.label}</button> : <Link key={link.label} to={link.href} onClick={onPick}>{link.label}{ARROW}</Link>)}{start && <Link className="pnav-upgrade mx-start" to="/projects" onClick={onPick}>Start for free</Link>}</div>
}

const isHere = (row, path) => path === row.route || Boolean(row.views?.includes(path))

/** One group of rows: a name, and under it one plain line. `lines` off leaves names only. */
function Family({ family, titled, lines = true, path, onPick, on, onRow }) {
  const online = useOnline()
  return (
    <section className="mx-fam" data-fam={family.label}>
      {titled && <h3>{family.label}</h3>}
      <ul>
        {family.tools.map((row) => {
          const off = !online && ONLINE_ONLY.has(row.id)
          const tag = off ? 'Online only' : row.soon ? 'Coming soon' : row.beta ? 'Beta' : ''
          return (
            <li key={row.id}>
              <Link className="mx-row" to={row.route} data-row-id={row.id} data-soon={row.soon ? '' : undefined} data-on={on === row.id || undefined} aria-current={isHere(row, path) ? 'page' : undefined} aria-label={tag ? `${row.label} (${tag.toLowerCase()})` : row.label} onClick={onPick} onPointerEnter={onRow && ((event) => onRow(row.id, event))} onFocus={onRow && (() => onRow(row.id))} data-pnav-menuitem>
                <span className="mx-nm">{row.label}{tag && <small className="mx-tag">{tag}</small>}</span>
                {lines && lineOf(row.id) && <span className="mx-ln">{lineOf(row.id)}</span>}
              </Link>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

export function MenuPhoneRows({ section, showSoon, path, onPick }) {
  const { families } = menuFamilies(section, { showSoon })
  return <>
    {section.id === 'create' && <MenuPins onPick={onPick} />}
    <div className="mx-rows" data-rows={section.id}>{families.map((family) => <Family key={family.label} family={family} titled={section.id !== 'discover'} lines={section.id === 'discover'} path={path} onPick={onPick} />)}</div>
  </>
}

/** Crossing the second column on the way to the picture is not choosing what is in it. A row crossed that way waits
    until the pointer has stopped going across for this long. */
const PASSING_MS = 80

/** Which row's picture shows. It changes at once, except while the pointer is on its way across to the picture. */
function useShownRow(rows, path) {
  const here = rows.find((row) => isHere(row, path))
  const [shown, setShown] = useState(() => (here || rows[0])?.id)
  // Until a row is reached for, only the page you are on is filled: a first row lit by itself reads as "you are here".
  const [lit, setLit] = useState(Boolean(here))
  const show = (id) => { setShown(id); setLit(true) }
  const [trail] = useState(makeTrail)
  const timer = useRef(null)
  const crossing = useRef(null)
  const hold = () => { clearTimeout(timer.current); crossing.current = null }
  useEffect(() => () => clearTimeout(timer.current), [])
  const goingAcross = () => { const line = trail.heading(); return Boolean(line) && line.dx > Math.abs(line.dy) }
  const wait = (id) => { clearTimeout(timer.current); crossing.current = id; timer.current = setTimeout(() => { crossing.current = null; show(id) }, PASSING_MS) }
  return {
    shown,
    lit: lit ? shown : undefined,
    hold,
    onMove: (event) => {
      trail.add(event.clientX, event.clientY)
      if (crossing.current && goingAcross()) wait(crossing.current)
    },
    onRow: (id, event) => {
      hold()
      if (event) trail.add(event.clientX, event.clientY)
      if (event && goingAcross()) wait(id)
      else show(id)
    },
  }
}

export default function MegaMenu({ ref, section, closing, entrance, path, showSoon, onMouseEnter, onMouseLeave, onKeyDown, onPick, onBrandKit }) {
  const navigate = useNavigate()
  const columns = menuColumns(section, { showSoon })
  const rows = columns.flat().flatMap((family) => family.tools)
  const staged = section.id !== 'learn'
  const { shown, lit, hold, onMove, onRow } = useShownRow(rows, path)
  const current = rows.find((row) => row.id === shown)
  return <div ref={ref} id="pnav-mega" className="pnav-menu mx-panel" data-menu={section.id} data-closing={closing || undefined} data-swapping={!entrance || undefined} inert={closing || undefined} aria-hidden={closing || undefined} role="region" aria-label={`${section.label} menu`} onMouseOver={onMouseEnter} onMouseLeave={onMouseLeave} onKeyDown={onKeyDown}>
    <div className="mx-list" onPointerMove={staged ? onMove : undefined} onPointerLeave={staged ? hold : undefined}>
      <div className="mx-cols">
        {columns.map((families) => <div key={families[0].label} className="mx-col">{families.map((family) => <Family key={family.label} family={family} titled={section.id !== 'discover'} path={path} onPick={onPick} on={staged ? lit : undefined} onRow={staged ? onRow : undefined} />)}</div>)}
      </div>
      <div className="mx-side">
        {section.id === 'create' && <button type="button" className="ui-pill ui-pill-out mx-promo-cta" onClick={onBrandKit} data-pnav-menuitem>Build a brand kit</button>}
        <Link className="mx-foot-link" to={section.viewAllHref} onClick={onPick} data-pnav-menuitem>{menuViewAll(section)}{ARROW}</Link>
      </div>
    </div>
    {/* The picture of the row beside it. Pressing it goes where the row goes; the row is the control everyone else uses. */}
    {staged && <div className="mx-stage" aria-hidden="true" onPointerEnter={hold} onClick={() => { if (current) { onPick(); navigate(current.route) } }}><Suspense fallback={null}><MenuScenes ids={rows.map((row) => row.id)} on={shown} /></Suspense></div>}
  </div>
}
