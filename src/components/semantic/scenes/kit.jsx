// Pieces the scenes share: the role glyph, the badge and the legend row. Colours
// reach the scenes as custom properties on the frame (`--w-success`, `--ic-error`
// and so on, set by Stage from stateTokens); a `.r-<role>` class aliases one role's
// set to `--w`, `--t`, `--ic`, `--b` and `--k`.
import SemIcon, { ROLE_GLYPH } from '../SemIcon'
import { ROLE_IDS, STATE_META, rr } from '../config'

export const RoleGlyph = ({ role, size = 16, stroke = 1.75 }) => (
  <span className="sc-ri"><SemIcon name={ROLE_GLYPH[role]} size={size} stroke={stroke} /></span>
)

export const Badge = ({ role, children }) => (
  <span className={`sc-bdg r-${role}`}><i />{children}</span>
)

/** `5.2:1` read aloud as "5.2 to 1". */
export const said = (ratio) => rr(ratio).replace(':1', ' to 1')

// The legend row: every role the scene paints, its swatch, and the step and ratio the
// scene used for its text and its icons and borders. `info` is built in Stage.
export function Legend({ info, className = '' }) {
  return (
    <ul className={`sc-key ${className}`} aria-hidden="true">
      {ROLE_IDS.map((role) => info[role] && (
        <li key={role} className={`r-${role}`}>
          <i />
          <b>{STATE_META[role].label}</b>
          <span><span>text {info[role].textStep} {rr(info[role].text)}</span> <span>· icon {info[role].iconStep} {rr(info[role].icon)}</span></span>
        </li>
      ))}
    </ul>
  )
}
