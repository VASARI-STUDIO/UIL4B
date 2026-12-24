// Landing hero: a made-up rostering product's first screen on the top steps, then a short second
// section on the two steps the hero skips. The headline is tagged so the dialog can count the lines
// it takes at the chosen device width.
import { T, Root, resolveJobs } from './common.jsx'

export const JOBS = {
  headline: ['Headline', (t) => t],
  figure: ['Figure', (t) => Math.min(3, t)],
  section: ['Section', (t) => Math.min(2, t)],
  sub: ['Subhead', (t) => Math.min(1, t)],
  ui: ['Nav, buttons, names', () => 0],
  small: ['Eyebrow, shifts', () => -1],
}

const DAYS = ['Wed', 'Thu', 'Fri', 'Sat', 'Sun']
// '' is no shift, 'Leave' is time off, 'open' is the gap. The figure below counts the shifts drawn here.
const ROSTER = [
  ['Aroha', ['6 – 2', '6 – 2', '', '7 – 3', '7 – 3']],
  ['Jun', ['', '7 – 3', '7 – 3', '6 – 2', '']],
  ['Priya', ['9 – 5', '', '9 – 5', 'Leave', '9 – 5']],
  ['Dev', ['7 – 3', '7 – 3', '6 – 2', '9 – 5', '6 – 2']],
]
const FILLED = ROSTER.reduce((n, [, cells]) => n + cells.filter((c) => c && c !== 'Leave').length, 0)

const cellClass = (c) => (c === 'Leave' ? 'tsd-rcell is-off' : c ? 'tsd-rcell is-on' : 'tsd-rcell')

export default function Hero({ steps, vars, theme, marks, layout }) {
  const { by: j } = resolveJobs(steps, JOBS)
  return (
    <Root vars={vars} theme={theme} marks={marks} layout={layout}
      label="The first screen of a rostering product's landing page, sample content set on your type scale: navigation, eyebrow, headline, subhead, a button and a link, a photograph with a sample roster, then a section heading, a figure and two short features.">
      <div className="tsd-hero">
        <div className="tsd-wrap">
          <div className="tsd-hnav">
            <T s={j.ui} as="span" mark="l" className="tsd-hword">Bellbird</T>
            <div className="tsd-hlinks">
              <T s={j.ui} as="span">Features</T><T s={j.ui} as="span">Pricing</T><T s={j.ui} as="span">Sign in</T>
            </div>
            <T s={j.ui} as="span" className="tsd-hbtn is-ghost tsd-hstart">Start free</T>
            <T s={j.ui} as="span" className="tsd-menu">Menu</T>
          </div>
        </div>

        <div className="tsd-wrap">
          <div className="tsd-hgrid tsd-g">
            <div className="tsd-hcopy">
              <T s={j.small} mark="l" className="tsd-muted">Rostering for cafés, bakeries and market stalls</T>
              <T s={j.headline} as="h1" mark="l" className="tsd-hh" data-headline="">Rosters that sort themselves</T>
              <T s={j.sub} mark="l" className="tsd-hsub">Tell Bellbird who can work and how busy Saturdays get. It builds the week and texts your team.</T>
              <div className="tsd-hcta">
                <T s={j.ui} as="span" className="tsd-hbtn">Start your free month</T>
                <T s={j.ui} as="span" className="tsd-hlink">See a sample week →</T>
              </div>
              <T s={j.small} className="tsd-muted tsd-hfact">Free for your first month, no card needed. Restaurant Industry Award rates built in.</T>
            </div>
            <div className="tsd-hvisual">
              <div className="tsd-ph tsd-hphoto"><img src="/samples/from-image/market.webp" alt="" width="1536" height="1024" decoding="async" /></div>
              <div className="tsd-rcard" aria-hidden="true">
                <div className="tsd-rhead">
                  <T s={j.ui} as="span" className="tsd-rweek">Week of 16 December</T>
                  <T s={j.small} as="span" className="tsd-rgap">Sat 7–11 am, 1 gap</T>
                </div>
                <div className="tsd-rgrid">
                  <span />
                  {DAYS.map((d) => <T key={d} s={j.small} as="span" className={d === 'Sat' ? 'tsd-rday is-sat' : 'tsd-rday'}>{d}</T>)}
                  {ROSTER.map(([name, cells]) => [
                    <T key={name} s={j.small} as="span" className="tsd-rname">{name}</T>,
                    ...cells.map((c, i) => <T key={`${name}${i}`} s={j.small} as="span" className={`${cellClass(c)} tsd-num`}>{c}</T>),
                  ])}
                  <T s={j.small} as="span" className="tsd-rname tsd-muted">Open</T>
                  {DAYS.map((d) => <T key={`o${d}`} s={j.small} as="span" className={d === 'Sat' ? 'tsd-rcell is-open tsd-num' : 'tsd-rcell'}>{d === 'Sat' ? '7 – 11' : ''}</T>)}
                </div>
                <T s={j.small} className="tsd-muted tsd-rfoot">Priya is on leave Saturday. Bellbird asked Jun and Dev; Dev said yes.</T>
              </div>
            </div>
          </div>
        </div>

        <div className="tsd-wrap">
          <div className="tsd-hweek tsd-g">
            <div className="tsd-hlead">
              <T s={j.section} as="h2" mark="l">Your week, built by Tuesday</T>
              <div className="tsd-hfig">
                <T s={j.figure} mark="l" className="tsd-num tsd-hn">{FILLED} shifts</T>
                <T s={j.small} className="tsd-muted tsd-hlbl">filled for the week of 16 December, 1 gap left</T>
              </div>
            </div>
            <ul className="tsd-hfeats">
              <li><span className="tsd-hdot" aria-hidden="true" /><T s={j.ui}>Swaps by text: staff reply YES to take a shift.</T></li>
              <li><span className="tsd-hdot" aria-hidden="true" /><T s={j.ui}>Award rates worked out per shift, penalty rates included.</T></li>
            </ul>
          </div>
        </div>

        <footer className="tsd-hfoot">
          <div className="tsd-wrap">
            <div className="tsd-hfrow tsd-muted">
              <T s={j.small} as="span">© 2026 Bellbird</T><T s={j.small} as="span">Privacy</T><T s={j.small} as="span">Terms</T>
            </div>
          </div>
        </footer>
      </div>
    </Root>
  )
}
