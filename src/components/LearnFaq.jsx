import { Link } from 'react-router-dom'
import { learnFaqFor } from '../../scripts/learn-faq.mjs'

/**
 * The questions under a Learn guide, and the link to its tool. Same rows as the
 * prerendered shell's text and its FAQPage data (scripts/learn-faq.mjs), so what
 * a crawler is told is what a reader can read. Renders nothing for a guide with
 * no questions.
 */
export default function LearnFaq({ slug, toolTo, toolLabel }) {
  const rows = learnFaqFor(slug)
  if (!rows) return null
  return (
    <section className="lart-faq" aria-labelledby="lart-faq-h">
      <h2 className="lart-faq-h" id="lart-faq-h">Questions</h2>
      {rows.map(([q, a]) => (
        <div key={q} className="lart-faq-q">
          <h3>{q}</h3>
          <p>{a}</p>
        </div>
      ))}
      <p className="lart-faq-tool"><Link to={toolTo}>Open the {toolLabel}</Link></p>
    </section>
  )
}
