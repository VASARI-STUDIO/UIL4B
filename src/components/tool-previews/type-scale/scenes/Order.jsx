// Order tracking: a made-up neighbourhood delivery app's status screen.
import { T, Root, resolveJobs } from './common.jsx'

export const JOBS = {
  eta: ['Arrival time', (t) => t],
  title: ['Screen title', (t) => Math.min(2, t)],
  lede: ['Status', (t) => Math.min(1, t)],
  body: ['Items', () => 0],
  small: ['Labels', () => -1],
}

const STEPS = [['Order placed', '4:12 pm'], ['Packed at Carlton North', '4:31 pm'], ['Rider on the way', '4:47 pm'], ['Arriving', 'by 5:05 pm']]
const ITEMS = [['Sourdough loaf, seeded', '1', '$8.50'], ['Free-range eggs, dozen', '1', '$9.20'], ['Cultured butter, 250 g', '2', '$13.60']]

export default function Order({ steps, vars, theme, marks, layout }) {
  const { by: j } = resolveJobs(steps, JOBS)
  return (
    <Root vars={vars} theme={theme} marks={marks} layout={layout}
      label="An order-tracking screen from a made-up delivery app, set on your type scale: arrival time, status, a four-step timeline and an item list.">
      <div className="tsd-ord">
        <T s={j.small} mark="l" className="tsd-kicker">Order KB-48213 · Kerbside</T>
        <T s={j.eta} as="h1" mark="l" className="tsd-hl">5:05 pm</T>
        <T s={j.lede} mark="l" className="tsd-stand">Your rider, Mei, is 6 minutes away.</T>
        <ol className="tsd-tl">
          {STEPS.map(([a, b], i) => (
            <li key={a} className={i < 3 ? 'is-done' : undefined}>
              <T s={j.body} as="span">{a}</T>
              <T s={j.small} as="span">{b}</T>
            </li>
          ))}
        </ol>
        <T s={j.title} as="h2" mark="l" className="tsd-h2">Your order</T>
        <ul className="tsd-items">
          {ITEMS.map(([n, q, p]) => (
            <li key={n}><T s={j.body} as="span">{q} × {n}</T><T s={j.body} as="span" className="tsd-num">{p}</T></li>
          ))}
        </ul>
        <T s={j.small}>Total $31.30 including delivery. Left at the door unless you say otherwise.</T>
      </div>
    </Root>
  )
}
