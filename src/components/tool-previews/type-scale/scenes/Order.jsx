// Order tracking: a made-up neighbourhood delivery app's status screen. A bar, the arrival time, a
// four-stop stepper, the rider, the shop, the order, and a map with the rider's route. Every text
// element carries the step it is set in.
import { T, Root, resolveJobs } from './common.jsx'

export const JOBS = {
  eta: ['Arrival time', (t) => t],
  title: ['Screen title', (t) => Math.min(2, t)],
  lede: ['Status', (t) => Math.min(1, t)],
  body: ['Items', () => 0],
  small: ['Labels', () => -1],
}

const STEPS = [['Placed', '4:12 pm'], ['Packed', '4:31 pm'], ['On the way', '4:47 pm'], ['Arriving', 'by 5:05 pm']]
const ITEMS = [['Sourdough loaf, seeded', '1', '$8.50'], ['Free-range eggs, dozen', '1', '$9.20'], ['Cultured butter, 250 g', '2', '$13.60']]

// The route follows a road in roads.svg (the layers share one 1200 x 970 box, so pins sit by percentage).
// The road casing is drawn white and wider so the route rides the road; the part still to ride is dotted.
const ROUTE = 'M138 490.7L139.3 522.8L141.4 528.7L151.1 538.6L159.6 544.8L175.7 550.9L224.4 552.7L242.7 560L257.2 569.3L283.4 597.2L295.1 608.3L303.8 613.5L312.7 615.5L407.7 626.5L417.1 630.3L424.4 639.8L425.5 646.2L424.9 652.6L419.4 660.8'
const ROUTE_TO_GO = 'M419.4 660.8L395.9 678.2L391.1 685.9L390.4 695.5L406.2 742.9L435.5 774.5L442.3 789L446.5 811.2L451 818.5L455.7 822.4L462.4 824.6L488.1 828.1L494.5 828.5L498.9 826.9'

