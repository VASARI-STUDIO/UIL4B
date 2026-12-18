// The Kettlebird site: a canned-drinks brand's home page, painted with the user's palette. The default
// preview scene. It is a picture (nothing focusable); `data-role` marks what each legend colour paints.
//
// Colour comes from `roles` (derivePaletteRoles) through sceneVars(): the three cans are Primary, Accent
// and Secondary (canRoles moves one off a fill that is too close to the can in front), Deep is the ticker
// and footer, Secondary as a tint is the subscribe band, and Primary as text is the "160". The hero plate is
// the can 09 photo (CanPlate); until that image set exists a drawn stand-in holds the same slot.
import CanPlate from '../../../palette/scenes/CanPlate.jsx'
import { canRoles } from '../../../../utils/palettePreviewRoles.js'
import { sceneVars } from '../sceneVars.js'
import '../../../../styles/scenes/preview-fonts.css'
import './kettlebird.css'

// True once scripts/previews/build-can-09.mjs has written the map beside CanPlate.
const PHOTO = Object.keys(import.meta.glob('../../../palette/scenes/can09-map.json')).length > 0

const Mark = () => (
  <svg viewBox="0 0 30 16" aria-hidden="true" focusable="false"><path d="M1 15a14 14 0 0 1 28 0Z" style={{ fill: 'var(--pv-primary)' }} /></svg>
)

const FLAVOURS = [
  { n: 'Nº 01, the original', a: 'Red', b: 'Shift', note: 'Blood orange and pink grapefruit, with the maté’s dry finish left in.', cls: 'kb-t1', can: 'can-1' },
  { n: 'Nº 03, new this summer', a: 'Second', b: 'Wind', note: 'Lime, spearmint and a pinch of sea salt.', cls: 'kb-t2', can: 'can-2' },
  { n: 'Nº 02', a: 'Gold', b: 'Hour', note: 'Yuzu and ripe mango. The softest of the three.', cls: 'kb-t3', can: 'can-3' },
]

/**
 * @param {object} props
 * @param {object} props.roles from derivePaletteRoles
 * @param {string[]} [props.extras] palette colours beyond the five slots
 * @param {'light'|'dark'} [props.theme]
 * @param {boolean} [props.phone] the 390 px layout
 * @param {boolean} [props.eager] the opening scene: the plate loads eagerly at high priority
 */
