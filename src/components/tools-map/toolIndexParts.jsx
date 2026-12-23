import { Link } from 'react-router-dom'
import ToolArt from '../spectrum/ToolArt'
import { route } from '../spectrum/spectrumFacts'
import { describeTool } from './toolIndexHooks'

// The row and the preview frame that the home tool index and the /tools map share. Each caller passes
// its own class prefix (`cx`: "hti" on Home, "tm" on /tools) so the two keep their own sheets and the
// markup, ids and behaviour stay one piece of code. The plates are inline SVG (ToolArt), so no network.

// `brief` is a few words a narrow tile shows in place of the description, which is still the link's spoken one.
export function ToolRow({ tool, cx, thumb = true, brief, onIntent, onOpen }) {
  return (
    <Link
      className={`${cx}-row`}
      to={route(tool.id)}
      data-tool-row={tool.id}
      aria-describedby={`${cx}-d-${tool.id}`}
      onPointerEnter={onIntent ? () => onIntent(tool.id) : undefined}
      onFocus={onIntent ? () => onIntent(tool.id) : undefined}
      onClick={onOpen ? () => onOpen(tool.id) : undefined}
    >
      {thumb && <span className={`${cx}-thumb`}><ToolArt id={tool.id} size="thumb" /></span>}
      <span className={`${cx}-text`}>
        <b className={`${cx}-name`}>{tool.label}</b>
        <span className={`${cx}-desc`} id={`${cx}-d-${tool.id}`}>{describeTool(tool.id)}</span>
        {brief && <span className={`${cx}-brief`} aria-hidden="true">{brief}</span>}
      </span>
      <svg className={`${cx}-go`} aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M7 17L17 7M8 7h9v9" /></svg>
    </Link>
  )
}

export function PreviewFrame({ tools, focused, cx }) {
  return (
    <div className={`${cx}-pv`} aria-hidden="true">
      <div className={`${cx}-frame`}>
        {tools.map((t) => (
          <div key={t.id} className={`${cx}-plate`} data-on={t.id === focused.id ? 'true' : 'false'}><ToolArt id={t.id} size="card" /></div>
        ))}
      </div>
      <p className={`${cx}-cap`}><b>{focused.label}</b><span className={`${cx}-route`}>{focused.route}</span></p>
    </div>
  )
}
