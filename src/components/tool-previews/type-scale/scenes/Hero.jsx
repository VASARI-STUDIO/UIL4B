// Landing hero: a made-up rostering product's first screen, on the top steps. The picture is a
// built roster card (real UI, not a stand-in image). The headline is tagged so the dialog can
// count the lines it takes at the chosen device width.
import { T, Root, resolveJobs } from './common.jsx'

export const JOBS = {
  headline: ['Headline', (t) => t],
  sub: ['Subhead', (t) => Math.min(1, t)],
  ui: ['Nav, buttons, names', () => 0],
  small: ['Eyebrow, shifts', () => -1],
}

const DAYS = ['Wed', 'Thu', 'Fri', 'Sat', 'Sun']
const ROSTER = [
  ['Aroha', ['6 – 2', '6 – 2', '', '7 – 3', '7 – 3']],
  ['Jun', ['', '7 – 3', '7 – 3', '6 – 2', '']],
  ['Priya', ['9 – 5', '', '9 – 5', 'open', '9 – 5']],
  ['Dev', ['7 – 3', '7 – 3', '6 – 2', '', '6 – 2']],
]

export default function Hero({ steps, vars, theme, marks, layout }) {
  const { by: j } = resolveJobs(steps, JOBS)
  return (
    <Root vars={vars} theme={theme} marks={marks} layout={layout}
      label="The first screen of a made-up rostering product's landing page, set on your type scale: navigation, eyebrow, headline, subhead, two buttons and a sample roster.">
      <div className="tsd-hero">
        <div className="tsd-hnav">
          <T s={j.ui} as="span" mark="l" className="tsd-hword">Bellbird</T>
          <T s={j.ui} as="span" className="tsd-hlinks">Features · Pricing · Stories</T>
          <T s={j.ui} as="span" className="tsd-hbtn is-ghost">Sign in</T>
        </div>
        <div className="tsd-hgrid">
          <div className="tsd-hcopy">
            <T s={j.small} mark="l" className="tsd-kicker">Rostering for cafés and bakeries</T>
            <T s={j.headline} as="h1" mark="l" className="tsd-hl tsd-hh" data-headline="">Rosters that sort themselves</T>
            <T s={j.sub} mark="l" className="tsd-stand tsd-hsub">Tell Bellbird who can work and how busy your Saturdays get. It builds the week, spots the gaps and messages your team for you.</T>
            <div className="tsd-hcta">
              <T s={j.ui} as="span" className="tsd-hbtn">Start your free month</T>
              <T s={j.ui} as="span" className="tsd-hbtn is-ghost">See a sample week</T>
            </div>
            <T s={j.small} className="tsd-hproof">No card needed. Used by 2,400 venues across Australia and New Zealand.</T>
          </div>
          <div className="tsd-rcard" aria-hidden="true">
            <div className="tsd-rhead">
              <T s={j.ui} as="span" className="tsd-rweek">Week of 16 December</T>
              <T s={j.small} as="span" className="tsd-rgap">1 gap</T>
            </div>
            <div className="tsd-rgrid">
              <span />
              {DAYS.map((d) => <T key={d} s={j.small} as="span" className="tsd-rday">{d}</T>)}
              {ROSTER.map(([name, cells]) => [
                <T key={name} s={j.ui} as="span" className="tsd-rname">{name}</T>,
                ...cells.map((c, i) => (
                  <T key={`${name}${i}`} s={j.small} as="span" className={c === 'open' ? 'tsd-rcell is-open' : c ? 'tsd-rcell' : 'tsd-rcell is-off'}>{c === 'open' ? 'Open' : c}</T>
                )),
              ])}
            </div>
            <T s={j.small} className="tsd-rfoot">Priya is on leave Saturday. Bellbird asked Jun and Dev; Dev said yes.</T>
          </div>
        </div>
      </div>
    </Root>
  )
}
