import { Link } from 'react-router-dom'
import { LEARN_ARTICLES } from '../data/learnIndex'
import { TOOL_CONTENT, toolLinks, toolSlugFor } from '../../scripts/shell-copy.mjs'
import '../styles/deferred/tool-about.css'

/**
 * The visible "About this tool" block under a tool: opener, facts, FAQ, links.
 *
 * Same rows as the prerendered shell's text and its FAQPage structured data
 * (scripts/shell-copy.mjs TOOL_CONTENT, rendered by scripts/page-shell.mjs), so
 * the questions a crawler is told about are the ones a visitor can read. Renders
 * nothing for a route with no copy.
 */
export default function ToolAbout({ pathname }) {
  const slug = toolSlugFor(pathname)
  if (!slug) return null
  const t = TOOL_CONTENT[slug]
  const links = toolLinks(slug, (s) => LEARN_ARTICLES.find((a) => a.slug === s)?.title)
  return (
    <div className="tool-about">
      <section aria-labelledby="tool-about-h">
        <h2 id="tool-about-h">About the {t.name}</h2>
        <p className="tool-about-lead">{t.opener}</p>
        <ul>{t.facts.map((f) => <li key={f}>{f}</li>)}</ul>
      </section>
      <section aria-labelledby="tool-faq-h">
        <h2 id="tool-faq-h">Questions</h2>
        {t.faq.map(([q, a]) => (
          <div key={q} className="tool-about-q">
            <h3>{q}</h3>
            <p>{a}</p>
          </div>
        ))}
      </section>
      <nav aria-labelledby="tool-more-h">
        <h2 id="tool-more-h">Keep going</h2>
        <ul>{links.map(([href, label]) => <li key={href}><Link to={href}>{label}</Link></li>)}</ul>
      </nav>
    </div>
  )
}
