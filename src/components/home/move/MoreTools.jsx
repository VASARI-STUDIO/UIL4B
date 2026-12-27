import { Link } from 'react-router-dom'
import { numberWord, route } from '../../spectrum/spectrumFacts.js'
import { createTools } from '../../../data/toolTree.js'
import { toolGroups } from '../../../data/toolGroups.js'
import ToolArt from '../../ToolArt.jsx'

// The tools the one screen did not open, as one row of the dashboard's own tiles. Derived, never typed.
const BETA = createTools().filter((t) => t.beta && !t.soon)

export default function MoreTools({ exclude, total }) {
  const tools = toolGroups({ exclude }).flatMap((g) => g.tools)
  return (
    <section className="mv-more" id="try-index" aria-labelledby="mv-more-h">
      <div className="mv-more-h">
        <h3 id="mv-more-h">{`${numberWord(tools.length, { capital: true })} more in the same app.`}</h3>
        <Link className="hti-all" to="/tools">{`See all ${total} tools`}</Link>
      </div>
      <ul role="list" className="mv-row">
        {tools.map((t) => <li key={t.id}><Link className="hti-row" to={route(t.id)}><span className="mv-pic"><ToolArt id={t.id} /></span>{t.label}</Link></li>)}
      </ul>
      {BETA.length > 0 && (
        <p className="mv-beta">
          {BETA.map((t, i) => <span key={t.id}>{i > 0 ? ' and ' : ''}<Link to={route(t.id)}>{t.label}</Link></span>)}
          {BETA.length > 1 ? ' are in beta.' : ' is in beta.'}
        </p>
      )}
    </section>
  )
}
