import { Link } from 'react-router-dom'
import { LEARN_ARTICLES } from '../data/learnIndex'
import { TOOL_CONTENT, toolLinks, toolSlugFor } from '../../scripts/shell-copy.mjs'
import '../styles/deferred/tool-about.css'

/**
 * The "About this tool" block: opener, facts, FAQ, links. Not mounted on any tool
 * page: tool pages fit the screen with nothing under the tool. Kept, with its
 * data (scripts/shell-copy.mjs TOOL_CONTENT) and tool-about.css, for a later home
 * (a sheet or the tools index). If it is mounted again, restore the FAQPage data
 * for tool routes in scripts/page-shell.mjs (faqRowsFor) so the markup matches
 * what a visitor can read. Renders nothing for a route with no copy.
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
