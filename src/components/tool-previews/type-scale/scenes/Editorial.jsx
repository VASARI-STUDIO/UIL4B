// Editorial article: a made-up quarterly's feature. Headline to caption on one page, with the long
// body at its measure. Every line carries the step it is set in.
import { T, Root, resolveJobs } from './common.jsx'

export const JOBS = {
  headline: ['Headline', (t) => t],
  quote: ['Quote', (t) => Math.min(3, t)],
  crosshead: ['Crosshead', (t) => Math.min(2, t)],
  standfirst: ['Standfirst', (t) => Math.min(1, t)],
  body: ['Body', () => 0],
  small: ['Byline', () => -1],
}

const ROWS = [['2020–21', '612', '689'], ['2021–22', '744', '801'], ['2022–23', '803', '846'], ['2023–24', '498', '597'], ['2024–25', '431', '552'], ['2025–26', '566', '640']]

export default function Editorial({ steps, vars, theme, marks, layout }) {
  const { by: j } = resolveJobs(steps, JOBS)
  return (
    <Root vars={vars} theme={theme} marks={marks} layout={layout}
      label="A feature article from a made-up farming journal, set on your type scale: headline, standfirst, byline, body, a crosshead, a pull quote and a table.">
      <div className="tsd-mast">
        <T s={j.crosshead} mark="l" className="tsd-word">Fieldwork Quarterly</T>
        <T s={j.small} className="tsd-nav">Land · Water · Machines · Field notes · Archive</T>
      </div>
      <div className="tsd-art">
        <T s={j.small} mark="l" className="tsd-kicker">Field notes · Water</T>
        <T s={j.headline} as="h1" mark="l" className="tsd-hl">The orchard that kept its own weather</T>
        <T s={j.standfirst} mark="l" className="tsd-stand">For forty-one years the Mendes family wrote down the rain at Pickering Creek by hand. Their exercise books now tell the valley’s water story more truly than the gauge the district is run on.</T>
        <T s={j.small} className="tsd-by">By Ruth Okonkwo · 9 December 2026 · 11 min read</T>
        <div className="tsd-body">
          <T s={j.body} mark="l">Every morning at seven, Lucia Mendes walks to the end of the packing shed, unscrews the funnel on a copper rain gauge her father bought in 1984, and writes a number in a school exercise book. On the shelf above her desk there are forty-one of them, one for each year.</T>
          <T s={j.body}>For most of that time nobody outside the family read them. Then, in the dry spring of 2024, a hydrologist from the catchment authority asked to borrow the lot, and drove away with two archive boxes on her back seat.</T>
          <T s={j.crosshead} as="h3" mark="l">Two gauges, one creek</T>
          <T s={j.body}>The orchard sits in a fold of the valley, 11 kilometres from the town gauge that every water allocation in the district is worked out from. In thirty-one of the forty-one years, the orchard got less rain than the town.</T>
          <blockquote className="tsd-pq">
            <T s={j.quote} mark="l">“We just thought it was a feeling. It turns out it was about 80 millimetres a year.”</T>
            <T s={j.small} as="cite">Lucia Mendes, third-generation grower</T>
          </blockquote>
          <T s={j.body}>The authority has since put an automatic gauge on the orchard’s northern fence. It reports every ten minutes. Lucia still walks to the copper one each morning.</T>
        </div>
        <figure className="tsd-fig">
          <T s={j.small} as="figcaption" mark="r">Rain by season, July to June (mm)</T>
          <T s={j.body} as="div">
            <table>
              <thead><tr><th scope="col">Season</th><th scope="col">Orchard</th><th scope="col">Town</th></tr></thead>
              <tbody>{ROWS.map((r) => <tr key={r[0]}>{r.map((c, i) => <td key={i}>{c}</td>)}</tr>)}</tbody>
            </table>
          </T>
          <T s={j.small}>Orchard: the family’s copper gauge. Town: the post office gauge, 11 km north-east.</T>
        </figure>
      </div>
    </Root>
  )
}
