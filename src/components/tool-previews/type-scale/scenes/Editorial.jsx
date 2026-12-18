// Editorial article: a made-up quarterly's feature. Masthead, article head, lead photograph, a body
// grid with a rail, a data figure and a pull quote, more stories and a footer. Every text element
// carries the step it is set in.
import { T, Root, resolveJobs } from './common.jsx'

export const JOBS = {
  headline: ['Headline', (t) => t],
  quote: ['Quote', (t) => Math.min(3, t)],
  crosshead: ['Crosshead', (t) => Math.min(2, t)],
  standfirst: ['Standfirst', (t) => Math.min(1, t)],
  body: ['Body', () => 0],
  small: ['Byline', () => -1],
}

// [season, orchard mm, town mm]. The bars are drawn from the same numbers; 900 mm is 100 percent.
const ROWS = [['2020–21', 612, 689], ['2021–22', 744, 801], ['2022–23', 803, 846], ['2023–24', 498, 597], ['2024–25', 431, 552], ['2025–26', 566, 640]]
const pct = (mm) => `${Math.round((mm / 900) * 1000) / 10}%`
const NAV = ['Land', 'Water', 'Machines', 'Field notes', 'Archive']
const FOOT = [
  ['Sections', ['Land', 'Water', 'Machines', 'Field notes']],
  ['Magazine', ['Subscribe', 'Back issues', 'Stockists']],
  ['About', ['Contributors', 'Pitch a story', 'Contact']],
]

