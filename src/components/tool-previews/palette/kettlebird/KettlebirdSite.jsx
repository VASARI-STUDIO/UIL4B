// The Kettlebird site: a canned-drinks brand's home page, painted with the user's palette. The default
// preview scene, and a working page: its menu, flavours, cart, subscription, fridge finder and questions all respond.
// Every control does something, nothing is sold, saved or sent. `data-role` marks what each legend colour paints.
//
// Colour comes from `roles` (derivePaletteRoles) through sceneVars(): the three cans are Primary, Accent
// and Secondary (canRoles moves one off a fill that is too close to the can in front), Deep is the ticker
// and footer, Secondary as a tint is the subscribe band, and Primary as text is the "100". The cans are
// photographs repainted live (RealCan). Flavour names never say a colour or a fruit, because the palette
// changes the can.
import { useCallback, useEffect, useRef, useState } from 'react'
import { canRoles } from '../../../../utils/palettePreviewRoles.js'
import { sceneVars } from '../sceneVars.js'
import { contrastRatio } from '../../../../utils/colors.js'
import RealCan from './RealCan.jsx'
import CanPack from './CanPack.jsx'
import PreviewImage from '../../../palette/PreviewImage.jsx'
import { PREVIEW_ASSETS } from '../../../../data/previewAssets.js'
import SunMark from './SunMark.jsx'
import ShopPanel from './ShopPanel.jsx'
import { money, SUB_PACK, useShop } from './useShop.js'
import usePinnedHeader from './usePinnedHeader.js'
import '../../../../styles/scenes/preview-fonts.css'
import './kettlebird.css'

const FLAVOURS = [
  { a: 'Extra', b: 'Time', note: 'Bold and full', cls: 'kb-t1', key: 'can-1', can: 'wing' },
  { a: 'Second', b: 'Wind', note: 'Crisp and light', cls: 'kb-t2', key: 'can-2', can: 'steam' },
  { a: 'Home', b: 'Stretch', note: 'Smooth and dry', cls: 'kb-t3', key: 'can-3', can: 'sunrise' },
]

// Where the three stand on the hero's plate, in scene px. The one in the middle is in front and an eighth taller.
const STAND = {
  wide: { floor: 347, x: [233, 352, 471], height: 321, back: 285 / 321 },
  phone: { floor: 244, x: [107, 195, 283], height: 230, back: 203 / 230 },
}
const LINE_UP = ['can-2', 'can-1', 'can-3']

/** The chosen can takes the middle; the one that was there takes its place. */
function lineUp(front) {
  return LINE_UP.map((key) => (key === 'can-1' ? front : key === front ? 'can-1' : key))
}

// A street and a kind of place, not a shop name: a made-up name could belong to a real shop.
const FRIDGES = {
  Brunswick: [['Sydney Road grocer', 'By the front door', 'Until 9 pm'], ['Lygon Street bike shop', 'Beside the counter', 'Until 5 pm'], ['Albert Street cafe', 'Under the window', 'Until 4 pm']],
  Fitzroy: [['Smith Street records', 'At the back', 'Until 6 pm'], ['Gertrude Street deli', 'Next to the till', 'Until 3 pm'], ['Brunswick Street milk bar', 'Inside the door', 'Until 8 pm']],
  Footscray: [['Barkly Street gym', 'At the front desk', 'Until 10 pm'], ['Nicholson Street diner', 'Behind the counter', 'Until 4 pm'], ['Hopkins Street laundromat', 'Beside the dryers', 'Until 9 pm']],
}

/** Typical caffeine in a serve, in mg: instant coffee from Food Standards Australia New Zealand, the others from the
 *  Australian Institute of Sport. */
const CAFFEINE = [['This can, 355 mL', 100], ['Instant coffee, a cup', 80], ['Energy drink, 250 mL', 80], ['Cola, 375 mL', 36]]

