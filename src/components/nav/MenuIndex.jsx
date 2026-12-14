import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { menuColumns, menuFamilies, menuFootLinks, menuFootNote, menuPromo } from './menuModel'
import { INTENT_MS, MOMENT_OF, finePointer, warmFaces } from './menuMoments'
import { useMenuBrand } from './menuBrand'
import { MenuGlyph, MenuName, MenuStill } from './MenuVisuals'
import { MenuPins } from './MenuStage'
import ExportPreview from './ExportPreview'

const ARROW = <svg className="mx-arr" viewBox="0 0 12 12" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M2.5 6h7M6.5 3l3 3-3 3" /></svg>

export function MenuFoot({ section, phone = false, onPick, onBrandKit }) {
  return <div className={phone ? 'mx-sh-foot' : 'mx-foot'}>{!phone && <span className="mx-note">{menuFootNote(section)}</span>}{menuFootLinks(section, { phone }).map((link) => link.brandKit ? <button key={link.label} type="button" onClick={onBrandKit} data-pnav-menuitem>{link.label}</button> : <Link key={link.label} className="mx-foot-link" to={link.href} onClick={onPick} data-pnav-menuitem>{link.label}{!phone && ARROW}</Link>)}</div>
}

export function MenuPhoneRows({ section, showSoon, path, onPick }) {
  const brand = useMenuBrand()
  const { families } = menuFamilies(section, { showSoon })
  return <><MenuPins onPick={onPick} />{families.map((family) => <section className="mx-sh-fam" key={family.label}><h3>{family.label}</h3><ul>{family.tools.map((row) => <li key={row.id}><Link className="mx-sh-row" to={row.route} onClick={onPick} data-soon={row.soon || undefined} aria-current={path === row.route ? 'page' : undefined} aria-label={row.soon ? `${row.label} (coming soon)` : row.beta ? `${row.label} (beta)` : undefined}><MenuGlyph row={row} /><span>{row.label}{row.beta && <small className="mx-tag"> Beta</small>}{row.soon && <small className="mx-tag"> Soon</small>}</span><MenuStill row={row} brand={brand} /></Link></li>)}</ul></section>)}</>
}

export default function MegaMenu({ ref, section, closing, entrance, path, showSoon, onMouseEnter, onMouseLeave, onKeyDown, onPick, onBrandKit }) {
  const columns = menuColumns(section, { showSoon })
  const promo = menuPromo(section)
  const [live, setLive] = useState(null)
  const intent = useRef(null)
  useEffect(() => { warmFaces(); return () => clearTimeout(intent.current) }, [])
  const activate = (row) => {
    clearTimeout(intent.current)
    setLive(row.soon ? null : row.id)
  }
  const leave = (event) => {
    clearTimeout(intent.current)
    if (!event.currentTarget.contains(document.activeElement)) setLive(null)
  }
  const item = (row) => <li key={row.id}><Link className="mx-row" to={row.route} data-row-id={row.id} data-moment={!row.soon ? MOMENT_OF[row.id] : undefined} data-live={live === row.id ? '' : undefined} data-soon={row.soon || undefined} aria-current={path === row.route || row.views?.includes(path) ? 'page' : undefined} aria-label={row.soon ? `${row.label} (coming soon)` : row.beta ? `${row.label} (beta)` : undefined} onClick={onPick} onFocus={() => activate(row)} onBlur={leave} onPointerEnter={(event) => { if (finePointer() && event.pointerType !== 'touch') { clearTimeout(intent.current); intent.current = setTimeout(() => activate(row), INTENT_MS) } }} onPointerLeave={leave} data-pnav-menuitem><MenuGlyph row={row} animated /><MenuName row={row} />{row.beta && <span className="mx-tag">Beta</span>}{row.soon && <span className="mx-tag">Soon</span>}</Link></li>
  return <div ref={ref} id="pnav-mega" className="pnav-menu mx-panel" data-menu={section.id} data-closing={closing || undefined} data-swapping={!entrance || undefined} inert={closing || undefined} aria-hidden={closing || undefined} role="region" aria-label={`${section.label} menu`} onMouseEnter={onMouseEnter} onMouseLeave={onMouseLeave} onKeyDown={onKeyDown}>
    <div className="mx-panel-in">
      <div className="mx-cols">{columns.map((col, i) => <div className="mx-col" key={i}>{col.map((family) => <section key={family.label} className="mx-fam" style={{ '--mx-hue': `var(--mx-h-${family.hue})` }}><h3>{family.label}</h3><ul>{family.tools.map(item)}</ul></section>)}</div>)}</div>
      <aside className="mx-promo">
        <h3>{promo.title}</h3>
        <p>{promo.blurb}</p>
        {section.id === 'create' && <ExportPreview />}
        {promo.href
          ? <Link className="ui-pill ui-pill-out mx-promo-cta" to={promo.href} onClick={onPick} data-pnav-menuitem>{promo.cta}{ARROW}</Link>
          : <button type="button" className="ui-pill ui-pill-out mx-promo-cta" onClick={onBrandKit} data-pnav-menuitem>{promo.cta}{ARROW}</button>}
      </aside>
      <MenuFoot section={section} onPick={onPick} onBrandKit={onBrandKit} />
    </div>
  </div>
}
