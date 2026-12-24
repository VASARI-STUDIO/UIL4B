import { stateTokens } from '../../utils/semanticRoleModel'
import SemIcon, { ROLE_GLYPH } from './SemIcon'
import { STATE_META } from './config'
import { DRAW_ORDER } from './ordersContent'

// What the Pro popup shows: the person's own four colours twice, before and after the view they tried.
// `sides` is two of { label, mode, filter }. `solid` draws the plain colours; without it, the tint and its text.
export default function RoleProof({ live, sides, solid = false }) {
  return (
    <div className="stc-proof" aria-hidden="true">
      {sides.map(({ label, mode, filter }) => {
        const tokens = stateTokens(live, mode)
        return (
          <div key={label} className="stc-proof-side">
            <p>{label}</p>
            <ul style={{ filter }}>
              {DRAW_ORDER.filter((r) => tokens[r]).map((r) => (
                <li key={r} style={solid
                  ? { background: tokens[r].rest.fill, color: tokens[r].rest.ink }
                  : { background: tokens[r].wash, color: tokens[r].text }}>
                  <SemIcon name={ROLE_GLYPH[r]} size={16} /><span>{STATE_META[r].label}</span>
                </li>
              ))}
            </ul>
          </div>
        )
      })}
    </div>
  )
}
