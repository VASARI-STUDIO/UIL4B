import { Link } from 'react-router-dom'
import { numberWord, route } from '../../spectrum/spectrumFacts.js'
import { toolGroups } from '../../../data/toolGroups.js'
import { TOOL_LINES } from '../../../data/toolLines.js'

// The tools the one screen did not open: their names, and what each does. Derived, never typed.
export default function MoreTools({ exclude, total }) {
  const tools = toolGroups({ exclude, includeBeta: true }).flatMap((g) => g.tools)
  const live = tools.filter((t) => !t.beta).length
  const beta = tools.length - live
  return (
    <section className="mv-more" id="try-index" aria-labelledby="mv-more-h">
      <div className="mv-more-in">
        <div className="mv-more-h">
          <h3 id="mv-more-h">{`${numberWord(live, { capital: true })} more in the same app${beta ? `, and ${numberWord(beta)} in beta` : ''}.`}</h3>
          <Link to="/tools">{`See all ${total} tools`}</Link>
        </div>
        <ul role="list" className="mv-row">
          {tools.map((t) => <li key={t.id}><Link to={route(t.id)}><b>{t.label}{t.beta && <small>Beta</small>}</b>{TOOL_LINES[t.id]}</Link></li>)}
        </ul>
      </div>
    </section>
  )
}
