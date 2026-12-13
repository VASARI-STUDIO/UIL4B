import { Link, useLocation } from 'react-router-dom'
import NotFound from './NotFound'
import { COMPARE, COMPARE_CHECKED, compareLinks, compareSlugFor } from '../../scripts/compare-copy.mjs'
import '../styles/pages/compare.css'

// A comparison page: /compare/coolors, /compare/guideit. Every word comes from
// scripts/compare-copy.mjs, the file the prerendered shell and its FAQPage data
// read too, so the page, the shell and the structured data cannot differ.
// The prerendered shell uses the same h1, opener and column (COMPARE_COLUMN).
export default function Compare() {
  const slug = compareSlugFor(useLocation().pathname)
  if (!slug) return <NotFound />
  const c = COMPARE[slug]
  const rows = c.rows.filter(([, , ours]) => ours)
  return (
    <div className="sec cmp">
      <header className="cmp-head">
        <p className="cmp-kicker">Compare</p>
        <h1>{c.h1}</h1>
        <p className="cmp-lead">{c.opener}</p>
      </header>

      <section aria-labelledby="cmp-table-h">
        <h2 id="cmp-table-h">The difference at a glance</h2>
        <table className="cmp-table">
          <thead><tr><th scope="col">What</th><th scope="col">{c.rival}</th><th scope="col">UI L4B</th></tr></thead>
          <tbody>
            {rows.map(([k, theirs, ours]) => (
              <tr key={k}>
                <th scope="row">{k}</th>
                <td data-label={c.rival}>{theirs}</td>
                <td data-label="UI L4B">{ours}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <div className="cmp-pick">
        <section aria-labelledby="cmp-rival-h">
          <h2 id="cmp-rival-h">When to pick {c.rival}</h2>
          <ul>{c.pickRival.map((s) => <li key={s}>{s}</li>)}</ul>
        </section>
        <section aria-labelledby="cmp-us-h">
          <h2 id="cmp-us-h">When to pick UI L4B</h2>
          <ul>{c.pickUs.map((s) => <li key={s}>{s}</li>)}</ul>
        </section>
      </div>

      <section aria-labelledby="cmp-faq-h" className="cmp-faq">
        <h2 id="cmp-faq-h">Questions</h2>
        {c.faq.map(([q, a]) => (
          <div key={q} className="cmp-q"><h3>{q}</h3><p>{a}</p></div>
        ))}
      </section>

      <section aria-labelledby="cmp-src-h" className="cmp-src">
        <h2 id="cmp-src-h">Sources</h2>
        <p>Facts about {c.rival} are from its own pages, read on {COMPARE_CHECKED}. What UI L4B does is what it did on that date.</p>
        <ul>{c.sources.map(([label, href]) => <li key={href}><a href={href} target="_blank" rel="noreferrer noopener">{label}</a></li>)}</ul>
      </section>

      <nav aria-labelledby="cmp-go-h" className="cmp-go">
        <h2 id="cmp-go-h">Try it in UI L4B</h2>
        <ul>{compareLinks(slug).map(([href, label]) => <li key={href}><Link to={href}>{label}</Link></li>)}</ul>
      </nav>
    </div>
  )
}
