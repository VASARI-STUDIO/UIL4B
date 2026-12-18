// The Contrast dialog's three real-world scenes: a sign-up form, a pricing table and an alert with a
// toast. Each is one made-up product. The pair is painted exactly as given (never corrected) on the
// surface that does the jobs under test; the page around it uses neutral chrome roles, or the
// user's palette when "On your palette" is on.
//
// A scene is a picture: no focusable elements. `data-role` names the job an element does (body,
// large, ui, or pair for the surface), which is what a pinned legend chip traces. With Show parts
// on, an element whose job the pair fails also carries `data-fail="on"` and is outlined in place.
import ToolIcon from '../../../tool/ToolIcon'
import { JOBS, fails } from '../dialogChecks.js'
import { ratioLabel } from '../checks.js'

/** The attributes for one part: its job, and whether Show parts marks it as failing. */
const part = (key, ratio, check) => ({
  'data-role': key,
  'data-fail': check && fails(JOBS[key], ratio) ? 'on' : undefined,
})

function Frame({ name, product, nav, fg, bg, chrome, narrow, theme, ratio, jobs, className, children }) {
  const style = {
    '--ctd-fg': fg, '--ctd-bg': bg,
    '--ctd-c-bg': chrome.bg, '--ctd-c-ink': chrome.ink, '--ctd-c-dim': chrome.dim,
    '--ctd-c-line': chrome.line, '--ctd-c-sel': chrome.sel, '--ctd-c-ok': chrome.ok, '--ctd-c-err': chrome.err,
  }
  const bad = jobs.filter((j) => fails(JOBS[j], ratio)).map((j) => JOBS[j].name.toLowerCase())
  const verdict = bad.length ? `${bad.join(' and ')} fail at ${ratioLabel(ratio)}.` : `Every part passes at ${ratioLabel(ratio)}.`
  return (
    <div
      className={`ctd-s ${className}${narrow ? ' is-narrow' : ''}`}
      style={style}
      role="img"
      aria-label={`${name}, a ${product} screen in your colours, ${theme} theme. ${verdict}`}
    >
      <header className="ctd-s-top">
        <b className="ctd-s-wm">{product}</b>
        {!narrow && nav.map((n, i) => <span key={n} className={i === 0 ? 'is-cur' : undefined}>{n}</span>)}
      </header>
      {children}
    </div>
  )
}

/** A line with an icon: the icon carries the meaning, so it is a UI part. */
function Icon({ name, ratio, check, size = 20 }) {
  return <span className="ctd-ico" {...part('ui', ratio, check)}><ToolIcon name={name} size={size} /></span>
}

export function SignupScene({ fg, bg, ratio, theme, check, narrow, chrome }) {
  const p = (k) => part(k, ratio, check)
  return (
    <Frame name="Sign-up form" product="Tidewater Swim School" nav={['Lessons', 'Pools', 'Prices']} jobs={['body', 'large', 'ui']} className="ctd-signup" {...{ fg, bg, ratio, theme, chrome, narrow }}>
      <div className="ctd-s-main">
        {!narrow && (
          <aside className="ctd-s-aside">
            <h2>Swimming lessons for every age, from six months</h2>
            <p>Small classes at Manly, Cleveland and Bribie Island. Your first lesson is free, with no card needed.</p>
          </aside>
        )}
        <section className="ctd-surface" data-role="pair">
          <h3 className="ctd-h" {...p('large')}>Book a free trial lesson</h3>
          <div className="ctd-fld">
            <span className="ctd-lab" {...p('body')}>Parent or carer</span>
            <span className="ctd-in" {...p('ui')}><span {...p('body')}>Priya Raman</span></span>
          </div>
          <div className="ctd-fld">
            <span className="ctd-lab" {...p('body')}>Email</span>
            <span className="ctd-in" {...p('ui')}><span {...p('body')}>priya.raman.example.com.au</span></span>
            <span className="ctd-err" {...p('body')}><Icon name="warning" size={16} {...{ ratio, check }} />Add an @ to this email address, for example priya@example.com.au.</span>
          </div>
          <div className="ctd-fld">
            <span className="ctd-lab" {...p('body')}>Postcode</span>
            <span className="ctd-in is-focus" {...p('ui')}><span {...p('body')}>4160</span></span>
            <span className="ctd-help" {...p('body')}>We use this to find the pool nearest you.</span>
          </div>
          <span className="ctd-btn" {...p('ui')}><span {...p('body')}>Book free trial</span></span>
          <p className="ctd-fine" {...p('body')}>By booking you agree to our terms and privacy policy.</p>
        </section>
      </div>
    </Frame>
  )
}

