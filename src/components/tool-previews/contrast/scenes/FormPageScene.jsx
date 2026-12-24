// Form, as a page: the settings of "Ledgerly", a made-up bookkeeping app. Hanken Grotesk throughout.
// Four fields (rest, filled, error, focus), a checkbox and a radio pair, and two buttons. A short help
// column sits beside the fields. Dialog only; the inline stage keeps its own FormScene.
import { Page } from './sceneKit.jsx'
import { plainPart } from './sceneParts.js'
import { FORM_JOBS } from '../dialogChecks.js'
import { LARGE_NEEDS } from '../checks.js'

const [TEXT, EDGE] = FORM_JOBS
// A 24px heading is traced under "text" but only has to reach the large-text 3:1.
const HEADING = { key: 'large', needs: LARGE_NEEDS }

export default function FormPageScene({ fg, bg, ratio, theme, check, narrow, chrome }) {
  const p = (roles, ...jobs) => plainPart(roles, jobs, ratio, check)
  return (
    <Page scene="form" name="Form" what="a settings form in Ledgerly" accent="oklch(0.52 0.1 255)" {...{ fg, bg, ratio, theme, check, narrow, chrome }}>
      <header className="pg-top">
        <div className="pg-wm" data-group="brand" {...p('text', TEXT)}>
          <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true"><rect x="2" y="2" width="16" height="16" rx="3" fill="none" stroke="var(--accent)" strokeWidth="1.800" /><path d="M6 13V9M10 13V6M14 13v-2" stroke="var(--accent)" strokeWidth="1.800" strokeLinecap="round" /></svg>Ledgerly
        </div>
        {narrow ? (
          <span className="pg-menu" data-group="nav" {...p('text', TEXT)}>Menu</span>
        ) : (
          <nav className="pg-nav" data-group="nav" {...p('text', TEXT)}><span>Invoices</span><span>Bank feeds</span><span>Reports</span><span className="is-cur">Settings</span></nav>
        )}
      </header>

      <div className="fm-main">
        <div className="fm-form" data-role="pair">
          <h1 data-group="heading" {...p('text', HEADING)}>Business details</h1>
          <div className="fm-f" data-group="f-rest">
            <span className="fm-lab" {...p('text', TEXT)}>Business name</span>
            <span className="fm-in" {...p('edge', EDGE)} />
            <span className="fm-hint" {...p('text', TEXT)}>As it appears on your invoices.</span>
          </div>
          <div className="fm-f" data-group="f-filled">
            <span className="fm-lab" {...p('text', TEXT)}>ABN</span>
            <span className="fm-in" {...p('text edge', TEXT, EDGE)}>12 345 678 901</span>
          </div>
          <div className="fm-f" data-group="f-error">
            <span className="fm-lab" {...p('text', TEXT)}>Email for receipts</span>
            <span className="fm-in is-err" {...p('text edge', TEXT, EDGE)}>accounts@harbourrow</span>
            <span className="fm-msg" {...p('text', TEXT)}>
              <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6.500" fill="none" stroke="currentColor" strokeWidth="1.500" /><path d="M8 4.500v4M8 10.700v.1" stroke="currentColor" strokeWidth="1.700" strokeLinecap="round" /></svg>
              Enter a full address, like name@example.com.
            </span>
          </div>
          <div className="fm-f" data-group="f-focus">
            <span className="fm-lab" {...p('text', TEXT)}>Invoice prefix</span>
            <span className="fm-in is-focus" {...p('text edge', TEXT, EDGE)}>HR-<i className="fm-caret" /></span>
          </div>
          <div className="fm-choices" data-group="choices">
            <span className="fm-opt">
              <span className="fm-box" {...p('edge', EDGE)}><svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true"><path d="m2.500 7.500 3 3 6-7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg></span>
              <span {...p('text', TEXT)}>Email me a monthly summary</span>
            </span>
            <span className="fm-opt">
              <span className="fm-radio is-on" {...p('edge', EDGE)} /><span {...p('text', TEXT)}>Cash basis</span>
            </span>
            <span className="fm-opt">
              <span className="fm-radio" {...p('edge', EDGE)} /><span {...p('text', TEXT)}>Accrual basis</span>
            </span>
          </div>
          <div className="fm-btns" data-group="buttons">
            <span className="fm-btn is-fill" {...p('text', TEXT)}>Save changes</span>
            <span className="fm-btn is-out" {...p('text edge', TEXT, EDGE)}>Cancel</span>
          </div>
        </div>
        <aside className="fm-help" data-group="help">
          <p className="fm-help-h" {...p('text', TEXT)}>Why we ask</p>
          <p {...p('text', TEXT)}>Your ABN and business name print on every invoice, so clients can match a payment to you.</p>
          <p {...p('text', TEXT)}>Receipts go to one inbox. You can change it any time without touching past invoices.</p>
        </aside>
      </div>
    </Page>
  )
}
