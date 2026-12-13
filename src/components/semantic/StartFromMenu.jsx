import Menu from './Menu'
import SemIcon from './SemIcon'
import { STATE_BUNDLES, ROLE_IDS, presetsFor } from './config'

// "Start from: Balanced": one menu in place of seven cards. Each entry shows the four
// role colours of that set at the current Base step, and its name.
export default function StartFromMenu({ activeBundle, infoHue, baseIdx, onPick }) {
  const name = activeBundle >= 0 ? STATE_BUNDLES[activeBundle].name : 'Custom'
  const dotsOf = (b) => ROLE_IDS.map((r) => {
    const sel = r === 'info' && infoHue === 'purple' ? b.purple : b.config[r]
    return presetsFor(r, infoHue)[sel].shades[baseIdx]
  })
  return (
    <Menu
      label="Start from"
      groups={[{ items: STATE_BUNDLES.map((b, i) => ({ label: b.name, dots: dotsOf(b), pressed: i === activeBundle, onSelect: () => onPick(i) })) }]}
      trigger={(p) => (
        <button type="button" className="stc-pill stc-start" {...p}>
          <span className="stc-pill-k">Start from:</span>
          <span className="stc-pill-v">{name}</span>
          <SemIcon name="caret" size={14} className="stc-pill-caret" />
        </button>
      )}
    />
  )
}
