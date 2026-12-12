import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../../contexts/AuthContext'
import { menuFamilies, menuFootLinks, menuFootNote, menuPinNote, PHONE_ROWS_SHOW_STILLS } from './menuModel'
import { INTENT_MS, MOMENT_OF, finePointer, warmFaces } from './menuMoments'
import { useMenuBrand } from './menuBrand'
import { MenuGlyph, MenuName, MenuStill } from './MenuVisuals'
import MenuStage, { MenuPins } from './MenuStage'

export function MenuFoot({ section, phone = false, onPick, onBrandKit }) {
  const { user } = useAuth()
  return <div className={phone ? 'mx-sh-foot' : 'mx-foot'}>{!phone && <span className="mx-note">{section.id === 'create' ? menuPinNote(!!user) : menuFootNote(section)}</span>}{menuFootLinks(section, { phone }).map((link) => link.brandKit ? <button key={link.label} type="button" onClick={onBrandKit} data-pnav-menuitem>{link.label}</button> : <Link key={link.label} to={link.href} onClick={onPick} data-pnav-menuitem>{link.label}</Link>)}</div>
}

export function MenuPhoneRows({ section, showSoon, path, onPick }) {
  const brand = useMenuBrand()
  const { families, coming } = menuFamilies(section, { showSoon })
  return <><MenuPins phone onPick={onPick} />{families.map((family) => <section className="mx-sh-fam" key={family.label}><h3>{family.label}</h3><ul>{family.tools.map((row) => <li key={row.id}><Link className="mx-sh-row" to={row.route} onClick={onPick} data-soon={row.soon || undefined} aria-current={path === row.route ? 'page' : undefined} aria-label={row.soon ? `${row.label} (coming soon)` : row.beta ? `${row.label} (beta)` : undefined}><MenuGlyph row={row} /><span>{row.label}{row.beta && <small className="mx-tag"> Beta</small>}{row.soon && <small className="mx-tag"> Soon</small>}</span>{PHONE_ROWS_SHOW_STILLS && <MenuStill row={row} brand={brand} />}</Link></li>)}</ul></section>)}{coming && <p className="mx-coming">{coming}</p>}</>
}

export default function MegaMenu({ ref, section, closing, entrance, path, showSoon, onMouseEnter, onMouseLeave, onKeyDown, onPick, onBrandKit }) {
  const { families, coming } = menuFamilies(section, { showSoon })
  const brand = useMenuBrand()
  const [preview, setPreview] = useState(null)
  const [live, setLive] = useState(null)
  const intent = useRef(null)
  useEffect(() => { warmFaces(); return () => clearTimeout(intent.current) }, [])
  const activate = (row, family) => {
    clearTimeout(intent.current)
    setPreview({ row, family: family.label })
    setLive(row.soon ? null : row.id)
  }
  const leave = (event) => {
    clearTimeout(intent.current)
    if (!event.currentTarget.contains(document.activeElement)) setLive(null)
  }
  return <div ref={ref} id="pnav-mega" className="pnav-menu mx-panel" data-menu={section.id} data-closing={closing || undefined} data-swapping={!entrance || undefined} inert={closing || undefined} aria-hidden={closing || undefined} role="region" aria-label={`${section.label} menu`} onMouseEnter={onMouseEnter} onMouseLeave={onMouseLeave} onKeyDown={onKeyDown}>
    <div className="mx-panel-in"><div className="mx-index"><div className="mx-fams">{families.map((family) => <section key={family.label} className={`mx-fam${family.list ? ' list' : ''}`} style={{ '--mx-hue': `var(--mx-h-${family.hue})` }}><h3>{family.label}</h3><ul>{family.tools.map((row) => <li key={row.id}><Link className="mx-row" to={row.route} data-row-id={row.id} data-moment={!row.soon ? MOMENT_OF[row.id] : undefined} data-live={live === row.id ? '' : undefined} data-soon={row.soon || undefined} aria-current={path === row.route || row.views?.includes(path) ? 'page' : undefined} aria-label={row.soon ? `${row.label} (coming soon)` : row.beta ? `${row.label} (beta)` : undefined} aria-describedby={preview?.row.id === row.id ? 'pnav-readout' : undefined} onClick={onPick} onFocus={() => activate(row, family)} onBlur={leave} onPointerEnter={(event) => { if (finePointer() && event.pointerType !== 'touch') { clearTimeout(intent.current); intent.current = setTimeout(() => activate(row, family), INTENT_MS) } }} onPointerLeave={leave} data-pnav-menuitem><MenuGlyph row={row} animated /><MenuName row={row} />{row.beta && <span className="mx-tag">Beta</span>}{row.soon && <span className="mx-tag">Soon</span>}</Link></li>)}</ul></section>)}{coming && <p className="mx-coming">{coming}</p>}</div></div>
      <MenuStage row={preview?.row} family={preview?.family} section={section} brand={brand} path={path} onPick={onPick} onBrandKit={onBrandKit} />
      <MenuFoot section={section} onPick={onPick} onBrandKit={onBrandKit} />
    </div>
  </div>
}
