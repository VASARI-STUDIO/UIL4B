// Kettlebird Trade: the wholesale orders screen, painted with the user's palette. A picture: nothing
// focusable. One stacked bar spends the three brand colours once (Red Shift is Primary, Gold Hour is
// Secondary, Second Wind is Accent; tradeVars moves one off a neighbour it would read as); status words use
// the status inks with a dot; the bulk bar is Deep. Drawn 1280 wide; `phone` is the 390 layout (cards, no table).
import { tradeVars } from './tradeVars.js'
import '../../../../styles/scenes/preview-fonts.css'
import './trade.css'

const Ico = ({ d }) => <svg className="tr-i" viewBox="0 0 16 16" aria-hidden="true" focusable="false"><path d={d} /></svg>
const PATH = {
  home: 'M2.5 7 8 2.5 13.5 7v6.5h-11Z', box: 'M2 5l6-3 6 3v6l-6 3-6-3ZM2 5l6 3 6-3M8 8v6', store: 'M2 6.5 3 2.5h10l1 4M2.5 6.5v7h11v-7M6 13.5v-4h4v4',
  can: 'M4.5 2h7a1.5 1.5 0 0 1 1.5 1.5v9a1.5 1.5 0 0 1-1.5 1.5h-7A1.5 1.5 0 0 1 3 12.5v-9A1.5 1.5 0 0 1 4.5 2ZM4.5 5h7M4.5 11h7',
  truck: 'M1.5 4h8v7h-8ZM9.5 6.5h3l2 2.5v2h-5', chart: 'M2.5 13.5h11M4.5 11V7M8 11V4M11.5 11V8.5', search: 'M7 2.5a4.5 4.5 0 1 0 0 9 4.5 4.5 0 0 0 0-9ZM10.5 10.5l3 3',
  plus: 'M8 3v10M3 8h10', out: 'M8 10V2.5M5 5.5l3-3 3 3M3 9.5v4h10v-4', menu: 'M2.5 4.5h11M2.5 8h11M2.5 11.5h11',
}
const Mark = () => <svg className="tr-logo" viewBox="0 0 30 16" aria-hidden="true" focusable="false"><path d="M1 15a14 14 0 0 1 28 0Z" style={{ fill: 'var(--pv-primary)' }} /></svg>

const NAV = [['home', 'Home'], ['box', 'Orders', '38'], ['store', 'Stockists'], ['can', 'Products'], ['truck', 'Deliveries'], ['chart', 'Reports']]
// [id, stockist, suburb, flavour, cases, value, delivery, status label, status tone]
const ROWS = [
  ['KB-2291', 'Wide Open Road', 'Brunswick', 'red', 40, '$1,800', 'Mon 22 Dec', 'Picking', 'in', true],
  ['KB-2290', 'Ceres Grocery', 'East Brunswick', 'gold', 24, '$1,080', 'Mon 22 Dec', 'Picking', 'in', true],
  ['KB-2288', 'Fitzroy Pool Kiosk', 'Fitzroy North', 'wind', 60, '$2,700', 'Fri 19 Dec', 'Packed', 'ok'],
  ['KB-2284', 'Gertrude St Enoteca', 'Fitzroy', 'red', 12, '$540', 'Thu 18 Dec', 'Late, 1 day', 'er'],
  ['KB-2281', 'Peninsula Hot Springs', 'Fingal', 'gold', 96, '$4,320', 'Thu 18 Dec', 'Awaiting stock', 'wn'],
  ['KB-2277', 'Rumi Bakery', 'Coburg', 'red', 18, '$810', 'Wed 17 Dec', 'Delivered', 'mu'],
  ['KB-2274', 'Clifton Hill Cellars', 'Clifton Hill', 'wind', 30, '$1,350', 'Tue 16 Dec', 'Delivered', 'mu'],
  ['KB-2270', 'Merri Creek Climbing', 'Thornbury', 'red', 36, '$1,620', 'Mon 15 Dec', 'Delivered', 'mu'],
  ['KB-2266', 'Northcote Social Club', 'Northcote', 'gold', 48, '$2,160', 'Fri 12 Dec', 'Delivered', 'mu'],
]
const FLAVOUR = { red: ['Red Shift', 'var(--pv-primary)'], gold: ['Gold Hour', 'var(--pv-field)', 'var(--pv-field-sep)'], wind: ['Second Wind', 'var(--pv-accent)'] }

const Fl = ({ k }) => {
  const [name, dot, edge] = FLAVOUR[k]
  return <span className="tr-fl" style={{ '--d': dot, '--e': edge || 'transparent' }}>{name}</span>
}
const Cb = ({ on }) => <span className={`tr-cb${on ? ' on' : ''}`} />

/**
 * @param {object} props
 * @param {object} props.roles from derivePaletteRoles
 * @param {string[]} [props.extras] palette colours beyond the five slots
 * @param {'light'|'dark'} [props.theme]
 * @param {boolean} [props.phone] the 390 px layout
 */
