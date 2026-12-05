import { USES, USE_ORDER } from '../../utils/gradientCapabilities.js'
import { Icon } from './Icons.jsx'
import { paintStyle } from './paint.js'

// The phone's first screen: where the gradient is going, one 64px row per use. A row
// opens the editor for that use. `current` is the use the person chose before (none on a
// first visit), shown with a bold name and aria-current.
export const ListScreen = ({ current, stateFor, onPick, headingRef }) => <main className="gu-list-screen">
  <h1 ref={headingRef} tabIndex={-1}>Where is this gradient going?</h1>
  <div className="gu-lrows">
    {USE_ORDER.map((u) => <button
      key={u}
      type="button"
      className="gu-lrow"
      aria-current={u === current ? 'true' : 'false'}
      onClick={() => onPick(u)}
    >
      <span className="gu-th" style={paintStyle(stateFor(u), u)} aria-hidden="true" />
      <span className="gu-tx"><b>{USES[u].name}</b><span>{USES[u].blurb}</span></span>
      <Icon name="chev" />
    </button>)}
  </div>
</main>
