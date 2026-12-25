import { Link } from 'react-router-dom'
import useOnline from '../../hooks/useOnline'
import { ONLINE_ONLY, artOf, menuFamilies, menuFootLinks, menuShelf, menuViewAll, shortToolName } from './menuModel'
import { MenuPins } from './MenuStage'
import ToolArt from '../ToolArt'

const ARROW = <svg className="mx-arr" viewBox="0 0 12 12" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M2.5 6h7M6.5 3l3 3-3 3" /></svg>

/** The strip at the foot of the phone sheet. */
export function MenuFoot({ section, start = false, onPick, onBrandKit }) {
  return <div className="mx-sh-foot">{menuFootLinks(section).map((link) => link.brandKit ? <button key={link.label} type="button" className="pnav-ring" onClick={onBrandKit}>{link.label}</button> : <Link key={link.label} to={link.href} onClick={onPick}>{link.label}{ARROW}</Link>)}{start && <Link className="pnav-upgrade mx-start" to="/projects" onClick={onPick}>Start for free</Link>}</div>
}

const rowLabel = (row) => (row.soon ? `${row.label} (coming soon)` : row.beta ? `${row.label} (beta)` : row.label)

/** Tools and Discover as pictures. */
function ToolShelf({ section, showSoon, path, onPick, phone = false }) {
  const { families, soon } = menuShelf(section, { showSoon })
  const online = useOnline()
  return (
    <div className="mx-shelf" data-shelf={section.id}>
      {(phone && section.id === 'create' ? ['Colour', 'Typography', 'Icons', 'Media', 'AI'].map((l) => families.find((f) => f.label === l)).filter(Boolean) : families).map((family) => (
        <section key={family.label} className="mx-fam" data-fam={family.label} style={{ '--mx-n': family.tools.length }}>
          {section.id === 'create' && <h3>{family.label}</h3>}
          <ul>
            {family.tools.map((row) => (
              <li key={row.id}>
                <Link className="mx-tool" to={row.route} data-row-id={row.id} aria-current={path === row.route || row.views?.includes(path) ? 'page' : undefined} aria-label={!online && ONLINE_ONLY.has(row.id) ? `${row.label} (online only)` : rowLabel(row)} onClick={onPick} data-pnav-menuitem>
                  <span className="mx-pic"><span className="mx-ring" aria-hidden="true"><i /></span><ToolArt id={artOf(row)} /></span>
                  <span className="mx-nm">{section.id === 'create' ? shortToolName(row) : row.label}</span>
                  {!online && ONLINE_ONLY.has(row.id) ? <small className="mx-tag">Online only</small> : row.beta && <small className="mx-tag">Beta</small>}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
      {soon.length > 0 && (
        <section className="mx-fam mx-fam-soon">
          <h3>Soon</h3>
          <ul>{soon.map((row) => <li key={row.id}><Link className="mx-soon" to={row.route} data-row-id={row.id} data-soon="" aria-label={rowLabel(row)} onClick={onPick} data-pnav-menuitem>{row.label}</Link></li>)}</ul>
        </section>
      )}
    </div>
  )
}

/** Learn is names only: a guide has nothing to show before it is read. */
function GuideNames({ section, showSoon, path, onPick }) {
  const { families } = menuFamilies(section, { showSoon })
  return (
    <div className="mx-names">
      {families.map((family) => (
        <section key={family.label} className="mx-fam" data-fam={family.label}>
          <h3>{family.label}</h3>
          <ul>{family.tools.map((row) => <li key={row.id}><Link className="mx-row" to={row.route} data-row-id={row.id} aria-current={path === row.route ? 'page' : undefined} onClick={onPick} data-pnav-menuitem><span className="mx-nm">{row.label}</span></Link></li>)}</ul>
        </section>
      ))}
    </div>
  )
}

export function MenuPhoneRows({ section, showSoon, path, onPick }) {
  const Body = section.id === 'learn' ? GuideNames : ToolShelf
  return <>{section.id === 'create' && <MenuPins onPick={onPick} />}<Body section={section} showSoon={showSoon} path={path} onPick={onPick} phone /></>
}

export default function MegaMenu({ ref, section, closing, entrance, path, showSoon, onMouseEnter, onMouseLeave, onKeyDown, onPick, onBrandKit }) {
  const Body = section.id === 'learn' ? GuideNames : ToolShelf
  return <div ref={ref} id="pnav-mega" className="pnav-menu mx-panel" data-menu={section.id} data-closing={closing || undefined} data-swapping={!entrance || undefined} inert={closing || undefined} aria-hidden={closing || undefined} role="region" aria-label={`${section.label} menu`} onMouseOver={onMouseEnter} onMouseLeave={onMouseLeave} onKeyDown={onKeyDown}>
    <div className="mx-panel-in">
      <Body section={section} showSoon={showSoon} path={path} onPick={onPick} />
      <div className="mx-side">
        {section.id === 'create' && <button type="button" className="ui-pill ui-pill-out mx-promo-cta" onClick={onBrandKit} data-pnav-menuitem>Build a brand kit</button>}
        <Link className="mx-foot-link" to={section.viewAllHref} onClick={onPick} data-pnav-menuitem>{menuViewAll(section)}{ARROW}</Link>
      </div>
    </div>
  </div>
}
