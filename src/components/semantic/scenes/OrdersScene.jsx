import { Badge, Legend, RoleGlyph } from './kit'

const ORDERS = [
  ['Hannah Okoye', '1 kg, fortnightly', 'Thu 5 Dec', '$64.00', 'success', 'Paid'],
  ['Luca Bianchi', '250 g, weekly', 'Thu 5 Dec', '$19.50', 'error', 'Declined'],
  ['Sarah Whitlock', '500 g, monthly', 'Thu 12 Dec', '$34.00', 'warning', 'Check address'],
  ['Dev Raman', '1 kg, monthly', 'Paused to 6 Jan', '$0.00', 'info', 'Paused'],
  ['Mere Tawhiri', '500 g, fortnightly', 'Thu 5 Dec', '$34.00', 'success', 'Paid'],
  ['Tom Healy', '250 g, weekly', 'Thu 5 Dec', '$19.50', 'error', 'Declined'],
]

export const ORDERS_ALT = 'An error banner says two renewals were declined overnight, above a table of six coffee subscriptions with Paid, Declined, Check address and Paused status badges.'

// A subscriptions table under an error banner: the badges and the banner are the
// role's wash, text and icon steps. The two buttons are drawings, not controls.
export default function OrdersScene({ info }) {
  return (
    <div className="sc sc-orders">
      <header className="sc-hd">
        <div><div className="sc-co">Northcote Coffee Roasters</div><h3>Subscriptions, December</h3></div>
        <span className="sc-btn is-ghost">Export CSV</span>
      </header>
      <div className="sc-bn r-error">
        <RoleGlyph role="error" size={20} />
        <p><b>2 renewals were declined overnight.</b> We will retry at 9 am, or you can retry now.</p>
        <span className="sc-btn is-solid">Retry now</span>
      </div>
      <div className="sc-tb">
        <div className="sc-tr is-th"><span className="cu">Customer</span><span className="pl">Plan</span><span className="nx">Next roast</span><span className="am">Amount</span><span className="st">Status</span></div>
        {ORDERS.map((o) => (
          <div className="sc-tr" key={o[0]}>
            <span className="cu">{o[0]}</span><span className="pl">{o[1]}</span><span className="nx">{o[2]}</span><span className="am">{o[3]}</span>
            <span className="st"><Badge role={o[4]}>{o[5]}</Badge></span>
          </div>
        ))}
      </div>
      <Legend info={info} />
    </div>
  )
}