export default function KettlebirdSite({ roles, extras = [], theme = 'light', phone = false, eager = false }) {
  const { cans } = canRoles(roles, extras)
  const role = (key) => { const c = cans.find((x) => x.key === key); return c && !c.swapped ? c.role : undefined }
  return (
    <div
      className={`pps kb${phone ? ' kb--phone' : ''}`}
      style={sceneVars(roles, extras)}
      role="img"
      aria-label={`Kettlebird website preview using your palette, ${theme} theme`}
    >
      <div className="kb-bar" data-role="deep">
        <span>Second Wind, lime and mint, is out now.<span className="kb-x"> Free shipping on two 12-packs.</span></span>
        <u>Shop it</u>
      </div>
      <header className="kb-nav">
        <span className="kb-logo"><Mark />KETTLEBIRD</span>
        <nav className="kb-links"><span className="is-on">Shop</span><span>Flavours</span><span>Subscribe and save</span><span>Why yerba</span></nav>
        <div className="kb-right">
          <span>Find a fridge</span><span>Account</span>
          <span className="kb-cart">Cart <b>2</b></span>
          <span className="kb-burger"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16" /></svg></span>
        </div>
      </header>

      <section className="kb-hero" data-role="subtle">
        <div className="kb-copy">
          <h1 className="kb-h">Own the<br />second half.</h1>
          <p className="kb-lede">160 mg of caffeine from yerba maté and green tea. Ten calories, no sugar, and nothing waiting for you at 4 pm.</p>
          <div className="kb-ctas"><span className="kb-btn" data-role="primary">Shop the 12-pack, $54</span><span className="kb-tl">Find a fridge near you</span></div>
          <ul className="kb-facts"><li><b>160 mg</b><span>caffeine</span></li><li><b>0 g</b><span>sugar</span></li><li><b>10</b><span>calories</span></li><li><b>355 mL</b><span>can</span></li></ul>
        </div>
        <div>
          {PHOTO ? (
            <CanPlate crop={phone ? 'phone' : 'wide'} roles={{ cans }} theme={theme} eager={eager} />
          ) : (
            <figure className="kb-plate" aria-hidden="true">
              <div className="kb-cans"><div className="kb-can c2"><span>KETTLEBIRD</span></div><div className="kb-can c1"><span>KETTLEBIRD</span></div><div className="kb-can c3"><span>KETTLEBIRD</span></div></div>
            </figure>
          )}
          <div className="kb-picks">
            <div><b><i style={{ background: 'var(--pv-can-2)' }} />Second Wind</b>Lime and mint</div>
            <div><b><i style={{ background: 'var(--pv-can-1)' }} />Red Shift</b>Blood orange</div>
            <div><b><i style={{ background: 'var(--pv-can-3)' }} />Gold Hour</b>Yuzu and mango</div>
          </div>
        </div>
      </section>
      <div className="kb-ticker" data-role="deep"><span>Red Shift, blood orange</span><s>●</s><span>Gold Hour, yuzu and mango</span><s>●</s><span>Second Wind, lime and mint</span><s>●</s><span>Cold-brewed in Brunswick</span><s>●</s><span>Red Shift</span></div>

      <section>
        <div className="kb-lead"><h2 className="kb-h">Three<br />shifts.</h2><p>Same 160 mg in every can. Pick by the hour: Red Shift for the 3 pm wall, Gold Hour for the drive home, Second Wind for the last set.</p></div>
        <div className="kb-tiles">
          {FLAVOURS.map((f) => (
            <article key={f.can} className={`kb-tile ${f.cls}`} data-role={role(f.can)}>
              <span className="kb-no">{f.n}</span>
              <h3 className="kb-h">{f.a}<br />{f.b}</h3>
              <p>{f.note}</p>
              <div className="kb-buy"><b>$54 / 12</b><span>Add to cart</span></div>
            </article>
          ))}
        </div>
      </section>

      <section className="kb-why">
        <div className="kb-big" data-role="primary">160<small>mg</small><em>In every 355 mL can. A long black is about 110 mg.</em></div>
        <div>
          <h2 className="kb-h">About a long black and a half, from a leaf.</h2>
          <p>Yerba maté and green tea, cold-brewed overnight in Brunswick and canned the same week. It comes on slower than coffee and leaves slower too.</p>
          <ul><li><span>Caffeine from</span><span>Yerba maté, green tea</span></li><li><span>Sugar</span><span>0 g</span></li><li><span>Energy</span><span>42 kJ</span></li><li><span>Brewed to canned</span><span>5 days</span></li></ul>
        </div>
      </section>

      <section className="kb-sub" data-role="secondary"><div><h2 className="kb-h">Every fortnight, 10% off.</h2><p>A mixed 12 at your door. Skip or pause from your account, any time.</p></div><span className="kb-btn">Start a subscription</span></section>

      <footer className="kb-foot" data-role="deep">
        <div className="kb-fgrid">
          <div><span className="kb-logo"><Mark />KETTLEBIRD</span><address>Kettlebird Drinks Co.<br />14 Ballarat Lane, Brunswick VIC 3056<br />hello@kettlebird.example</address></div>
          <div><h4>Shop</h4><ul><li>All flavours</li><li>Mixed 12</li><li>Subscribe</li></ul></div>
          <div><h4>Find us</h4><ul><li>Stockists</li><li>Wholesale</li><li>Find a fridge</li></ul></div>
          <div><h4>Help</h4><ul><li>Caffeine, explained</li><li>Shipping</li><li>Contact</li></ul></div>
        </div>
        <div className="kb-legal"><span>Not suitable for children, pregnant women or people sensitive to caffeine.</span><span>Privacy · Terms</span></div>
      </footer>
    </div>
  )
}
