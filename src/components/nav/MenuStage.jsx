import { Link } from 'react-router-dom'
import { useAuth } from '../../contexts/AuthContext'
import { useWorkspace } from '../../contexts/WorkspaceContext'
import { TOOLS } from '../../data/tools'

// The phone sheet's pinned row: a signed-in visitor's pins, or three tools to
// start with. (The desktop panel has no stage; see MenuIndex.)
export function MenuPins({ onPick }) {
  const { user } = useAuth()
  const { pinned } = useWorkspace()
  const starters = ['/create/palette', '/create/contrast', '/create/file-converter'].map((path) => TOOLS.find((tool) => tool.path === path)).filter(Boolean)
  const pins = user ? pinned.map((id) => TOOLS.find((tool) => tool.id === id)).filter(Boolean) : starters
  const title = user ? 'Pinned' : 'Three to try first'
  return <><p className="mx-sh-lab">{title}</p><div className="mx-sh-pins rail-overflow">{pins.map((tool) => <Link key={tool.id} to={tool.path} onClick={onPick}>{tool.label}</Link>)}{!pins.length && <span>Star a tool to pin it here.</span>}</div></>
}
