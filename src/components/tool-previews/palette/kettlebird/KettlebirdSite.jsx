// The Kettlebird site: a canned-drinks brand's home page, painted with the user's palette. The default
// preview scene. It is a picture (nothing focusable); `data-role` marks what each legend colour paints.
//
// Colour comes from `roles` (derivePaletteRoles) through sceneVars(): the three cans are Primary, Accent
// and Secondary (canRoles moves one off a fill that is too close to the can in front), Deep is the ticker
// and footer, Secondary as a tint is the subscribe band, and Primary as text is the "100". The cans are
// photographs repainted live (RealCan). Flavour names never say a colour or a fruit, because the palette
// changes the can.
import { useCallback, useEffect, useState } from 'react'
import { canRoles } from '../../../../utils/palettePreviewRoles.js'
import { sceneVars } from '../sceneVars.js'
import { contrastRatio } from '../../../../utils/colors.js'
import RealCan from './RealCan.jsx'
import SunMark from './SunMark.jsx'
import '../../../../styles/scenes/preview-fonts.css'
import './kettlebird.css'

const FLAVOURS = [
  { a: 'Extra', b: 'Time', note: 'Bold and full', cls: 'kb-t1', key: 'can-1', can: 'wing' },
  { a: 'Second', b: 'Wind', note: 'Crisp and light', cls: 'kb-t2', key: 'can-2', can: 'steam' },
  { a: 'Home', b: 'Stretch', note: 'Smooth and dry', cls: 'kb-t3', key: 'can-3', can: 'steam', flip: true },
]

// Where the three stand on the hero's plate, in scene px: the middle one in front and an eighth taller.
const STAND = {
  wide: { floor: 347, cans: [['can-2', 'steam', 233, 285], ['can-3', 'steam', 471, 285, true], ['can-1', 'wing', 352, 321]] },
  phone: { floor: 306, cans: [['can-2', 'steam', 107, 203], ['can-3', 'steam', 283, 203, true], ['can-1', 'wing', 195, 230]] },
}

/** What the cans have reported. One without its photograph turns the whole set to drawn cans, so they always match;
 *  a returning connection tries again. */
function useCans() {
  const [reports, setReports] = useState({})
  const [attempt, setAttempt] = useState(0)
  const onReport = useCallback((id, result) => setReports((was) => (was[id] === result ? was : { ...was, [id]: result })), [])
  useEffect(() => {
    const again = () => setAttempt((n) => n + 1)
    window.addEventListener('online', again)
    return () => window.removeEventListener('online', again)
  }, [])
  return { reports, can: { attempt, onReport, drawn: Object.values(reports).includes('failed') } }
}

/** After this long without the pictures, plain can shapes stand in the palette's colours, so the plate is never bare. */
const SHAPES_AFTER = 250

/** The three cans on their plate. They drop in together, once all three have something to show. If their shapes were
 *  already standing there, they fade in where they stand instead. */
function Stand({ fills, phone, theme, cans: { reports, can } }) {
  const { floor, cans } = STAND[phone ? 'phone' : 'wide']
  const ready = cans.every(([key]) => ['ready', 'failed'].includes(reports[`${key}-${phone ? 'phone' : 'wide'}`]))
  const [late, setLate] = useState(false)
  useEffect(() => {
    if (ready) return undefined
    const wait = setTimeout(() => setLate(true), SHAPES_AFTER)
    return () => clearTimeout(wait)
  }, [ready])
  return (
    <figure className="kb-plate" data-theme={theme} data-ready={ready} data-late={late || undefined} aria-hidden="true">
      {cans.map(([key, kind, x, height, flip]) => (
        <div key={key} className={`kb-stand kb-${key}`} style={{ left: x, top: floor, '--kb-fill': fills[key] }}>
          <i style={{ width: height * (theme === 'dark' ? 0.44 : 0.34) }} />
          <RealCan id={`${key}-${phone ? 'phone' : 'wide'}`} can={kind} fill={fills[key]} height={height} flip={flip} reflect {...can} />
        </div>
      ))}
    </figure>
  )
}

/**
 * @param {object} props
 * @param {object} props.roles from derivePaletteRoles
 * @param {string[]} [props.extras] palette colours beyond the five slots
 * @param {'light'|'dark'} [props.theme]
 * @param {boolean} [props.phone] the 390 px layout
 */