export default function Editorial({ steps, vars, theme, marks, layout }) {
  const { by: j } = resolveJobs(steps, JOBS)
  return (
    <Root vars={vars} theme={theme} marks={marks} layout={layout}
      label="A feature article from a made-up farming journal, set on your type scale: masthead, headline, standfirst, byline, a lead photograph, body, a crosshead, a pull quote, a data figure, more stories and a footer.">
      <div className="tsd-e">
        <header className="tsd-e-mast">
          <div className="tsd-wrap">
            <div className="tsd-e-top">
              <T s={j.small} className="tsd-muted tsd-e-issue">Issue 14 · Summer 2026</T>
              <T s={j.crosshead} as="span" className="tsd-e-word">Fieldwork Quarterly</T>
              <div className="tsd-e-act">
                <T s={j.small} as="span" className="tsd-muted tsd-e-sign">Sign in</T>
                <T s={j.small} as="span" className="tsd-btn tsd-e-sub">Subscribe</T>
                <T s={j.small} as="span" className="tsd-menu">Menu</T>
              </div>
            </div>
            <div className="tsd-e-nav">
              {NAV.map((n) => <T key={n} s={j.small} as="span" className={n === 'Water' ? 'is-on' : undefined}>{n}</T>)}
            </div>
          </div>
        </header>

        <div className="tsd-wrap">
          <div className="tsd-e-head tsd-g">
            <T s={j.small} mark="l" className="tsd-e-kicker">Field notes · Water</T>
            <T s={j.headline} as="h1" mark="l" className="tsd-e-hl" data-headline="">The orchard that kept its own weather</T>
            <T s={j.standfirst} mark="l" className="tsd-e-stand">For forty-one years the Mendes family wrote down the rain at Pickering Creek by hand. Their exercise books now tell the valley’s water story more truly than the gauge the district is run on.</T>
            <T s={j.small} className="tsd-muted tsd-e-by">
              <span>By <b>Ruth Okonkwo</b></span><span>Photographs by Tomás Reyes</span><span className="tsd-num">9 December 2026</span><span className="tsd-num">11 min read</span>
            </T>
          </div>
        </div>

        <div className="tsd-wrap tsd-e-leadwrap">
          <figure className="tsd-e-lead">
            <div className="tsd-ph tsd-ph-wide"><img src="/samples/from-image/leaf.webp" alt="" width="1536" height="1024" decoding="async" /></div>
            <figcaption>
              <T s={j.small} as="span" className="tsd-muted">The morning after 31 mm fell on the northern rows. The town gauge, 11 km away, recorded 44.</T>
              <T s={j.small} as="span" className="tsd-muted">Photograph: Tomás Reyes</T>
            </figcaption>
          </figure>
        </div>

        <div className="tsd-wrap">
          <div className="tsd-e-body tsd-g">
            <aside className="tsd-e-rail">
              <T s={j.small} className="tsd-muted">Pickering Creek, Victoria</T>
              <T s={j.small} className="tsd-muted">Part 2 of “The water books”</T>
              <div className="tsd-e-share"><T s={j.small} as="span">Share</T><T s={j.small} as="span">Save</T></div>
            </aside>

            <div className="tsd-e-copy">
              <T s={j.body} mark="l" className="tsd-e-first">Every morning at seven, Lucia Mendes walks to the end of the packing shed, unscrews the funnel on a copper rain gauge her father bought in 1984, and writes a number in a school exercise book. On the shelf above her desk there are forty-one of them, one for each year, their spines labelled in three different hands.</T>
              <T s={j.body}>For most of that time nobody outside the family read them. Then, in the dry spring of 2024, a hydrologist from the catchment authority asked to borrow the lot, and drove away with two archive boxes on her back seat.</T>
              <T s={j.crosshead} as="h2" mark="l" className="tsd-e-xh">Two gauges, one creek</T>
              <T s={j.body}>The orchard sits in a fold of the valley, 11 kilometres from the town gauge that every water allocation in the district is worked out from. In thirty-one of the forty-one years, the orchard got less rain than the town.</T>
            </div>

            <figure className="tsd-e-fig">
              <T s={j.small} as="table" className="tsd-num">
                <caption><b>Rain by season</b>, July to June (mm)</caption>
                <thead><tr><th scope="col">Season</th><th scope="col">Orchard</th><th scope="col">Town</th></tr></thead>
                <tbody>
                  {ROWS.flatMap(([s, o, t]) => [
                    <tr key={s}><td>{s}</td><td>{o}</td><td>{t}</td></tr>,
                    <tr key={`${s}-b`}><td colSpan={3} className="tsd-e-barcell"><div className="tsd-e-bars"><i className="is-o" style={{ width: pct(o) }} /><i className="is-t" style={{ width: pct(t) }} /></div></td></tr>,
                  ])}
                </tbody>
              </T>
              <div className="tsd-e-legend tsd-muted"><T s={j.small} as="span" className="is-o">Orchard</T><T s={j.small} as="span" className="is-t">Town</T></div>
              <T s={j.small} className="tsd-muted tsd-e-note">Orchard: the family’s copper gauge. Town: the post office gauge, 11 km north-east.</T>
            </figure>

            <blockquote className="tsd-e-pq">
              <T s={j.quote} mark="l">“We just thought it was a feeling. It turns out it was about 80 millimetres a year.”</T>
              <T s={j.small} as="cite" className="tsd-muted">Lucia Mendes, third-generation grower</T>
            </blockquote>

            <div className="tsd-e-copy2">
              <T s={j.body}>The authority has since put an automatic gauge on the orchard’s northern fence. It reports every ten minutes, and its first full season agrees with the exercise books to within 9 millimetres.</T>
              <T s={j.body}>Lucia still walks to the copper one each morning. “The new one is better at numbers,” she says. “The old one is better at reminding me to go and look.”</T>
            </div>

            <T s={j.small} className="tsd-muted tsd-e-end">Ruth Okonkwo writes about water and land for Fieldwork Quarterly. Part 3 of “The water books” is in Issue 15.</T>
          </div>
        </div>

        <section className="tsd-e-more">
          <div className="tsd-wrap">
            <T s={j.crosshead} as="h2" className="tsd-e-moreh">More from Issue 14</T>
            <div className="tsd-e-stories">
              <div className="tsd-e-story">
                <div className="tsd-ph tsd-ph-43"><img src="/samples/from-image/coast.webp" alt="" width="1536" height="1024" decoding="async" loading="lazy" /></div>
                <T s={j.small} className="tsd-muted tsd-e-k">Land</T>
                <T s={j.standfirst} as="h3">The headland that loses a metre a year, and the farmer measuring it with fence posts</T>
                <T s={j.small} className="tsd-muted tsd-e-d">Words by Ana Ferreira · 14 min read</T>
              </div>
              <div className="tsd-e-side">
                <div className="tsd-e-story">
                  <div className="tsd-ph tsd-ph-32"><img src="/samples/from-image/market.webp" alt="" width="1536" height="1024" decoding="async" loading="lazy" /></div>
                  <T s={j.small} className="tsd-muted tsd-e-k">Field notes</T>
                  <T s={j.standfirst} as="h3">What the Saturday market knows about a dry year before the forecasters do</T>
                </div>
                <div className="tsd-e-story tsd-e-letters">
                  <T s={j.small} className="tsd-muted tsd-e-k">Letters</T>
                  <T s={j.standfirst} as="h3">Readers send in their own rain books, the oldest from 1961</T>
                </div>
              </div>
            </div>
          </div>
        </section>

        <footer className="tsd-e-foot">
          <div className="tsd-wrap">
            <div className="tsd-e-fgrid">
              <div className="tsd-e-fw">
                <T s={j.crosshead} as="p">Fieldwork Quarterly</T>
                <T s={j.small} className="tsd-muted">Long reads about the people who work the land, printed four times a year in Ballarat.</T>
              </div>
              {FOOT.map(([h, links]) => (
                <div key={h} className="tsd-e-fcol">
                  <T s={j.small} as="b">{h}</T>
                  {links.map((l) => <T key={l} s={j.small} as="span">{l}</T>)}
                </div>
              ))}
              <div className="tsd-e-legal tsd-muted"><T s={j.small} as="span">© 2026 Fieldwork Quarterly</T><T s={j.small} as="span">Privacy · Terms</T></div>
            </div>
          </div>
        </footer>
      </div>
    </Root>
  )
}
