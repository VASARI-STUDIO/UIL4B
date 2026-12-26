// The work under the heading row: saved projects, the labelled samples for someone with none,
// recent exports, loading and failed.

import { useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { Link } from 'react-router-dom'
import { toolRoute } from '../../data/toolTree'
import { formatBytes } from '../../utils/recentExports'
import useTryAgain from '../../hooks/useTryAgain'
import Cover from './Cover'
import { PICKS, SECOND_SAMPLE, TYPEFACES, on, sampleView } from './coverArt'
import { PAGE_TOOLS } from './toolInfo'
import { Icon } from './icons'
import ProjectCard from './ProjectCard'
import { ago } from './when'

// The empty account's first tile, and the page's main action there.
export const Slot = ({ onNew }) => (
  <li className="ws-cover">
    <div className="ws-slot">
      <button type="button" className="ws-btn ws-solid" data-new="" onClick={onNew}><Icon name="plus" />New project</button>
      <span>Keep a name, colours and fonts together</span>
    </div>
  </li>
)

// A sample brand, labelled so it is never taken for the person's own work.
const Sample = ({ view, title }) => (
  <li className="ws-cover">
    <Cover view={view} />
    <span className="ws-cap">{title && <b>{title}</b>}<small>Sample</small></span>
  </li>
)

export const Samples = ({ colour }) => (
  <ul className="ws-covers ws-three">
    {TYPEFACES.map(([title, font, layout]) => <Sample key={title} view={sampleView(colour, font, layout)} title={title} />)}
  </ul>
)

export const Begin = ({ colour, onNew }) => (
  <ul className="ws-covers ws-three">
    <Slot onNew={onNew} />
    <Sample view={sampleView(colour)} />
    <Sample view={SECOND_SAMPLE} />
  </ul>
)

export const Picks = ({ colour, onPick }) => {
  const held = colour || PICKS[0]
  return (
    <div className="ws-picks" role="group" aria-label="Redraw the samples in a colour">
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
    <p className="ws-sr" role="status">Loading your projects</p>
    <ul className="ws-covers" aria-hidden="true">
      {[0, 1, 2, 3].map((i) => <li key={i} className="ws-cover ws-wait"><div /><i /></li>)}
    </ul>
  </>
)

export function Failed({ onRetry, refused }) {
  const { busy, tries, run } = useTryAgain(onRetry)
  return (
    <div className="ws-fail" role="alert">
      <h3>Your projects didn’t load</h3>
      <p key={tries}>Your tools still work. {refused ? 'Signing out and back in usually clears it.' : 'Check your connection, then try again.'}</p>
      <button type="button" className="ws-btn ws-solid" aria-disabled={busy || undefined} onClick={run}>{busy ? 'Trying…' : 'Try again'}</button>
    </div>
  )
}

/** Where an export's row goes: its project when the page holds it, else the tool that made it. */
function exportHref(entry, projects) {
  if (entry.projectId && projects.some((p) => p.id === entry.projectId)) return `/projects/${encodeURIComponent(entry.projectId)}`
  try { return toolRoute(entry.tool) || '/tools' } catch { return '/tools' }
}

/** One on a phone, so New project is on the first screen. */
export const exportCap = (wide) => (wide ? 5 : 1)

export function Exports({ list, projects }) {
  return (
    <ul className="ws-files">
      {list.map((entry) => {
        const tool = PAGE_TOOLS.find((t) => t.id === entry.tool)
        const name = tool?.name || entry.toolLabel || entry.format
        const size = formatBytes(entry.bytes)?.replace('.0 ', ' ')
        const when = ago(new Date(entry.at).toISOString())
        const type = String(entry.filename || '').match(/\.(\w{1,5})$/)?.[1] || entry.format
        return (
          <li className="ws-row" key={entry.id}>
            <Link to={exportHref(entry, projects)}>
              <span className="ws-pic ws-type" aria-hidden="true">{type}</span>
              <span className="ws-tx"><span className="ws-nm">{entry.filename}</span><small>{[name, size].filter(Boolean).join(', ')}<span className="ws-when">{when && `, ${when}`}</span></small></span>
              <time>{when}</time>
              <span className="ws-btn ws-again pnav-ring">{`Open in ${tool?.short || 'tool'}`}</span>
            </Link>
          </li>
        )
      })}
    </ul>
  )
}

export function Grid({ projects, wide, editing, menuFor, ...card }) {
  const list = useRef(null)
  const [everything, setEverything] = useState(false)
  // Full rows at every width, so the end never looks like the last project.
  const cap = wide ? 12 : 8
  const shown = everything || projects.length <= cap ? projects : projects.slice(0, cap)
  const showAll = () => {
    flushSync(() => setEverything(true))
    list.current.children[cap]?.querySelector('a')?.focus({ preventScroll: true })
  }
  return (
    <>
      <ul ref={list} className="ws-covers">
        {shown.map((p) => <ProjectCard key={p.id} project={p} editing={editing === p.id} menuOpen={menuFor === p.id} {...card} />)}
      </ul>
      {shown.length < projects.length && <button type="button" className="ws-btn ws-rest pnav-ring" onClick={showAll}>{`Show all ${projects.length} projects`}</button>}
    </>
  )
}
