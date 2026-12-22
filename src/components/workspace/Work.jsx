// The work under the heading row: saved projects, the labelled samples for someone with none,
// recent exports, loading and failed.

import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { toolRoute } from '../../data/toolTree'
import { formatBytes } from '../../utils/recentExports'
import { quietSync } from '../../utils/syncStatus'
import Cover from './Cover'
import { KIND, PICKS, SECOND_SAMPLE, on, sampleView } from './coverArt'
import { PAGE_TOOLS } from './toolInfo'
import { Icon } from './icons'
import ProjectCard from './ProjectCard'
import { ago } from './when'

// `first` is the account with nothing saved yet: there the tile is the page's main action.
export const Slot = ({ onNew, first }) => (
  <li className="ws-cover ws-l ws-slot">
    <button type="button" data-new="" onClick={onNew}>
      <span className="ws-art">{first ? <span className="ws-btn ws-solid"><Icon name="plus" />New project</span> : <><Icon name="plus" /><span>New project</span></>}<small>Keep a name, colours and fonts together</small></span>
    </button>
  </li>
)

// One sample brand, labelled on every picture so it is never taken for the person's own work.
const Sample = ({ view, kind, title, className = '' }) => (
  <li className={`ws-cover ws-l ${className}`.trim()}>
    <Cover className="ws-art" view={view} kind={kind} />
    <span className="ws-cap"><b>{title}</b><small>Sample</small></span>
  </li>
)

export const Samples = ({ colour }) => (
  <ul className="ws-covers ws-odd">
    {['split', 'type', 'fields'].map((kind) => (
      <Sample key={kind} view={sampleView(colour)} kind={kind} title={KIND[kind]} />
    ))}
  </ul>
)

export const Begin = ({ colour, onNew }) => (
  <ul className="ws-covers">
    <Slot onNew={onNew} first />
    <Sample view={sampleView(colour)} kind="split" title="Juniper Row" />
    <Sample view={SECOND_SAMPLE} kind="crop" title={SECOND_SAMPLE.name} className="ws-third" />
  </ul>
)

export const Picks = ({ colour, onPick }) => {
  const held = colour || PICKS[0]
  return (
    <div className="ws-picks" role="group" aria-label="Redraw the sample in a colour">
      {PICKS.map((c) => (
        <button key={c} type="button" aria-pressed={c === held} aria-label={`Use ${c}`} onClick={() => onPick(c)}>
          <i style={{ '--c': c, '--f': on(c) }}>{c === held ? <Icon name="check" /> : null}</i>
        </button>
      ))}
    </div>
  )
}

export const Loading = () => (
  <>
    <p className="ws-sr">Loading your projects</p>
    <ul className="ws-covers ws-odd">
      {[0, 1, 2].map((i) => <li key={i} className="ws-cover ws-l ws-wait"><div className="ws-art" /><div className="ws-cap"><i /><i /></div></li>)}
    </ul>
  </>
)

export function Failed({ onRetry }) {
  // This says it and offers the retry, so the site-wide strip need not repeat it.
  useEffect(() => quietSync('projects'), [])
  return (
    <div className="ws-fail" role="alert">
      <h3>Your projects didn’t load</h3>
      <p>Your tools still work. Try again, or check your connection.</p>
      <button type="button" className="ws-btn ws-solid" onClick={onRetry}>Try again</button>
    </div>
  )
}

/** Where an export's row goes: its project when the page holds it, else the tool that made it. */
function exportHref(entry, projects) {
  if (entry.projectId && projects.some((p) => p.id === entry.projectId)) return `/projects/${encodeURIComponent(entry.projectId)}`
  try { return toolRoute(entry.tool) || '/tools' } catch { return '/tools' }
}

export function Exports({ list, projects }) {
  return (
    <ul className="ws-files">
      {list.slice(0, 5).map((entry) => {
        const tool = PAGE_TOOLS.find((t) => t.id === entry.tool)
        const name = tool?.name || entry.toolLabel || entry.format
        const size = formatBytes(entry.bytes)?.replace('.0 ', ' ')
        const type = String(entry.filename || '').match(/\.(\w{1,5})$/)?.[1] || entry.format
        return (
          <li className="ws-row" key={entry.id}>
            <Link to={exportHref(entry, projects)}>
              <span className="ws-pic ws-type" aria-hidden="true">{type}</span>
              <span className="ws-tx"><span className="ws-nm">{entry.filename}</span><small>{[name, size].filter(Boolean).join(', ')}</small></span>
              <time>{ago(new Date(entry.at).toISOString())}</time>
              <span className="ws-btn ws-again">{`Open in ${tool?.short || 'tool'}`}</span>
            </Link>
          </li>
        )
      })}
    </ul>
  )
}

export function Grid({ projects, wide, room, editing, menuFor, query, onNew, ...card }) {
  const [everything, setEverything] = useState(false)
  const cap = wide ? 11 : 7
  const shown = everything || projects.length <= cap ? projects : projects.slice(0, cap)
  const wanted = query.trim().toLowerCase()
  const isHit = (p) => !!wanted && String(p.name || '').toLowerCase().includes(wanted)
  return (
    <>
      <ul className={`ws-covers${(shown.length + (room ? 1 : 0)) % 2 ? ' ws-odd' : ''}${shown.some(isHit) ? ' ws-seek' : ''}`}>
        {shown.map((p, i) => (
          <ProjectCard
            key={p.id}
            project={p}
            large={i < 3}
            hit={isHit(p)}
            editing={editing === p.id}
            menuOpen={menuFor === p.id}
            {...card}
          />
        ))}
        {room && <Slot onNew={onNew} />}
      </ul>
      {shown.length < projects.length && <button type="button" className="ws-btn ws-rest" onClick={() => setEverything(true)}>{`Show all ${projects.length} projects`}</button>}
    </>
  )
}