const QUESTIONS = [
  ['How much caffeine is in a can?', '100 mg, from yerba maté and green tea. That is a little more than a cup of instant coffee, so one can is plenty for most afternoons.'],
  ['What does shipping cost?', '$9 for one 12-pack. Two or more ship free, in any mix of flavours.'],
  ['Can I mix flavours?', 'Yes. The subscription box is a mixed 12, with four of each. In the shop, each 12-pack is one flavour.'],
]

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
function Stand({ fills, phone, theme, front, onFront, cans: { reports, can } }) {
  const { floor, x, height, back } = STAND[phone ? 'phone' : 'wide']
  const ready = FLAVOURS.every(({ key }) => ['ready', 'failed'].includes(reports[`${key}-${phone ? 'phone' : 'wide'}`]))
  const [late, setLate] = useState(false)
  useEffect(() => {
    if (ready) return undefined
    const wait = setTimeout(() => setLate(true), SHAPES_AFTER)
    return () => clearTimeout(wait)
  }, [ready])
  const order = lineUp(front)
  // The names under the plate are the real buttons; pressing a can is the same thing for a pointer.
  return (
    <figure className="kb-plate" data-theme={theme} data-ready={ready} data-late={late || undefined} aria-hidden="true">
      {FLAVOURS.map(({ key, can: kind }) => {
        const slot = order.indexOf(key)
        return (
          <div key={key} className={`kb-stand kb-${key}`} data-front={key === front || undefined} onClick={() => onFront(key)}
            style={{ left: 0, top: floor, '--kb-fill': fills[key], transform: `translateX(${x[slot]}px) scale(${slot === 1 ? 1 : back})` }}>
            <i style={{ width: height * (theme === 'dark' ? 0.44 : 0.34) }} />
            <RealCan id={`${key}-${phone ? 'phone' : 'wide'}`} can={kind} fill={fills[key]} height={height} reflect {...can} />
          </div>
        )
      })}
    </figure>
  )
}

/** The one photograph of a place. Its floodlight comes on once, as the band scrolls into sight. */
function Night({ phone }) {
  const band = useRef(null)
  const [lit, setLit] = useState(typeof IntersectionObserver === 'undefined')
  useEffect(() => {
    if (lit) return undefined
    const watch = new IntersectionObserver(([e]) => { if (e.isIntersecting) setLit(true) }, { threshold: 0.35 })
    watch.observe(band.current)
    return () => watch.disconnect()
  }, [lit])
  return (
    <section ref={band} className="kb-night" data-lit={lit || undefined}>
      <PreviewImage asset={PREVIEW_ASSETS['night-pitch']} sizes={phone ? '1000px' : '1440px'} />
      <h2 className="kb-h">Eight o’clock.<br />{' '}Still going.</h2>
    </section>
  )
}

