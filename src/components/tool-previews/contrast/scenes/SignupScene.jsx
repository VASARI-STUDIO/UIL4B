// Sign-up: Moonah Point Walks, a guided dusk walk. Literata display, Instrument Sans UI. Form left,
// photo right bleeding to the frame edge, a walk-details strip under it.
import { Page, Photo } from './sceneKit.jsx'
import { part } from './sceneParts.js'

// Stand-in photo until the real one lands: swap this one constant.
const PHOTO = { src: '/samples/from-image/coast.webp', thumb: '/samples/from-image/coast-thumb.webp' }

export default function SignupScene({ fg, bg, ratio, theme, check, narrow, chrome }) {
  const p = (r) => part(r, ratio, check)
  return (
    <Page scene="signup" name="Sign-up form" what="a Moonah Point Walks booking page" accent="oklch(0.74 0.12 52)" {...{ fg, bg, ratio, theme, check, narrow, chrome }}>
      <header className="pg-top">
        <div className="pg-wm" data-group="brand" {...p('large')}>
          <svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true"><path d="M14.5 2.2a9 9 0 1 0 5.3 13.2A7.4 7.4 0 0 1 14.5 2.2Z" fill="var(--accent)" /></svg>
          Moonah Point
        </div>
        {narrow ? (
          <span className="pg-menu" data-group="nav" {...p('body')}>Menu</span>
        ) : (
          <div className="pg-navwrap" data-group="nav">
            <nav className="pg-nav" {...p('body')}>
              <span className="is-cur">Walks</span><span>Dates</span><span>Gift a walk</span><span>Journal</span>
            </nav>
            <span className="su-signin" {...p('ui-border')}><span {...p('button-label')}>Sign in</span></span>
          </div>
        )}
      </header>

      <div className="su-main">
        <section className="su-copy">
          <h1 data-group="headline" {...p('large')}>Walk the headland at last light</h1>
          <p className="su-lede" data-group="intro" {...p('body')}>The cliff track with a ranger, timed so you reach the lookout as the sun goes. Groups of twelve, Thursdays and Saturdays.</p>

          <div className="su-form" data-group="form">
            <div className="su-fields">
              <div className="su-f is-wide">
                <span className="su-lab" {...p('label')}>Full name</span>
                <div className="su-in" {...p('ui-border')}><span {...p('body')}>Mia Okafor</span></div>
              </div>
              <div className="su-f is-wide">
                <span className="su-lab" {...p('label')}>Email</span>
                <div className="su-in is-err" {...p('ui-border')}><span {...p('body')}>mia.okafor.example.com.au</span></div>
                <p className="su-msg" {...p('error')}>
                  <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" {...p('alert-icon')}><path d="M8 1.5 15 14H1L8 1.5Z" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" /><path d="M8 6v3.5M8 11.4v.1" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /></svg>
                  Add an @ to this email, for example mia@example.com.au
                </p>
              </div>
              <div className="su-f">
                <span className="su-lab" {...p('label')}>Date</span>
                <div className="su-in is-focus" {...p('focus')}><span {...p('body')}>Thu 14 Jan, 7:40 pm</span><span className="su-caret" /></div>
                <p className="su-msg" {...p('help')}>We send the meeting point the day before.</p>
              </div>
              <div className="su-f">
                <span className="su-lab" {...p('label')}>Walkers</span>
                <div className="su-in is-sel" {...p('ui-border')}>
                  <span {...p('body')}>2 adults</span>
                  <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true" {...p('ui-border')}><path d="m3 5 4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
                </div>
              </div>
            </div>
            <div className="su-act">
              <span className="su-btn" {...p('button-label')}>Book two places</span>
              <span className="su-sum" {...p('figures')}>$96.00 total, paid now</span>
            </div>
            <p className="su-legal" {...p('body')}>Free to cancel up to 48 hours before. By booking you agree to our walking terms and privacy policy.</p>
          </div>
        </section>

        <aside className="su-visual">
          <figure className="su-photo">
            <Photo photo={PHOTO} sizes={narrow ? '390px' : '600px'} />
          </figure>
          <div className="su-stats" data-group="stats">
            <dl className="su-dl">
              <div><dt {...p('label')}>Distance</dt><dd {...p('large')}>6.2 km</dd></div>
              <div><dt {...p('label')}>Walking time</dt><dd {...p('large')}>2 h 40</dd></div>
              <div><dt {...p('label')}>Grade</dt><dd {...p('large')}>Moderate</dd></div>
            </dl>
            <p {...p('body')}>Meets at the Moonah Point car park. Bring a torch for the walk back.</p>
          </div>
        </aside>
      </div>
    </Page>
  )
}
