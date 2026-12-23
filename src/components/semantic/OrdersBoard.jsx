import SemIcon, { ROLE_GLYPH } from './SemIcon'
import { STATE_META } from './config'
import { GROUNDS } from '../../utils/semanticRoleModel'
import { textColorForBg } from '../../utils/colors'
import { COMPACT_MESSAGES, MESSAGES, roleStyle } from './ordersContent'

export function Message({ role, short = false, compact = false }) {
  const words = MESSAGES[role]
  return <><SemIcon name={ROLE_GLYPH[role]} size={22} /><span className="sc-message-copy"><b>{compact ? COMPACT_MESSAGES[role] : words[0]}</b><span>{short ? words[2] || words[1] : words[1]}</span></span></>
}

const ORDERS = [
  [1051, 'Customer 1051', '$64.50', 'Sent', 'success'],
  [1050, 'Customer 1050', '$120.00', 'Packing'],
  [1049, 'Customer 1049', '$32.00', 'Due Monday', 'info'],
  [1048, 'Customer 1048', '$75.00', 'Delivered', 'success', 'sc-order-extra'],
  [1047, 'Customer 1047', '$48.00', 'Delivered', 'success', 'sc-order-low'],
  [1046, 'Customer 1046', '$156.00', 'Delivered', 'success', 'sc-order-low'],
  [1045, 'Customer 1045', '$27.50', 'Refunded', null, 'sc-order-last sc-order-low'],
]

export default function OrdersBoard({ tokens, mode, brand, onEdit }) {
  const pick = (role) => ({
    type: 'button', onClick: () => onEdit(role),
    'aria-label': `Change ${STATE_META[role].label}: ${MESSAGES[role][0]}`,
    style: roleStyle(tokens[role]),
  })
  return (
    <section className="sc-orders" aria-label={`${mode === 'dark' ? 'Dark' : 'Light'} orders example`}
      data-mode={mode} style={{ '--sc-page': GROUNDS[mode], '--sc-body': mode === 'dark' ? '#F1F0EC' : '#121418', '--sc-line': mode === 'dark' ? '#363940' : '#D1D5DB', '--sc-quiet': mode === 'dark' ? '#B7BCC6' : '#506078' }}>
      <div className="sc-orders-inner">
        <div className="sc-orders-head"><h2>Orders</h2><span className="sc-sample-go" style={{ background: brand, color: textColorForBg(brand) }}>New order</span></div>
        <button className="sc-alert sc-deliveries" {...pick('info')}><Message role="info" /><span className="sc-sample-go">See dates</span></button>
        <div className="sc-order-table" role="table" aria-label="Sample orders">
          <div className="sc-order-row sc-order-heading" role="row">{['Order', 'Customer', 'Total', 'Status'].map((v) => <span key={v} role="columnheader">{v}</span>)}</div>
          <div className="sc-order-error" style={roleStyle(tokens.error)}>
            <div className="sc-order-row" role="row"><span role="cell">1052</span><span role="cell">Customer 1052</span><span role="cell">$86.00</span><span className="sc-order-status" role="cell"><SemIcon name="err" />Not paid</span></div>
            <button className="sc-error-detail" {...pick('error')}><span className="sc-message-copy"><b>{MESSAGES.error[0]}</b><span>{MESSAGES.error[1]}</span></span><span className="sc-sample-go">Send a new link</span></button>
          </div>
          {ORDERS.map(([id, customer, total, status, role, extra]) => <div key={id} className={`sc-order-row ${extra || ''}`} role="row">
            <span role="cell">{id}</span><span role="cell">{customer}</span><span role="cell">{total}</span><span role="cell">{role ? <button className="sc-order-status" {...pick(role)}><SemIcon name={ROLE_GLYPH[role]} />{status}</button> : status}</span>
          </div>)}
        </div>
        <div className="sc-order-side">
          <button className="sc-alert sc-stock" {...pick('warning')}><Message role="warning" /><span className="sc-meter"><i /></span><span className="sc-quantity"><span className="sc-sample-field"><span>How many</span>24</span><span className="sc-sample-go">Order more</span></span></button>
          <button className="sc-alert sc-shipment" {...pick('success')}><Message role="success" /><span className="sc-progress"><span>Packed</span><span>Sent</span><span>Delivered</span></span></button>
        </div>
      </div>
    </section>
  )
}
