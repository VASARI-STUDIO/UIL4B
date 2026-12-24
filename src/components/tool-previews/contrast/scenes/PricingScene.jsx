// Pricing: Bluedoor Rooms, hall hire by the hour. Gloock display, Hanken Grotesk UI. A photo band, a
// one-line headline with the lede set opposite, then a ruled comparison sheet. On a phone the sheet
// becomes a three-way plan switch showing one plan at a time.
import { Page, Photo } from './sceneKit.jsx'
import { part } from './sceneParts.js'

// Stand-in photo until the real one (a hall with a piano) lands: swap this one constant.
const PHOTO = { src: '/samples/from-image/interior.webp', thumb: '/samples/from-image/interior-thumb.webp' }

// Each row: its label, then one [text, role] per plan.
const ROWS = [
  ['Hours included', ['Pay as you go', 'figures'], ['10', 'figures'], ['24 a month', 'figures']],
  ['Works out at', ['$38.00 an hour', 'figures'], ['$32.00 an hour', 'figures'], ['$22.50 an hour', 'figures']],
  ['Book ahead', ['14 days', 'figures'], ['60 days', 'figures'], ['90 days', 'figures']],
  ['Front door key', ['No', 'body'], ['No', 'body'], ['Yes, with a storage shelf', 'body']],
  ['Cancel free', ['48 hours before', 'figures'], ['48 hours before', 'figures'], ['24 hours before', 'figures']],
]

export default function PricingScene({ fg, bg, ratio, theme, check, narrow, chrome }) {
  const p = (r) => part(r, ratio, check)
  // On a phone the prices come straight after the headline, and this reads after them.
  const lede = <p className="pc-lede" data-group="intro" {...p('body')}>A sunlit 60 m² hall with a sprung floor and an upright piano. Heating, wifi and the kettle are in every plan.</p>
  return (
    <Page scene="pricing" name="Pricing table" what="a Bluedoor Rooms hire page" accent="oklch(0.47 0.17 263)" {...{ fg, bg, ratio, theme, check, narrow, chrome }}>
      <header className="pg-top">
        <div className="pg-wm" data-group="brand" {...p('large')}>
          <svg width="16" height="22" viewBox="0 0 16 22" aria-hidden="true"><rect x="1" y="1" width="14" height="20" rx="1" fill="var(--accent)" /><circle cx="11.5" cy="11.5" r="1.2" fill="var(--pair-bg)" /></svg>
          Bluedoor Rooms
        </div>
        {narrow ? (
          <span className="pg-menu" data-group="nav" {...p('body')}>Menu</span>
        ) : (
          <div className="pg-navwrap" data-group="nav">
            <nav className="pg-nav" {...p('body')}><span>The room</span><span className="is-cur">Pricing</span><span>Calendar</span><span>Visit</span></nav>
            <span className="pc-cta" {...p('button-label')}>Book a room</span>
          </div>
        )}
      </header>

      <figure className="pc-band"><Photo photo={PHOTO} sizes={narrow ? '390px' : '1280px'} /></figure>

      <section className="pc-intro">
        <h1 data-group="headline" {...p('large')}>Hire the hall by the hour, or keep a key</h1>
        {!narrow && lede}
      </section>

      {narrow ? (
        <div className="pc-phone" data-group="plans">
          <div className="pc-seg" {...p('ui-border')}>
            <span {...p('button-label')}>Casual</span><span className="is-on" {...p('button-label')}>Ten hours</span><span {...p('button-label')}>Resident</span>
          </div>
          <div className="pc-card">
            <div className="pc-row1"><span className="pc-name" {...p('large')}>Ten hours</span><span className="pc-price"><b {...p('large')}>$320</b> <span {...p('body')}>for 10</span></span></div>
            <p className="pc-for" {...p('body')}>For a weekly class over a term. Best value for a term.</p>
            <dl>
              <div><dt {...p('label')}>Works out at</dt><dd {...p('figures')}>$32.00 an hour</dd></div>
              <div><dt {...p('label')}>Book ahead</dt><dd {...p('figures')}>60 days</dd></div>
              <div><dt {...p('label')}>Front door key</dt><dd {...p('body')}>No</dd></div>
              <div><dt {...p('label')}>Cancel free</dt><dd {...p('figures')}>48 hours before</dd></div>
            </dl>
            <span className="pc-b is-fill" {...p('button-label')}>Buy ten hours</span>
          </div>
        </div>
      ) : (
        <div className="pc-plans" data-group="plans">
          <div className="pc-h is-blank" />
          <div className="pc-h"><span className="pc-name" {...p('large')}>Casual</span><span className="pc-for" {...p('body')}>For the odd class or rehearsal</span></div>
          <div className="pc-h is-pick"><span className="pc-name" {...p('large')}>Ten hours</span><span className="pc-for" {...p('body')}>For a weekly class over a term</span><span className="pc-note" {...p('label')}>Best value for a term</span></div>
          <div className="pc-h"><span className="pc-name" {...p('large')}>Resident</span><span className="pc-for" {...p('body')}>For a teacher who is here most weeks</span></div>

          <div className="pc-price is-blank" />
          <div className="pc-price"><b {...p('large')}>$38</b><span {...p('body')}>an hour</span></div>
          <div className="pc-price"><b {...p('large')}>$320</b><span {...p('body')}>for 10 hours</span></div>
          <div className="pc-price"><b {...p('large')}>$540</b><span {...p('body')}>a month</span></div>

          {ROWS.flatMap(([label, ...cells]) => [
            <div key={label} className="pc-rl" {...p('label')}>{label}</div>,
            ...cells.map(([text, role], i) => <div key={`${label}-${i}`} className="pc-v" {...p(role)}>{text}</div>),
          ])}

          <div className="pc-go is-blank" />
          <div className="pc-go"><span className="pc-b is-out" {...p('ui-border')}><span {...p('button-label')}>Book an hour</span></span></div>
          <div className="pc-go"><span className="pc-b is-fill" {...p('button-label')}>Buy ten hours</span></div>
          <div className="pc-go"><span className="pc-b is-out" {...p('ui-border')}><span {...p('button-label')}>Ask about a key</span></span></div>
        </div>
      )}

      {narrow && lede}
      <p className="pc-foot" data-group="note" {...p('body')}>Prices in AUD and include GST. Resident plans hold a $50.00 key bond, refunded when you hand the key back.</p>
    </Page>
  )
}
