import Menu from './Menu'
import SemIcon from './SemIcon'
import { SeeAsControl, VISIONS } from './SeeAs'
import { BothControl } from './BothThemes'
import { SCENES } from './config'

const MODES = [['light', 'Light', 'sun'], ['dark', 'Dark', 'moon']]
const INLINE = ['orders', 'checkout']

// The two Pro views, See as and Both themes. Wide, they follow the mode control as their own
// buttons; narrower they sit in More (on a phone, in the same sheet as the scenes). A Free
// viewer's rows try the view and raise the Pro popup; `pro` carries the state.
function proGroups(pro) {
  if (!pro.isPro) {
    return [{ head: 'Views', items: [
      { label: 'See as', hint: 'Pro', onSelect: () => pro.tryVision() },
      { label: 'Both themes', hint: 'Pro', onSelect: () => pro.tryBoth() },
    ] }]
  }
  return [
    { head: 'See as', items: VISIONS.map((v) => ({ label: v.label, pressed: pro.vision === v.id, onSelect: () => pro.onVision(v.id) })) },
    { head: 'Views', items: [{ label: 'Both themes', pressed: pro.both, onSelect: pro.onBoth }] },
  ]
}

// The bar above the stage: the four scenes, then Light and Dark, then the Pro views. Wide,
// everything shows inline. On a phone it is Orders, Checkout, More, and a 48px sun or moon
// toggle; the rest (Status page, States, the two modes and the Pro views) sit in More.
// It never wraps.
export default function StageBar({ scene, onScene, mode, onMode, phone, pro }) {
  const proOn = pro.vision !== 'typical' || pro.both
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
            { head: 'Preview', items: MODES.map(([id, label]) => ({ label, pressed: mode === id, disabled: pro.both, onSelect: () => onMode(id) })) },
            ...proGroups(pro),
          ]}
          trigger={(p) => (
            <button type="button" className={`stc-seg-btn stc-bar-more${moreOn || proOn ? ' is-on' : ''}`} {...p}>
              More<span className="stc-sr">{moreOn ? `, ${more.find((s) => s.id === scene).label} selected` : ''}</span>
              <SemIcon name="caret" size={14} />
            </button>
          )}
        />
        <button type="button" className="stc-seg-btn stc-bar-mode" aria-label={`Preview in ${next} mode`} disabled={pro.both} onClick={() => onMode(next)}>
          <SemIcon name={mode === 'dark' ? 'moon' : 'sun'} size={18} />
        </button>
      </div>
    )
  }
  // Below 1280px the Contrast pairs view moves into More, so the bar keeps room to spare
  // for a wider face; it stays reachable there by keyboard and touch.
  const tucked = pro.wide ? [] : SCENES.filter((s) => s.id === 'pairs')
  const shown = SCENES.filter((s) => !tucked.includes(s))
  const tuckedOn = tucked.some((s) => s.id === scene)
  const groups = [
    { head: 'Scene', items: tucked.map((s) => ({ label: s.label, pressed: scene === s.id, onSelect: () => onScene(s.id) })) },
    ...proGroups(pro),
  ]
  return (
    <div className="stc-bar">
      <div className="stc-seg" role="group" aria-label="Scene">
        {shown.map((s) => (
          <button key={s.id} type="button" className="stc-seg-btn" aria-pressed={scene === s.id} onClick={() => onScene(s.id)}>{s.label}</button>
        ))}
      </div>
      <div className="stc-seg" role="group" aria-label="Preview mode">
        {MODES.map(([id, label, icon]) => (
          <button key={id} type="button" className="stc-seg-btn" aria-pressed={mode === id} disabled={pro.both} onClick={() => onMode(id)}>
            <SemIcon name={icon} size={16} />{label}
          </button>
        ))}
      </div>
      {pro.wide ? (
        <div className="stc-seg">
          <SeeAsControl isPro={pro.isPro} vision={pro.vision} onPick={pro.onVision} onTry={pro.tryVision} />
          <BothControl isPro={pro.isPro} both={pro.both} onToggle={pro.onBoth} onTry={pro.tryBoth} />
        </div>
      ) : (
        <Menu
          label="More" align="end" groups={groups}
          trigger={(p) => (
            <button type="button" className={`stc-seg-btn stc-bar-more${proOn || tuckedOn ? ' is-on' : ''}`} {...p}>
              More<span className="stc-sr">{tuckedOn ? ', Contrast pairs selected' : ''}</span><SemIcon name="caret" size={14} />
            </button>
          )}
        />
      )}
    </div>
  )
}
