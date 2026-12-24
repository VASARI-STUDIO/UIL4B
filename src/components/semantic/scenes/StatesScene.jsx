import { useState } from 'react'
import SemIcon from '../SemIcon'
import { STATE_META, rr } from '../config'
import { DRAW_ORDER } from '../ordersContent'
import { said } from '../../tool-previews/semantic/frame.js'
import { ROLE_GLYPH } from '../SemIcon'

const RoleGlyph = ({ role, size = 16, stroke = 1.75 }) => (
  <span className="sc-ri"><SemIcon name={ROLE_GLYPH[role]} size={size} stroke={stroke} /></span>
)

const KINDS = [['rest', 'Rest'], ['hover', 'Hover'], ['pressed', 'Pressed'], ['focus', 'Focus'], ['disabled', 'Disabled'], ['selected', 'Selected']]
const LIST = [['error', 'Road bike', 'Text not sent'], ['warning', 'Cargo bike', 'Part on order'], ['success', 'Gravel bike', 'Ready'], ['info', 'City bike', 'In progress']]

// One pinned state: a solid button (or, for Selected, a tag chip) drawn from the
// role's state tokens, with the ratio its label has on that fill under it. The cell
// is a named image so a screen reader hears "Success button, hover state, label 5.2
// to 1" and nothing in it is focusable.
function Cell({ role, kind, label, tk }) {
  const s = tk[role][kind]
  const name = `${STATE_META[role].label} ${kind === 'selected' ? 'tag' : 'button'}, ${label.toLowerCase()} state, ${kind === 'disabled' ? 'label exempt from the contrast minimum at' : 'label'} ${said(s.ratio)}`
  return (
    <div className={`sc-cell r-${role}`} role="img" aria-label={name}>
      <span className={`sc-sb is-${kind}`} data-role={role} aria-hidden="true">
        {kind === 'selected' && <SemIcon name="check" size={14} stroke={2.25} />}{kind === 'selected' ? 'Tag' : 'Button'}
      </span>
      <span className="sc-rt" aria-hidden="true">{rr(s.ratio)}{kind === 'disabled' ? ' exempt' : ''}</span>
    </div>
  )
}

// A live button per role: hover, press and Tab reach the real fill, ink and ring.
const Try = ({ role }) => (
  <button type="button" className={`sc-try r-${role}`} data-role={role} aria-label={`Try the ${STATE_META[role].label} button`}>Try it</button>
)

// Hover, pressed, focus, disabled and selected for every role. Wide frames draw a
// matrix and a short list; below 520 one role at a time as a grid of the six states.
export default function StatesScene({ tk }) {
  const [one, setOne] = useState('error')
  const roles = DRAW_ORDER.filter((r) => tk[r])
  const chosen = tk[one] ? one : roles[0]
  return (
    <div className="sc sc-states">
      <div className="sc-sm">
        <div className="sc-sm-row is-head" aria-hidden="true"><span />{KINDS.map(([k, l]) => <span key={k}>{l}</span>)}<span>Live</span></div>
        {roles.map((role) => (
          <div className="sc-sm-row" key={role}>
            <div className={`sc-sm-id r-${role}`}><b><RoleGlyph role={role} size={16} />{STATE_META[role].label}</b></div>
            {KINDS.map(([k, l]) => <Cell key={k} role={role} kind={k} label={l} tk={tk} />)}
            <div className="sc-cell sc-cell-live"><Try role={role} /><span className="sc-rt" aria-hidden="true">&nbsp;</span></div>
          </div>
        ))}
        <ul className="sc-sel-list" role="img" aria-label="Selected rows in a list, one each for Error, Warning, Success and Information">
          {LIST.filter((x) => tk[x[0]]).map((x) => (
            <li key={x[0]} className={`r-${x[0]}`} data-role={x[0]}><RoleGlyph role={x[0]} size={16} stroke={2} /><span>{x[1]}</span><b>{x[2]}</b></li>
          ))}
        </ul>
      </div>
      {chosen && (
        <div className="sc-one">
          <div className="sc-one-chips" role="group" aria-label="Role to inspect">
            {roles.map((role) => (
              <button key={role} type="button" className={`sc-chipbtn r-${role}`} aria-pressed={role === chosen} onClick={() => setOne(role)}>
                <RoleGlyph role={role} size={14} stroke={2} />{STATE_META[role].label}
              </button>
            ))}
          </div>
          <div className="sc-one-grid">
            {KINDS.map(([k, l]) => (
              <div key={k} className="sc-one-cell"><span className="sc-one-l" aria-hidden="true">{l}</span><Cell role={chosen} kind={k} label={l} tk={tk} /></div>
            ))}
          </div>
          <div className="sc-one-try"><span className="sc-one-l" aria-hidden="true">Live</span><Try role={chosen} /></div>
        </div>
      )}
    </div>
  )
}
