import SemIcon from '../SemIcon'
import { Legend, RoleGlyph } from './kit'

export const CHECKOUT_ALT = 'A subscription form: the email is confirmed (success), the card number is one digit short (error) and the delivery choice carries a warning about locker size. An information note sits above a neutral Start subscription button, beside an order summary.'

function Field({ label, value, role, helper, trail, select, optional }) {
  return (
    <div className={`sc-fd r-${role}${optional ? ' is-opt' : ''}`}>
      <span className="sc-lb">{label}</span>
      <div className="sc-ib"><span>{value}</span>{select ? <span className="sc-tl is-n"><SemIcon name="caret" size={16} /></span> : <span className="sc-tl"><SemIcon name={trail} size={18} stroke={2} /></span>}</div>
      <p className="sc-hp"><RoleGlyph role={role} size={14} stroke={2} /><span>{helper}</span></p>
    </div>
  )
}

// One form: success, error and warning helpers, an information note that is a tint
// row with no border, and a neutral primary button (a status colour never takes the
// primary action). The summary column and its legend drop away below 760.
export default function CheckoutScene({ info }) {
  return (
    <div className="sc sc-checkout">
      <div className="sc-form">
        <header className="sc-hd"><div><div className="sc-co">Northcote Coffee Roasters</div><h3>Start a subscription</h3></div></header>
        <div className="sc-fgrid">
          <Field label="Email" value="hannah.o@example.com" role="success" helper="Email confirmed" trail="check" />
          <Field label="Postcode" value="3070" role="success" helper="Next-day delivery to Northcote" trail="check" optional />
          <Field label="Card number" value="4242 4242 4242 424" role="error" helper="This card number is one digit short." trail="err" />
          <Field label="Delivery" value="Parcel locker" role="warning" helper="Lockers hold up to 2 kg. Your first box is 1.2 kg." select />
        </div>
        <div className="sc-bn is-flat r-info">
          <RoleGlyph role="info" size={20} />
          <p>We roast on Thursdays. Order by Wednesday 2 pm for this week's roast.</p>
        </div>
        <span className="sc-btn is-ink">Start subscription, $34 a month</span>
        <Legend info={info} className="is-form" />
      </div>
      <aside className="sc-sum">
        <h4>Order summary</h4>
        <div className="sc-ln"><div><b>Ethiopia Guji, 500 g</b><span>Roasted Thursday, whole bean</span></div><span className="n">$34.00</span></div>
        <div className="sc-ln"><div><b>Monthly subscription</b><span>Next box ships Thu 5 Dec</span></div><span className="n">Every month</span></div>
        <div className="sc-ln"><div><b>Delivery</b><span>Parcel locker, 3070</span></div><span className="n">Free</span></div>
        <div className="sc-ln is-tot"><b>Billed today</b><span className="n">$34.00</span></div>
        <p className="sc-fine">Pause, skip or cancel any time before Wednesday 2 pm.</p>
        <Legend info={info} className="is-sum" />
      </aside>
    </div>
  )
}
