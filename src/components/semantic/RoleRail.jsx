import { useState } from 'react'
import RoleBlock from './RoleBlock'
import { ROLE_IDS } from './config'

// The four role blocks, in the order Success, Warning, Error, Information, under a
// read-only "Base step" line that jumps to the one control. Blocks are separated by
// hairlines, not boxed: the rail is not a card. On a phone each is an accordion row;
// a role that has something to fix starts open.
export default function RoleRail({ api, measured, compact, onCopy, baseStep, initialOpen = null }) {
  const [openRole, setOpenRole] = useState(initialOpen)
  const byRole = Object.fromEntries(measured.map((m) => [m.role, m]))
  const jump = () => {
    const el = document.getElementById('stc-base')
    // A phone has the one "Base" button; elsewhere the pressed segment of the control.
    ;(el?.matches('button') ? el : el?.querySelector('[aria-pressed="true"]'))?.focus()
  }
  return (
    <aside className="stc-rail" aria-label="Role colours">
      <div className="stc-rail-top">
        <h2 className="stc-h2">Roles</h2>
        <button type="button" className="stc-linkbtn" onClick={jump} aria-label={`Base step ${baseStep}. Change it`}>
          Base step <b>{baseStep}</b>
        </button>
      </div>
      {ROLE_IDS.map((role) => (
        <RoleBlock
          key={role} role={role} api={api} measured={byRole[role]} compact={compact} onCopy={onCopy}
          open={openRole === role}
          onToggle={() => setOpenRole((cur) => (cur === role ? '' : role))}
        />
      ))}
    </aside>
  )
}