export default function Order({ steps, vars, theme, marks, layout }) {
  const { by: j } = resolveJobs(steps, JOBS)
  return (
    <Root vars={vars} theme={theme} marks={marks} layout={layout}
      label="An order-tracking screen for a delivery app, sample content set on your type scale: arrival time, status, a four-stop stepper, the rider, the shop, an item list with the total, and a map of the route.">
      <div className="tsd-o">
        <header className="tsd-o-bar">
          <span className="tsd-o-word"><i aria-hidden="true" /><T s={j.body} as="span" className="tsd-o-w6">Kerbside</T></span>
          <T s={j.small} as="span" className="tsd-muted tsd-num tsd-o-ord">Order KB-48213</T>
          <T s={j.small} as="span" className="tsd-o-help">Help</T>
        </header>

        <aside className="tsd-o-map" aria-hidden="true">
          <div className="tsd-o-canvas">
            <img className="is-park" src="/previews/ridgeline/park.svg" alt="" width="1200" height="970" />
            <img className="is-water" src="/previews/ridgeline/water.svg" alt="" width="1200" height="970" />
            <img className="is-roads" src="/previews/ridgeline/roads.svg" alt="" width="1200" height="970" />
            <svg className="tsd-o-route" viewBox="0 0 1200 970" preserveAspectRatio="none">
              <path className="is-case" vectorEffect="non-scaling-stroke" d={`${ROUTE}${ROUTE_TO_GO.replace('M419.4 660.8', '')}`} />
              <g className="is-line">
                <path vectorEffect="non-scaling-stroke" strokeWidth="4" d={ROUTE} />
                <path vectorEffect="non-scaling-stroke" strokeWidth="4" strokeDasharray="1 8" d={ROUTE_TO_GO} />
              </g>
            </svg>
            <div className="tsd-o-pin is-store" style={{ left: '11.5%', top: '50.59%' }}><i /><T s={j.small} as="span" className="tsd-o-w6">Latrobe Grocer</T></div>
            <div className="tsd-o-pin is-home" style={{ left: '41.58%', top: '85.25%' }}><i /><T s={j.small} as="span" className="tsd-o-w6">Home</T></div>
            <span className="tsd-o-rider" style={{ left: '34.95%', top: '68.12%' }} />
          </div>
          <T s={j.small} className="tsd-muted tsd-o-credit">Map © OpenStreetMap contributors</T>
        </aside>

        <div className="tsd-o-panel">
          <section>
            <div className="tsd-o-eta">
              <T s={j.small} mark="l" className="tsd-muted">Arriving by</T>
              <T s={j.eta} as="h1" mark="l" className="tsd-num tsd-o-time">5:05 pm</T>
              <T s={j.lede} mark="l" className="tsd-o-status">Your rider, Mei, is 6 minutes away.</T>
            </div>

            <ol className="tsd-o-steps">
              {STEPS.map(([a, b], i) => (
                <li key={a} className={i === 2 ? 'is-now' : i === 3 ? 'is-next' : 'is-done'}>
                  <i className="tsd-o-dot" />
                  <T s={j.small} as="span" className="tsd-o-lb">{a}</T>
                  <T s={j.small} as="span" className="tsd-muted tsd-num tsd-o-tm">{b}</T>
                </li>
              ))}
            </ol>

            <div className="tsd-o-rider-row">
              <T s={j.small} as="span" className="tsd-o-disc">M</T>
              <div className="tsd-o-who">
                <T s={j.body}><span className="tsd-o-w6">Mei</span> · e-bike</T>
                <T s={j.small} className="tsd-muted">Delivering to 14 Collingwood St, Paddington</T>
              </div>
              <div className="tsd-o-btns">
                <span className="tsd-o-b is-o">
                  <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><path d="M3.5 2.5h2.2l1.1 3-1.5 1a8 8 0 0 0 4.2 4.2l1-1.5 3 1.1v2.2a1.5 1.5 0 0 1-1.6 1.5A11.5 11.5 0 0 1 2 4.1a1.5 1.5 0 0 1 1.5-1.6z" strokeLinejoin="round" /></svg>
                  <T s={j.small} as="span">Call</T>
                </span>
                <T s={j.small} as="span" className="tsd-o-b is-f">Message</T>
              </div>
            </div>

            <div className="tsd-o-shop">
              <div className="tsd-ph tsd-o-shopph"><img src="/samples/from-image/market.webp" alt="" width="1536" height="1024" decoding="async" /></div>
              <div>
                <T s={j.body} className="tsd-o-w6">Latrobe Grocer, Bardon</T>
                <T s={j.small} className="tsd-muted tsd-num">Packed by Sam at 4:31 pm</T>
              </div>
            </div>
          </section>

          <section className="tsd-o-order">
            <T s={j.title} as="h2" mark="l">Your order</T>
            <ul className="tsd-o-items">
              {ITEMS.map(([n, q, p]) => (
                <li key={n}><T s={j.body} as="span">{n}</T><T s={j.small} as="span" className="tsd-o-q tsd-num">× {q}</T><T s={j.body} as="span" className="tsd-o-p tsd-num">{p}</T></li>
              ))}
              <li><T s={j.body} as="span">Delivery</T><span className="tsd-o-q" /><T s={j.body} as="span" className="tsd-o-p tsd-num">Free</T></li>
              <li className="is-total"><T s={j.body} as="span">Total</T><span className="tsd-o-q" /><T s={j.body} as="span" className="tsd-o-p tsd-num">$31.30</T></li>
            </ul>
            <ul className="tsd-o-rows">
              <li><T s={j.small} as="span" className="tsd-muted tsd-o-k">Deliver to</T><T s={j.body} as="span" className="tsd-o-v">14 Collingwood St, Paddington</T></li>
              <li><T s={j.small} as="span" className="tsd-muted tsd-o-k">Note</T><T s={j.body} as="span" className="tsd-o-v">Leave at the door</T><T s={j.small} as="span" className="tsd-o-edit">Edit</T></li>
            </ul>
          </section>
        </div>
      </div>
    </Root>
  )
}
