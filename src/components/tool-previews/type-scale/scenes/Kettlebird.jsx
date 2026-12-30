// Kettlebird: a canned-drinks brand's home page, every line set on the user's scale and in the user's fonts.
// The scene the preview opens on. The cans are the Palette preview's own photographs, repainted live in the
// roles handed in (RealCan). On a phone the headline comes first and the cans stand under it, so both show
// before anyone scrolls.
import { useCallback, useEffect, useState } from 'react'
import { canRoles } from '../../../../utils/palettePreviewRoles.js'
import { sceneVars } from '../../palette/sceneVars.js'
import RealCan from '../../palette/kettlebird/RealCan.jsx'
import SunMark from '../../palette/kettlebird/SunMark.jsx'
import '../../palette/kettlebird/kettlebird.css'
import { T, Root, resolveJobs } from './common.jsx'

export const JOBS = {
  headline: ['Headline', (t) => t],
  figure: ['Figure', (t) => t],
  section: ['Section', (t) => Math.min(3, t)],
  flavour: ['Flavour, subhead', (t) => Math.min(2, t)],
  price: ['Name, price', (t) => Math.min(1, t)],
  lede: ['Intro', (t) => Math.min(1, t)],
  ui: ['Text, buttons', () => 0],
  small: ['Notes, facts', () => -1],
}

const FLAVOURS = [
  { key: 'can-1', name: 'Extra Time', note: 'Bold and full', can: 'wing' },
  { key: 'can-2', name: 'Second Wind', note: 'Crisp and light', can: 'steam' },
  { key: 'can-3', name: 'Home Stretch', note: 'Smooth and dry', can: 'steam', flip: true },
]

// Where the three stand: [can, picture, left in %, height in scene px, mirrored]. The front one is drawn last.
const STAND = {
  wide: [['can-2', 'steam', 25, 404], ['can-3', 'steam', 75, 404, true], ['can-1', 'wing', 50, 456]],
  mid: [['can-2', 'steam', 21, 262], ['can-3', 'steam', 79, 262, true], ['can-1', 'wing', 50, 298]],
  narrow: [['can-2', 'steam', 25, 214], ['can-3', 'steam', 75, 214, true], ['can-1', 'wing', 50, 242]],
}
const TILE_CAN = { wide: 360, mid: 250, narrow: 300 }
// Plain can shapes stand in the scene's colours if the photographs take longer than this.
const SHAPES_AFTER = 250

/** What each can has reported. One without its photograph turns the set to drawn cans, so they always match. */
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

function Plate({ fills, theme, layout, cans: { reports, can } }) {
  const stand = STAND[layout]
  const ready = stand.every(([key]) => ['ready', 'failed'].includes(reports[`${key}-${layout}`]))
  const [late, setLate] = useState(false)
  useEffect(() => {
    if (ready) return undefined
    const wait = setTimeout(() => setLate(true), SHAPES_AFTER)
    return () => clearTimeout(wait)
  }, [ready])
  return (
    <div className="kb-plate" data-theme={theme} data-ready={ready} data-late={late || undefined} aria-hidden="true">
      {stand.map(([key, kind, left, height, flip]) => (
        <div key={key} className={`kb-stand kb-${key}`} style={{ left: `${left}%`, '--kb-fill': fills[key] }}>
          <i style={{ width: height * (theme === 'dark' ? 0.44 : 0.34) }} />
          <RealCan id={`${key}-${layout}`} can={kind} fill={fills[key]} height={height} flip={flip} reflect {...can} />
        </div>
      ))}
    </div>
  )
}

