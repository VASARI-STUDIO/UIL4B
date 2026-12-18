// Tidemark House: a boutique coastal hotel's home page, painted with the user's palette. A picture:
// nothing focusable. Colour comes from `roles` through tidemarkVars(): Primary is the booking bar only,
// Accent the room price lines (as text), Secondary the Slow days band (as a tint), Deep the closing band
// and footer. The two photographs are UI L4B's own sample set (public/samples/from-image).
import { tidemarkVars } from './tidemarkVars.js'
import '../../../../styles/scenes/tidemark-fonts.css'
import './tidemark.css'

// The two serif faces are fetched when the dialog chunk loads, so picking this scene paints Newsreader, not Georgia.
if (typeof document !== 'undefined') {
  for (const href of ['/fonts/newsreader/Newsreader-var.latin.woff2', '/fonts/newsreader/Newsreader-Italic-var.latin.woff2']) {
    if (document.head.querySelector(`link[rel="preload"][href="${href}"]`)) continue
    const link = document.createElement('link')
    link.rel = 'preload'
    link.as = 'font'
    link.type = 'font/woff2'
    link.crossOrigin = 'anonymous'
    link.href = href
    document.head.appendChild(link)
  }
}

const COAST ='/samples/from-image/coast.webp'
const INTERIOR = '/samples/from-image/interior.webp'

/**
 * @param {object} props
 * @param {object} props.roles from derivePaletteRoles
 * @param {string[]} [props.extras] palette colours beyond the five slots
 * @param {'light'|'dark'} [props.theme]
 * @param {boolean} [props.phone] the 390 px layout
 * @param {boolean} [props.eager] the opening scene: the hero loads eagerly
 */
export default function TidemarkHotel({ roles, extras = [], theme = 'light', phone = false, eager = false }) {
  return (
    <div
      className={`pps tm${phone ? ' tm--phone' : ''}`}
      style={tidemarkVars(roles, extras)}
      role="img"
      aria-label={`Tidemark House website preview using your palette, ${theme} theme`}
    >
      <header className="tm-nav">
        <nav className="tm-links"><span>Rooms</span><span>Slow days</span><span>Eat</span><span>Getting here</span></nav>
        <span className="tm-word">Tidemark <i>House</i></span>
        <div className="tm-right">
          <span className="tm-tel">03 5258 1140</span><span className="tm-book">Book a stay</span>
          <span className="tm-burger"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16" /></svg></span>
        </div>
      </header>

      <section className="tm-hero">
        <div className="tm-copy">
          <p className="tm-where">Point Lonsdale, on the Bellarine</p>
          <h1 className="tm-serif">Stay for<br />the <em>tide.</em></h1>
          <p className="tm-lede">Six rooms in a 1920s guesthouse above the rip, with the bay on one side and Bass Strait on the other. Breakfast runs until eleven.</p>
          <ul className="tm-meta tm-meta--in"><li><b>6</b>rooms</li><li><b>1 hr 30</b>from Melbourne</li><li><b>2 min</b>walk to the beach</li></ul>
        </div>
        <figure className="tm-photo">
          <img src={COAST} alt="" loading={eager ? 'eager' : 'lazy'} fetchPriority={eager ? 'high' : undefined} decoding="async" style={{ objectPosition: '30% 55%' }} />
          <figcaption>The headland, 8.10 pm in January</figcaption>
        </figure>
      </section>

      <div className="tm-booking" data-role="primary">
        <div className="tm-field"><span>Arrive</span><b>Fri 15 Jan</b></div>
        <div className="tm-field"><span>Leave</span><b>Sun 17 Jan</b></div>
        <div className="tm-field"><span>Guests</span><b>2 adults</b></div>
        <span className="tm-go">Check availability</span>
      </div>
      {/* Desktop: the stats sit under the booking bar so the bar clears the first view. The phone keeps them in the copy. */}
      <ul className="tm-meta tm-meta--under" aria-hidden="true"><li><b>6</b>rooms</li><li><b>1 hr 30</b>from Melbourne</li><li><b>2 min</b>walk to the beach</li></ul>

      <section className="tm-rooms">
        <div className="tm-rhead"><h2 className="tm-serif">Two rooms open<br />this summer.</h2><p>The other four are being re-plastered and open in March. Both rooms have wool blankets, linen from Ballarat, and no television.</p></div>
        <div className="tm-rgrid">
          <article className="tm-room">
            <div className="tm-ph"><img src={INTERIOR} alt="" loading="lazy" decoding="async" style={{ objectPosition: '20% 50%' }} /></div>
            <div className="tm-row"><h3 className="tm-serif">The Garden Room</h3><span className="tm-price" data-role="accent">From $340 a night</span></div>
            <p>Ground floor, with its own door to the olive garden. The morning sun reaches the bench by eight.</p>
            <ul><li>Queen bed</li><li>Sleeps 2</li><li>Rain shower</li></ul>
          </article>
          <article className="tm-room tm-r2">
            <div className="tm-ph"><img src={COAST} alt="" loading="lazy" decoding="async" style={{ objectPosition: '88% 20%' }} /></div>
            <div className="tm-row"><h3 className="tm-serif">The Sea Room</h3><span className="tm-price" data-role="accent">From $460 a night</span></div>
            <p>First floor, facing the rip. This is the view from the bed at seven.</p>
            <ul><li>King bed</li><li>Sleeps 2</li><li>Deep bath</li></ul>
          </article>
        </div>
        <p className="tm-note">Booking for four? <u>Ask about both rooms together</u>.</p>
      </section>

      <section className="tm-slow" data-role="secondary">
        <div><h2 className="tm-serif">Slow days.</h2><p className="tm-offer"><b>Three midweek nights for the price of two,</b> May to August. Late checkout is on us.</p></div>
        <ol className="tm-day">
          <li><time>7.10 am</time><span><strong>Low tide</strong>Walk the rock pools out to the lighthouse.</span></li>
          <li><time>11.00 am</time><span><strong>Breakfast ends</strong>The coffee doesn’t. The pot stays on the sideboard.</span></li>
          <li><time>5.40 pm</time><span><strong>The Sorrento ferry</strong>Watch it cross the rip from the front deck.</span></li>
        </ol>
      </section>

      <footer className="tm-close" data-role="deep">
        <div className="tm-big"><h2 className="tm-serif">The kettle is on <em>from two.</em></h2><span className="tm-ghost">Book a stay</span></div>
        <div className="tm-fgrid">
          <div><h4>Tidemark House</h4><address>21 Point Lonsdale Road<br />Point Lonsdale VIC 3225<br />stay@tidemark.example</address></div>
          <div><h4>Stay</h4><ul><li>Rooms</li><li>Slow days</li><li>Gift a night</li></ul></div>
          <div><h4>Visit</h4><ul><li>Getting here</li><li>Eat nearby</li><li>Tide times</li></ul></div>
          <div><h4>Help</h4><ul><li>Contact</li><li>Cancellations</li><li>Accessibility</li></ul></div>
        </div>
        <div className="tm-legal"><span>We acknowledge the Wadawurrung people, Traditional Owners of this coast.</span><span>Privacy · Terms</span></div>
      </footer>
    </div>
  )
}
