// Form, as a page: the settings of "Ledgerly", a made-up bookkeeping app. Hanken Grotesk throughout.
// Four fields (rest, filled, error, focus), a checkbox and a radio pair, and two buttons. A short help
// column sits beside the fields. Dialog only; the inline stage keeps its own FormScene.
import { Page } from './sceneKit.jsx'
import { plainPart } from './sceneParts.js'

export default function FormPageScene({ fg, bg, ratio, theme, narrow }) {
  const p = plainPart
  return (
    <Page scene="form" name="Form" what="a settings form in Ledgerly" accent="oklch(0.52 0.1 255)" {...{ fg, bg, ratio, theme, narrow }}>
      <header className="pg-top">
        <div className="pg-wm" {...p('text')}>
          <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true"><rect x="2" y="2" width="16" height="16" rx="3" fill="none" stroke="var(--accent)" strokeWidth="1.800" /><path d="M6 13V9M10 13V6M14 13v-2" stroke="var(--accent)" strokeWidth="1.800" strokeLinecap="round" /></svg>Ledgerly
        </div>
        {narrow ? (
          <span className="pg-menu" {...p('text')}>Menu</span>
        ) : (
          <nav className="pg-nav" {...p('text')}><span>Invoices</span><span>Bank feeds</span><span>Reports</span><span className="is-cur">Settings</span></nav>
        )}
      </header>

      <div className="fm-main">
        <div className="fm-form" data-role="pair">
          {/* 24px, so it only has to reach 3:1: it is the page's one piece of large text. */}
          <h1 {...p('heading')}>Business details</h1>
          <div className="fm-f">
            <span className="fm-lab" {...p('text')}>Business name</span>
            <span className="fm-in" {...p('edge')} />
            <span className="fm-hint" {...p('text')}>As it appears on your invoices.</span>
          </div>
          <div className="fm-f">
            <span className="fm-lab" {...p('text')}>ABN</span>
            <span className="fm-in" {...p('text edge')}>12 345 678 901</span>
          </div>
          <div className="fm-f">
            <span className="fm-lab" {...p('text')}>Email for receipts</span>
            <span className="fm-in is-err" {...p('text edge')}>accounts@harbourrow</span>
            <span className="fm-msg" {...p('text')}>
              <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6.500" fill="none" stroke="currentColor" strokeWidth="1.500" /><path d="M8 4.500v4M8 10.700v.1" stroke="currentColor" strokeWidth="1.700" strokeLinecap="round" /></svg>
              Enter a full address, like name@example.com.
            </span>
          </div>
          <div className="fm-f">
            <span className="fm-lab" {...p('text')}>Invoice prefix</span>
            <span className="fm-in is-focus" {...p('text edge')}>HR-<i className="fm-caret" /></span>
          </div>
          <div className="fm-choices">
            <span className="fm-opt">
              <span className="fm-box" {...p('edge')}><svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true"><path d="m2.500 7.500 3 3 6-7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg></span>
              <span {...p('text')}>Email me a monthly summary</span>
            </span>
            <span className="fm-opt">
              <span className="fm-radio is-on" {...p('edge')} /><span {...p('text')}>Cash basis</span>
            </span>
            <span className="fm-opt">
              <span className="fm-radio" {...p('edge')} /><span {...p('text')}>Accrual basis</span>
            </span>
          </div>
          <div className="fm-btns">
            <span className="fm-btn is-fill" {...p('text')}>Save changes</span>
            <span className="fm-btn is-out" {...p('text edge')}>Cancel</span>
          </div>
        </div>
        <aside className="fm-help">
          <p className="fm-help-h" {...p('text')}>Why we ask</p>
          <p {...p('text')}>Your ABN and business name print on every invoice, so clients can match a payment to you.</p>
          <p {...p('text')}>Receipts go to one inbox. You can change it any time without touching past invoices.</p>
        </aside>
      </div>
    </Page>
  )
}