export default function KettlebirdSite({ roles, extras = [], theme = 'light', phone = false }) {
  const { cans } = canRoles(roles, extras)
  const state = useCans()
  const fills = Object.fromEntries(cans.map((c) => [c.key, c.fill]))
  const role = (key) => { const c = cans.find((x) => x.key === key); return c && !c.swapped ? c.role : undefined }
  return (
    <div
      className={`pps kb${phone ? ' kb--phone' : ''}`}
      style={sceneVars(roles, extras)}
      role="img"
      aria-label={`Kettlebird website preview using your palette, ${theme} theme`}
    >
      <div className="kb-bar" data-role="deep">
        <span>Second Wind is out now.<span className="kb-x"> Free shipping on two 12-packs.</span></span>
        <u>Shop it</u>
      </div>
      <header className="kb-nav">
        <span className="kb-logo"><SunMark />KETTLEBIRD</span>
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
          <p className="kb-lede">100 mg of caffeine from yerba maté and green tea. Ten calories, no sugar, and nothing waiting for you at 4 pm.</p>
          <div className="kb-ctas"><span className="kb-btn" data-role="primary">Shop the 12-pack, $54</span><span className="kb-tl">Find a fridge near you</span></div>
          <ul className="kb-facts"><li><b>100 mg</b><span>caffeine</span></li><li><b>0 g</b><span>sugar</span></li><li><b>10</b><span>calories</span></li><li><b>355 mL</b><span>can</span></li></ul>
        </div>
        <div>
          <Stand key={phone ? 'phone' : 'wide'} fills={fills} phone={phone} theme={theme} cans={state} />
          <div className="kb-picks">
            <div><b><i style={{ background: 'var(--pv-can-2)' }} />Second Wind</b>Crisp and light</div>
            <div><b><i style={{ background: 'var(--pv-can-1)' }} />Extra Time</b>Bold and full</div>
            <div><b><i style={{ background: 'var(--pv-can-3)' }} />Home Stretch</b>Smooth and dry</div>
          </div>
        </div>
      </section>
      <div className="kb-ticker" data-role="deep"><span>Extra Time, bold and full</span><s>●</s><span>Home Stretch, smooth and dry</span><s>●</s><span>Second Wind, crisp and light</span><s>●</s><span>Cold-brewed in Brunswick</span><s>●</s><span>Extra Time</span></div>

      <section>
        <div className="kb-lead"><h2 className="kb-h">Three<br />flavours.</h2><p>Same 100 mg in every can. Pick by taste: Second Wind is crisp, Extra Time is bold, Home Stretch is smooth.</p></div>
        <div className="kb-tiles">
          {FLAVOURS.map((f) => (
            <article key={f.key} className={`kb-tile ${f.cls}`} data-role={role(f.key)} data-night={contrastRatio(fills[f.key], '#000000') < 1.6 || undefined}>
              <h3 className="kb-h">{f.a}<br />{f.b}</h3>
              <p>{f.note}</p>
              <RealCan id={`${f.key}-tile`} {...state.can} can={f.can} flip={f.flip} fill={fills[f.key]} height={phone ? 330 : f.cls === 'kb-t1' ? 470 : 416} />
              <div className="kb-buy"><b>$54 / 12</b><span>Add to cart</span></div>
            </article>
          ))}
        </div>
      </section>

      <section className="kb-why">
        <div className="kb-big" data-role="primary">100<small>mg</small><em>In every 355 mL can. A cup of instant coffee is about 80 mg.</em></div>
        <div>
          <h2 className="kb-h">A cup of coffee, near enough, from a leaf.</h2>
          <p>Yerba maté and green tea, cold-brewed overnight in Brunswick and canned the same week. It comes on slower than coffee and leaves slower too.</p>
          <ul><li><span>Caffeine from</span><span>Yerba maté, green tea</span></li><li><span>Sugar</span><span>0 g</span></li><li><span>Energy</span><span>42 kJ</span></li><li><span>Brewed to canned</span><span>5 days</span></li></ul>
        </div>
      </section>

      <section className="kb-sub" data-role="secondary"><div><h2 className="kb-h">Every fortnight, 10% off.</h2><p>A mixed 12 at your door. Skip or pause from your account, any time.</p></div><span className="kb-btn">Start a subscription</span></section>

      <footer className="kb-foot" data-role="deep">
        <div className="kb-fgrid">
          <div><span className="kb-logo"><SunMark onDeep />KETTLEBIRD</span><address>Kettlebird Drinks Co.<br />14 Ballarat Lane, Brunswick VIC 3056<br />hello@kettlebird.example</address></div>
          <div><h4>Shop</h4><ul><li>All flavours</li><li>Mixed 12</li><li>Subscribe</li></ul></div>
          <div><h4>Find us</h4><ul><li>Stockists</li><li>Wholesale</li><li>Find a fridge</li></ul></div>
          <div><h4>Help</h4><ul><li>Caffeine, explained</li><li>Shipping</li><li>Contact</li></ul></div>
        </div>
        <div className="kb-legal"><span>Not suitable for children, pregnant women or people sensitive to caffeine.</span><span>Privacy · Terms</span></div>
      </footer>
    </div>
  )
}