export default function TradeDashboard({ roles, extras = [], theme = 'light', phone = false }) {
  return (
    <div
      className={`pps tr${phone ? ' tr--phone' : ''}`}
      style={tradeVars(roles, extras)}
      role="img"
      aria-label={`Kettlebird Trade orders screen preview using your palette, ${theme} theme`}
    >
      <div className="tr-mtop"><b><Mark />Kettlebird Trade</b><span><Ico d={PATH.menu} /></span></div>
      <aside className="tr-side" data-role="subtle">
        <div className="tr-ws"><Mark /><div><b>Kettlebird</b><span>Trade portal</span></div></div>
        <nav className="tr-nav">
          {NAV.map(([i, label, count]) => (
            <span key={label} className={label === 'Orders' ? 'is-on' : undefined}><Ico d={PATH[i]} />{label}{count && <em className="tr-c">{count}</em>}</span>
          ))}
        </nav>
        <div className="tr-me"><i>MT</i><div>Mia Tran<span>Sales, VIC</span></div></div>
      </aside>
      <main className="tr-main">
        <div className="tr-top">
          <h1>Orders</h1><p>1 to 19 December</p>
          <div className="tr-acts"><span className="tr-b tr-o"><Ico d={PATH.out} />Export</span><span className="tr-b tr-p" data-role="primary"><Ico d={PATH.plus} />New order</span></div>
        </div>

        <section className="tr-sum">
          <div className="tr-lead">
            <span>Cases shipped</span><b>9,840 cases</b><small>Up 1,120 on November, same days</small>
            <div className="tr-stats"><div><b>38</b>open orders</div><div className="tr-late"><b>3</b>late</div><div><b>27</b>cases per order</div></div>
          </div>
          <div className="tr-mix">
            <h2><span>Flavour mix, cases shipped</span><span>9,840</span></h2>
            <div className="tr-bar">
              <div className="tr-s1" data-role="primary" />
              <div className="tr-s2" data-role="secondary"><span className="tr-tip">Gold Hour <b>2,657 cases</b> · 27%</span></div>
              <div className="tr-s3" data-role="accent" />
            </div>
            <div className="tr-keys">
              <div><i style={{ background: 'var(--pv-primary)' }} />Red Shift <span>5,117</span></div>
              <div><i style={{ background: 'var(--pv-field)', boxShadow: 'inset 0 0 0 1.5px var(--pv-field-sep)' }} />Gold Hour <span>2,657</span></div>
              <div><i style={{ background: 'var(--pv-accent)' }} />Second Wind <span>2,066</span></div>
            </div>
          </div>
        </section>

        <div className="tr-filters">
          <div className="tr-q"><Ico d={PATH.search} />Search orders or stockists</div>
          <div className="tr-seg"><span className="is-on">All</span><span>Open</span><span>Late</span><span>Delivered</span></div>
          <span className="tr-r">Showing 9 of 38</span>
        </div>

        <table className="tr-table">
          <thead><tr><th><Cb /></th><th>Order</th><th>Stockist</th><th>Suburb</th><th>Lead flavour</th><th className="n">Cases</th><th className="n">Value</th><th>Delivery</th><th>Status</th></tr></thead>
          <tbody>
            {ROWS.map(([id, who, sub, fl, cases, value, when, label, tone, sel]) => (
              <tr key={id} className={sel ? 'sel' : undefined}>
                <td><Cb on={sel} /></td><td className="id">{id}</td><td>{who}</td><td className="sub">{sub}</td>
                <td><Fl k={fl} /></td><td className="n">{cases}</td><td className="n">{value}</td><td>{when}</td>
                <td><span className={`tr-st ${tone}`} data-role={tone === 'mu' ? undefined : 'status'}>{label}</span></td>
              </tr>
            ))}
          </tbody>
          <tfoot><tr><td /><td colSpan={8}>
            <div className="tr-bulk" data-role="deep"><b>2 selected</b><span>64 cases · $2,880</span><i className="sep" /><span className="tr-btn">Mark packed</span><span className="tr-btn">Print labels</span><span className="tr-btn">Message stockists</span><span className="tr-btn x">Clear selection</span></div>
          </td></tr></tfoot>
        </table>

        <ul className="tr-cards">
          {ROWS.slice(0, 5).map(([id, who, , fl, cases, , , label, tone, sel]) => (
            <li key={id} className={sel ? 'sel' : undefined}>
              <Cb on={sel} /><span><b className="id">{id}</b> {who}</span><span className="r">{cases}</span>
              <span className="l2"><Fl k={fl} /><span className={`tr-st ${tone}`} data-role={tone === 'mu' ? undefined : 'status'}>{label}</span></span>
            </li>
          ))}
        </ul>
        <div className="tr-mbulk" data-role="deep"><p><b>2 selected</b>, 64 cases</p><span className="tr-btn">Mark packed</span><span className="tr-btn">Print labels</span></div>
        <div className="tr-pager"><span>Page 1 of 5</span><span>Totals for the filter: 38 orders, 1,012 cases, $45,540</span></div>
      </main>
    </div>
  )
}
