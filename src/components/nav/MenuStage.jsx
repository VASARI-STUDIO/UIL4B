import { Link } from 'react-router-dom'
import { useAuth } from '../../contexts/AuthContext'
import { useWorkspace } from '../../contexts/WorkspaceContext'
import { TOOLS } from '../../data/tools'

// The phone sheet's pinned row: a signed-in visitor's pins, or nothing.
// (The desktop panel has no stage; see MenuIndex.)
export function MenuPins({ onPick }) {
  const { user } = useAuth()
  const { pinned } = useWorkspace()
  const pins = user ? pinned.map((id) => TOOLS.find((tool) => tool.id === id)).filter(Boolean) : []
  if (!pins.length) return null
  return <><p className="mx-sh-lab">Pinned</p><div className="mx-sh-pins rail-overflow">{pins.map((tool) => <Link key={tool.id} to={tool.path} onClick={onPick}>{tool.label}</Link>)}</div></>
}
