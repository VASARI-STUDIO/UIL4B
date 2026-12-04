import Menu from './Menu'
import SemIcon from './SemIcon'
import { SCENES } from './config'

const MODES = [['light', 'Light', 'sun'], ['dark', 'Dark', 'moon']]
const INLINE = ['orders', 'checkout']

// The bar above the stage: the four scenes, then Light and Dark. Wide, everything shows
// inline. On a phone it is Orders, Checkout, More, and a 48px sun or moon toggle;
// the rest (Status page, States and the two modes) sit in More. It never wraps.
// `children` is the slot after the mode control, where See as lands.
export default function StageBar({ scene, onScene, mode, onMode, phone, children }) {
  if (phone) {
    const more = SCENES.filter((s) => !INLINE.includes(s.id))
    const moreOn = more.some((s) => s.id === scene)
    const next = mode === 'dark' ? 'light' : 'dark'
    return (
      <div className="stc-bar is-phone">
        {SCENES.filter((s) => INLINE.includes(s.id)).map((s) => (
          <button key={s.id} type="button" className="stc-seg-btn" aria-pressed={scene === s.id} onClick={() => onScene(s.id)}>{s.label}</button>
        ))}
        <Menu
          label="More" align="end"
          groups={[
            { head: 'Scene', items: more.map((s) => ({ label: s.label, pressed: scene === s.id, onSelect: () => onScene(s.id) })) },
            { head: 'Preview', items: MODES.map(([id, label]) => ({ label, pressed: mode === id, onSelect: () => onMode(id) })) },
          ]}
          trigger={(p) => (
            <button type="button" className={`stc-seg-btn stc-bar-more${moreOn ? ' is-on' : ''}`} {...p}>
              More<span className="stc-sr">{moreOn ? `, ${more.find((s) => s.id === scene).label} selected` : ''}</span>
              <SemIcon name="caret" size={14} />
            </button>
          )}
        />
        <button type="button" className="stc-seg-btn stc-bar-mode" aria-label={`Preview in ${next} mode`} onClick={() => onMode(next)}>
          <SemIcon name={mode === 'dark' ? 'moon' : 'sun'} size={18} />
        </button>
      </div>
    )
  }
  return (
    <div className="stc-bar">
      <div className="stc-seg" role="group" aria-label="Scene">
        {SCENES.map((s) => (
          <button key={s.id} type="button" className="stc-seg-btn" aria-pressed={scene === s.id} onClick={() => onScene(s.id)}>{s.label}</button>
        ))}
      </div>
      <div className="stc-seg" role="group" aria-label="Preview mode">
        {MODES.map(([id, label, icon]) => (
          <button key={id} type="button" className="stc-seg-btn" aria-pressed={mode === id} onClick={() => onMode(id)}>
            <SemIcon name={icon} size={16} />{label}
          </button>
        ))}
      </div>
      {children}
    </div>
  )
}