export default function Kettlebird({ steps, vars, theme, marks, layout, roles, extras = [] }) {
  const { by: j } = resolveJobs(steps, JOBS)
  const state = useCans()
  const fills = Object.fromEntries(canRoles(roles, extras).cans.map((c) => [c.key, c.fill]))
  return (
    <Root vars={{ ...sceneVars(roles, extras), ...vars }} theme={theme} marks={marks} layout={layout}
      label="A canned-drinks brand's home page, sample content set on your type scale: navigation, headline, three cans, an introduction, a button, three flavours with prices, the caffeine figure and a footer.">
      <div className="tsd-kb">
        <div className="tsd-kb-bar">
          <T s={j.small}>Second Wind is out now.<span className="tsd-kb-x"> Free shipping on two 12-packs.</span></T>
        </div>
        <div className="tsd-wrap tsd-kb-nav">
          <T s={j.price} as="span" className="tsd-kb-logo"><SunMark />Kettlebird</T>
          <div className="tsd-kb-links">
            <T s={j.ui} as="span">Shop</T><T s={j.ui} as="span">Flavours</T><T s={j.ui} as="span">Why yerba</T>
          </div>
          <T s={j.ui} as="span" className="tsd-kb-out">Cart, 2</T>
        </div>

        <div className="tsd-kb-hero">
          <div className="tsd-wrap tsd-kb-hgrid">
            <T s={j.headline} as="h1" mark="l" className="tsd-kb-h1" data-headline="">Own the second half</T>
            <Plate key={layout} fills={fills} theme={theme} layout={layout} cans={state} />
            <div className="tsd-kb-copy">
              <T s={j.lede} mark="l">100 mg of caffeine from yerba maté and green tea. Ten calories, no sugar, and no crash at 4 pm.</T>
              <div className="tsd-kb-cta">
                <T s={j.ui} as="span" mark="l" className="tsd-kb-btn">Shop the 12-pack, $54</T>
                <T s={j.ui} as="span" className="tsd-kb-link">Find a fridge near you</T>
              </div>
              <T s={j.small} mark="l" className="tsd-muted tsd-kb-fact">355 mL cans, cold-brewed in Brunswick</T>
            </div>
          </div>
        </div>

        <div className="tsd-wrap tsd-kb-lead">
          <T s={j.section} as="h2" mark="l">Three flavours, one lift</T>
          <T s={j.ui} className="tsd-muted">Same 100 mg in every can, so pick by taste.</T>
        </div>
        <div className="tsd-kb-tiles">
          {FLAVOURS.map((f) => (
            <div key={f.key} className={`tsd-kb-tile is-${f.key}`}>
              <T s={j.flavour} as="h3">{f.name}</T>
              <T s={j.ui}>{f.note}</T>
              <RealCan id={`${f.key}-tile`} {...state.can} can={f.can} flip={f.flip} fill={fills[f.key]} height={TILE_CAN[layout]} />
              <div className="tsd-kb-buy">
                <T s={j.price} as="span" className="tsd-num">$54</T>
                <T s={j.ui} as="span" className="tsd-kb-out">Add to cart</T>
              </div>
            </div>
          ))}
        </div>

        <div className="tsd-wrap tsd-kb-why">
          <div>
            <T s={j.figure} mark="l" className="tsd-kb-fig tsd-num">100 mg</T>
            <T s={j.small} mark="l" className="tsd-muted">of caffeine in every can. A cup of instant coffee has about 80 mg.</T>
          </div>
          <div>
            <T s={j.flavour} as="h2">A cup of coffee, near enough, from a leaf</T>
            <T s={j.ui} className="tsd-muted tsd-kb-p">Yerba maté and green tea, cold-brewed overnight and canned the same week. It comes on slower than coffee and leaves slower too.</T>
            <ul>
              {[['Sugar', '0 g'], ['Energy', '42 kJ'], ['Brewed to canned', '5 days']].map(([k, v]) => (
                <li key={k}><T s={j.ui} as="span">{k}</T><T s={j.ui} as="span" className="tsd-num">{v}</T></li>
              ))}
            </ul>
          </div>
        </div>

        <div className="tsd-kb-foot">
          <div className="tsd-wrap">
            <T s={j.price} as="span" className="tsd-kb-logo"><SunMark onDeep />Kettlebird</T>
            <T s={j.small}>14 Ballarat Lane, Brunswick VIC 3056</T>
            <T s={j.small}>Not suitable for children, pregnant women or people sensitive to caffeine.</T>
          </div>
        </div>
      </div>
    </Root>
  )
}