const PLANS = [
  { name: 'Small', price: '$89.00', rows: ['2 m²', 'Business hours', '$5,000'] },
  { name: 'Medium', price: '$179.00', rows: ['6 m²', '7am to 10pm', '$10,000'], pick: true },
  { name: 'Large', price: '$329.00', rows: ['12 m²', '24 hours', '$20,000'] },
]
const ROW_NAMES = ['Floor area', 'Access', 'Cover included']

export function PricingScene({ fg, bg, ratio, theme, check, narrow, chrome }) {
  const p = (k) => part(k, ratio, check)
  return (
    <Frame name="Pricing table" product="Northgate Storage" nav={['Units', 'Locations', 'Help']} jobs={['body', 'large', 'ui']} className="ctd-pricing" {...{ fg, bg, ratio, theme, chrome, narrow }}>
      <div className="ctd-s-main">
        <section className="ctd-surface" data-role="pair">
          <h3 className="ctd-h" {...p('large')}>Pick a monthly unit</h3>
          <p className="ctd-sub" {...p('body')}>Month to month. Leave any time with 7 days' notice.</p>
          <div className="ctd-tw">
          <span className="ctd-colframe" aria-hidden="true" {...p('ui')} />
          <table className="ctd-tbl">
            <thead>
              <tr>
                <td />
                {PLANS.map((pl) => (
                  <th key={pl.name} scope="col">
                    {pl.pick && <span className="ctd-pill" {...p('ui')}><span {...p('body')}>Most popular</span></span>}
                    <span className="ctd-plan" {...p('large')}>{pl.name}</span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {ROW_NAMES.map((rn, i) => (
                <tr key={rn}>
                  <th scope="row" {...p('body')}>{rn}</th>
                  {PLANS.map((pl) => <td key={pl.name} {...p('body')}>{pl.rows[i]}</td>)}
                </tr>
              ))}
              <tr className="ctd-price">
                <th scope="row" {...p('body')}>Per month</th>
                {PLANS.map((pl) => <td key={pl.name} {...p('large')}>{pl.price}</td>)}
              </tr>
            </tbody>
          </table>
          </div>
          <p className="ctd-fine" {...p('body')}>Prices include GST. A $55.00 bond is refunded when you leave.</p>
        </section>
      </div>
    </Frame>
  )
}

export function AlertScene({ fg, bg, ratio, theme, check, narrow, chrome }) {
  const p = (k) => part(k, ratio, check)
  return (
    <Frame name="Alert and toast" product="Bluegum Energy" nav={['Overview', 'Bills', 'Usage']} jobs={['body', 'ui']} className="ctd-alert" {...{ fg, bg, ratio, theme, chrome, narrow }}>
      <div className="ctd-s-main">
        <section className="ctd-bill">
          <h2>Your bill</h2>
          <p className="ctd-bill-n">$284.60</p>
          <p>Due 21 December. 612 kWh used between 14 September and 13 December.</p>
        </section>
        <div className="ctd-alertbox" role="presentation" data-role="pair">
          <Icon name="warning-circle" size={24} {...{ ratio, check }} />
          <div className="ctd-alert-t">
            <b {...p('body')}>Your payment didn't go through</b>
            <span {...p('body')}>Your card ending 4821 was declined on 14 December. Update it by 21 December to avoid a $15.00 late fee.</span>
            <u {...p('body')}>Update payment method</u>
          </div>
          <Icon name="x" size={20} {...{ ratio, check }} />
        </div>
        <div className="ctd-toast" role="presentation" data-role="pair">
          <Icon name="check-circle" size={20} {...{ ratio, check }} />
          <span {...p('body')}>Payment method saved</span>
          <u {...p('body')}>Undo</u>
        </div>
      </div>
    </Frame>
  )
}
