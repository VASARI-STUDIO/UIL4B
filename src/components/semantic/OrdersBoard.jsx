import { useLayoutEffect, useRef } from 'react'
import SemIcon, { ROLE_GLYPH } from './SemIcon'
import { STATE_META } from './config'
import { GROUNDS } from '../../utils/semanticRoleModel'
import { textColorForBg, contrastRatio } from '../../utils/colors'
import useCloseUp from './useCloseUp'
import { COMPACT_MESSAGES, MESSAGES, roleStyle } from './ordersContent'

export function Message({ role, short = false, compact = false }) {
  const words = MESSAGES[role]
  return <><SemIcon name={ROLE_GLYPH[role]} size={22} /><span className="sc-message-copy"><b>{compact ? COMPACT_MESSAGES[role] : words[0]}</b><span>{short ? words[2] || words[1] : words[1]}</span></span></>
}

/** What a message asks for or shows under its words: a button, the stock left, or how far an order is. */
export function MessageAction({ role }) {
  if (role === 'error') return <span className="sc-sample-go">Send a new link</span>
  if (role === 'info') return <span className="sc-sample-go">See dates</span>
  if (role === 'success') return <span className="sc-progress"><span>Packed</span><span>Sent</span><span>Delivered</span></span>
  return <><span className="sc-meter"><i /></span><span className="sc-quantity"><span className="sc-sample-field"><span>How many</span>24</span><span className="sc-sample-go">Order more</span></span></>
}

const ORDERS = [
  [1051, 'Tom Weir', '$64.50', 'Sent', 'success'],
  [1050, 'Ana Costa', '$120.00', 'Packing'],
  [1049, 'Sam Okoro', '$32.00', 'Due Monday', 'info'],
  [1048, 'Jo Lindqvist', '$75.00', 'Delivered', 'success', 'sc-order-extra'],
  [1047, 'Mina Park', '$48.00', 'Delivered', 'success', 'sc-order-low'],
  [1046, 'Leo Grant', '$156.00', 'Delivered', 'success', 'sc-order-low'],
  [1045, 'Ruth Adler', '$27.50', 'Refunded', null, 'sc-order-last sc-order-low'],
]

export default function OrdersBoard({ tokens, mode, brand, onEdit, focus }) {
  const table = useRef(null)
  useLayoutEffect(() => {
    const el = table.current
    const fit = () => {
      const rows = [...el.children].slice(2)
      rows.forEach((row) => row.removeAttribute('data-fit-hidden'))
      let used = el.children[0].offsetHeight + el.children[1].offsetHeight
      el.style.minHeight = `${used}px`
      el.parentElement.style.setProperty('--sc-table-min', `${used}px`)
      // Seen close up, a row measures larger than the room it takes.
      const scale = el.getBoundingClientRect().width / el.offsetWidth || 1
      for (const row of rows) {
        const height = row.getBoundingClientRect().height / scale
        if (!height) continue
        used += height
        row.toggleAttribute('data-fit-hidden', used > el.clientHeight + .5)
      }
    }
    fit()
    let frame = 0
    const observer = new ResizeObserver(() => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(fit)
    })
    observer.observe(el)
    observer.observe(el.children[0])
    observer.observe(el.children[1])
    return () => { observer.disconnect(); cancelAnimationFrame(frame) }
  }, [])
  const [view, page] = useCloseUp(focus)
  const pick = (role) => ({
    type: 'button', tabIndex: focus && focus !== role ? -1 : undefined, title: `Change ${STATE_META[role].label}`,
    // The sample's own buttons and field are pictures: only the message around them opens the colour.
    onClick: (e) => { if (!e.target.closest('.sc-sample-go, .sc-sample-field')) onEdit(role) },
    style: roleStyle(tokens[role]),
  })
  return (
    <section ref={view} className="sc-orders" aria-label={`${mode === 'dark' ? 'Dark' : 'Light'} orders example`}
      data-mode={mode} style={{ '--sc-page': GROUNDS[mode], '--sc-body': mode === 'dark' ? '#F1F0EC' : '#121418', '--sc-line': mode === 'dark' ? '#363940' : '#D1D5DB', '--sc-quiet': mode === 'dark' ? '#B7BCC6' : '#506078' }}>
      <div ref={page} className="sc-orders-inner">
        <div className="sc-orders-head"><h2>Spokes <span>Orders</span></h2><span className="sc-sample-go" style={{ background: brand, color: textColorForBg(brand), borderColor: contrastRatio(brand, GROUNDS[mode]) < 3 ? textColorForBg(GROUNDS[mode]) : 'transparent' }}>New order</span></div>
        <button className="sc-alert sc-deliveries" {...pick('info')}><Message role="info" /><MessageAction role="info" /></button>
        <div ref={table} className="sc-order-table" role="table" aria-label="Orders">
          <div className="sc-order-row sc-order-heading" role="row">{['Order', 'Customer', 'Total', 'Status'].map((v) => <span key={v} role="columnheader">{v}</span>)}</div>
          <div className="sc-order-error" style={roleStyle(tokens.error)}>
            <div className="sc-order-row" role="row"><span role="cell">1052</span><span role="cell">Priya Nair</span><span role="cell">$86.00</span><span className="sc-order-status" role="cell"><SemIcon name="err" />Not paid</span></div>
            <button className="sc-error-detail" {...pick('error')}><span className="sc-message-copy"><b>{MESSAGES.error[0]}</b><span>{MESSAGES.error[1]}</span></span><MessageAction role="error" /></button>
          </div>
          {ORDERS.map(([id, customer, total, status, role, extra]) => <div key={id} className={`sc-order-row ${extra || ''}`} role="row">
            <span role="cell">{id}</span><span role="cell">{customer}</span><span role="cell">{total}</span><span role="cell">{role ? <span className="sc-order-status" style={roleStyle(tokens[role])}><SemIcon name={ROLE_GLYPH[role]} />{status}</span> : status}</span>
          </div>)}
        </div>
        <div className="sc-order-side">
          <button className="sc-alert sc-stock" {...pick('warning')}><Message role="warning" /><MessageAction role="warning" /></button>
          <button className="sc-alert sc-shipment" {...pick('success')}><Message role="success" /><span className="sc-shipment-note">Tracking is on the receipt.</span><MessageAction role="success" /></button>
          <section className="sc-pickup"><h3>Collect from Spokes</h3><p>Customers bring their order number.</p><dl><div><dt>Weekdays</dt><dd>9 am–6 pm</dd></div><div><dt>Saturday</dt><dd>9 am–4 pm</dd></div><div><dt>Sunday</dt><dd>Closed</dd></div></dl></section>
        </div>
      </div>
    </section>
  )
}