/** Moves the preview's own scroll box, never the window. */
function useGoTo(root) {
  return (name) => {
    const target = root.current?.querySelector(`[data-part="${name}"]`)
    const box = root.current?.closest('.tp-stage')
    const phone = root.current?.classList.contains('kb--phone')
    if (!target || !box) return
    const scale = root.current.getBoundingClientRect().width / root.current.offsetWidth
    const nav = root.current.querySelector('.kb-nav').offsetHeight * scale
    // Every section lands the same way below the header, from its big figure where it opens with one; a flavour's tile
    // fills the space under it.
    const heading = target.querySelector('h2, h3')
    const at = target.matches('.kb-tile') ? target : target.querySelector('.kb-big') || heading || target
    const gap = at !== target ? (phone ? 40 : 72) * scale : 0
    const set = document.documentElement.dataset.reducedMotion
    const still = set === 'true' || (set !== 'false' && window.matchMedia('(prefers-reduced-motion: reduce)').matches)
    box.scrollTo({ top: name === 'top' ? 0 : box.scrollTop + at.getBoundingClientRect().top - box.getBoundingClientRect().top - nav - gap, behavior: still ? 'auto' : 'smooth' })
    heading?.focus({ preventScroll: true })
  }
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
  const shop = useShop()
  const root = useRef(null)
  const goTo = useGoTo(root)
  usePinnedHeader(root)
  const opener = useRef(null)
  const openPanel = (kind) => { opener.current = document.activeElement; shop.setOpen(kind) }
  const [front, setFront] = useState('can-1')
  const [added, setAdded] = useState(null)
  const [weeks, setWeeks] = useState(2)
  const [area, setArea] = useState('Brunswick')
  const fills = Object.fromEntries(cans.map((c) => [c.key, c.fill]))
  // A main button nearly the colour of the page, or of the subscribe band, gets an outline.
  const vars = sceneVars(roles, extras)
  const faint = [vars['--pv-ground'], roles.secondary].some((on) => contrastRatio(roles.primary, on) < 1.25)
  const role = (key) => { const c = cans.find((x) => x.key === key); return c && !c.swapped ? c.role : undefined }
  // From the menu, the page is live again a frame later, so its heading can take the focus.
  const go = (part) => () => { if (!shop.open) return goTo(part); shop.setOpen(null); requestAnimationFrame(() => goTo(part)) }
  useEffect(() => {
    if (!added) return undefined
    const wait = setTimeout(() => setAdded(null), 1600)
    return () => clearTimeout(wait)
  }, [added])
  const add = (id) => { shop.change(id, 1); setAdded(id) }
  const links = [['Flavours', 'flavours'], ['Why yerba', 'why'], ['Find a fridge', 'fridges'], ['Subscribe and save', 'subscribe'], ['Questions', 'questions']]
  // The hero's pieces. Wide sets words beside the cans; a phone stacks them so the headline, the cans and the main button
  // share the first screen, and Tab follows the same order.
  const headline = <h1 className="kb-h">Own the<br />{' '}second half.</h1>
  const lede = <p className="kb-lede">100 mg of caffeine from yerba maté and green tea. Ten calories, no sugar, and three flavours that taste like a drink, not a dare.</p>
  const buy = <button type="button" className="kb-btn" data-role="primary" onClick={go('flavours')}>Shop the 12-pack, $54</button>
  const fridge = <button type="button" className="kb-tl" onClick={go('fridges')}>Find a Melbourne fridge</button>
  const facts = <ul className="kb-facts"><li><b>100 mg</b><span>caffeine</span></li><li><b>0 g</b><span>sugar</span></li><li><b>10</b><span>calories</span></li><li><b>355 mL</b><span>can</span></li></ul>
  const stand = <Stand key={phone ? 'phone' : 'wide'} fills={fills} phone={phone} theme={theme} front={front} onFront={setFront} cans={state} />
  const picks = (
    <div className="kb-picks" role="group" aria-label="Flavours">
      {LINE_UP.map((key) => { const f = FLAVOURS.find((x) => x.key === key); return (
        <button type="button" key={key} aria-pressed={front === key} onClick={() => setFront(key)}><b><i style={{ background: `var(--pv-${key})` }} />{f.a} {f.b}</b><span>{f.note}</span></button>
      ) })}
    </div>
  )
  return (
    <div
      ref={root}
      className={`pps kb${phone ? ' kb--phone' : ''}`}
      style={vars}
      data-faint={faint || undefined}
      role="group"
      aria-label={`Kettlebird website preview using your palette, ${theme} theme`}
    >
      {shop.shown.kind && <ShopPanel key={shop.shown.turn} shop={shop} phone={phone} fills={fills} flavours={FLAVOURS} links={links} go={go} weeks={weeks} root={root} opener={opener} />}
      <div className="kb-page" inert={shop.open ? true : undefined}>
      <div className="kb-bar" data-role="deep">
        <span>Second Wind is out now.<span className="kb-x"> Free shipping on two 12-packs.</span></span>
        <button type="button" onClick={() => { setFront('can-2'); goTo('can-2') }}>Shop it</button>
      </div>
      <header className="kb-nav">
        <button type="button" className="kb-logo" onClick={go('top')} aria-label="Kettlebird, back to the top"><SunMark />KETTLEBIRD</button>
        <nav className="kb-links" aria-label="Kettlebird">{links.map(([label, part]) => <button type="button" key={part} onClick={go(part)}>{label}</button>)}</nav>
        <div className="kb-right">
          <button type="button" className="kb-cart" onClick={() => openPanel('cart')} aria-label={`Cart, ${shop.packs} ${shop.packs === 1 ? 'pack' : 'packs'}`}>Cart <b key={shop.packs} data-changed={shop.changed || undefined}>{shop.packs}</b></button>
          <button type="button" className="kb-burger" onClick={() => openPanel('menu')} aria-label="Menu"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16" /></svg></button>
        </div>
      </header>

      <section className="kb-hero" data-role="subtle" data-part="top">
        {phone ? <>{headline}{stand}{buy}{picks}{lede}{fridge}{facts}</> : <><div className="kb-copy">{headline}{lede}<div className="kb-ctas">{buy}{fridge}</div>{facts}</div><div>{stand}{picks}</div></>}
      </section>
      <div className="kb-ticker" data-role="deep" aria-hidden="true"><div><span>Extra Time, bold and full</span><s>●</s><span>Home Stretch, smooth and dry</span><s>●</s><span>Second Wind, crisp and light</span><s>●</s><span>Cold-brewed in Brunswick</span><s>●</s><span>Extra Time, bold and full</span><s>●</s><span>Home Stretch, smooth and dry</span></div></div>

      <section data-part="flavours">
        <div className="kb-lead"><h2 className="kb-h" tabIndex={-1}>Three<br />{' '}flavours.</h2><p>Same 100 mg in every can. Pick by taste: Second Wind is crisp, Extra Time is bold, Home Stretch is smooth.</p></div>
        <div className="kb-tiles">
          {FLAVOURS.map((f) => (
            <article key={f.key} className={`kb-tile ${f.cls}`} data-part={f.key} data-role={role(f.key)} data-night={contrastRatio(fills[f.key], '#000000') < 1.6 || undefined}>
              <h3 className="kb-h" tabIndex={-1}>{f.a}<br />{' '}{f.b}</h3>
              <p>{f.note}</p>
              <RealCan id={`${f.key}-tile`} {...state.can} can={f.can} fill={fills[f.key]} height={phone ? 330 : f.cls === 'kb-t1' ? 470 : 416} />
              <div className="kb-buy"><b>$54 / 12</b><button type="button" data-added={added === f.key || undefined} onClick={() => add(f.key)} aria-label={`Add 12 ${f.a} ${f.b} to cart`}><span>Add to cart</span><span aria-hidden="true">Added</span></button></div>
            </article>
          ))}
        </div>
        <p className="kb-say" role="status">{added ? `Added. ${shop.packs} ${shop.packs === 1 ? 'pack' : 'packs'} in your cart.` : ''}</p>
      </section>

      <section className="kb-why" data-part="why">
        <div>
          <div className="kb-big" data-role="primary">100<small>mg</small></div>
          <h2 className="kb-h" tabIndex={-1}>A cup of coffee, near enough, from a leaf.</h2>
          <p>Yerba maté and green tea, cold-brewed overnight in Brunswick and canned the same week. No sugar, 42 kJ a can.</p>
        </div>
        <div className="kb-beside">
          <h3 className="kb-h">Next to the usual</h3>
          <ul className="kb-mg" aria-label="Typical caffeine in each drink">{CAFFEINE.map(([name, mg], n) => <li key={name} data-ours={n === 0 || undefined}><span>{name}</span><b>{mg} mg</b><i aria-hidden="true"><u style={{ width: `${mg}%` }} /></i></li>)}</ul>
          <p className="kb-src">Typical serves. Sources: Food Standards Australia New Zealand, Australian Institute of Sport.</p>
        </div>
      </section>

      <Night phone={phone} />

      <section className="kb-fridges" data-part="fridges">
        <div><h2 className="kb-h" tabIndex={-1}>Cold ones,<br />{' '}close by.</h2>
          <p>Three Melbourne suburbs so far. Anywhere else in Australia, we ship to your door.</p>
          <div className="kb-areas" role="group" aria-label="Suburb">{Object.keys(FRIDGES).map((name) => <button type="button" key={name} aria-pressed={area === name} onClick={() => setArea(name)}>{name}</button>)}</div></div>
        <ul key={area}>{FRIDGES[area].map(([name, where, hours]) => <li key={name}><b>{name}</b><span>{where}</span><span>{hours}</span></li>)}</ul>
      </section>

      <section className="kb-sub" data-role="secondary" data-part="subscribe">
        <div><h2 className="kb-h" tabIndex={-1}>A mixed 12,<br />{' '}10% off.</h2><p>Four of each flavour at your door, {money(SUB_PACK)} a box. Shipping is $9, or free with a second box or <span className="kb-whole">12-pack</span>. Skip or pause any time.</p></div>
        <CanPack width={phone ? 390 : 660} label="Twelve cans in an open cardboard tray, four of each flavour" cans={LINE_UP.map((key) => ({ can: FLAVOURS.find((f) => f.key === key).can, fill: fills[key] }))} />
        <div className="kb-plan">
          <div className="kb-areas" role="group" aria-label="How often">{[2, 4].map((n) => <button type="button" key={n} aria-pressed={weeks === n} onClick={() => setWeeks(n)}>Every {n} weeks</button>)}</div>
          <button type="button" className="kb-btn" onClick={() => { if (!shop.lines.sub) shop.change('sub', 1); openPanel('cart') }}>{shop.lines.sub ? 'In your cart' : 'Start a subscription'}</button>
        </div>
      </section>

      <section className="kb-faq" data-part="questions">
        <h2 className="kb-h" tabIndex={-1}>Questions.</h2>
        <div>{QUESTIONS.map(([q, a]) => <details key={q}><summary>{q}<i aria-hidden="true" /></summary><p>{a}</p></details>)}</div>
      </section>

      <footer className="kb-foot" data-role="deep">
        <div className="kb-fgrid">
          <div><span className="kb-logo"><SunMark onDeep />KETTLEBIRD</span><address>Kettlebird Drinks Co.<br />Brunswick, Melbourne</address></div>
          <div><h3>Shop</h3><ul><li><button type="button" onClick={go('flavours')}>All flavours</button></li><li><button type="button" onClick={go('subscribe')}>Subscribe and save</button></li><li><button type="button" onClick={() => openPanel('cart')}>Your cart</button></li></ul></div>
          <div><h3>Help</h3><ul><li><button type="button" onClick={go('why')}>Caffeine, explained</button></li><li><button type="button" onClick={go('fridges')}>Find a fridge</button></li><li><button type="button" onClick={go('questions')}>Questions</button></li></ul></div>
        </div>
        <div className="kb-legal"><span>Contains caffeine. Not recommended for children, people who are pregnant or breastfeeding, or people sensitive to caffeine.</span></div>
      </footer>
      </div>
    </div>
  )
}
