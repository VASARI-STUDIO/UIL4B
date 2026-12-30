import { useNavigate } from 'react-router-dom'
import { ToolBack } from './ToolLayout'
import ToolIcon from './ToolIcon'
import { GradientMenu } from './GradientToolbar'
import { requestFeedbackDialog } from '../../utils/errorReport'

const Svg = ({ size = 22, children }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6"
    strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{children}</svg>
)

const point = (angle, r) => {
  const a = (angle * Math.PI) / 180
  return `${(12 + Math.sin(a) * r).toFixed(2)} ${(12 - Math.cos(a) * r).toFixed(2)}`
}

/** The Shape button's picture: it changes with the type and turns with the angle. */
function TypeIcon({ type, angle }) {
  if (type === 'Mesh') return (
    <Svg><path d="M6.5 5.8 16.8 4.9M5.3 7.7l1.2 9M8.6 18.2l8-.9M18.7 7l-.3 8" /><circle cx="4.9" cy="5.9" r="1.9" /><circle cx="18.8" cy="4.9" r="1.9" />
      <circle cx="6.7" cy="18.6" r="1.9" /><circle cx="18.4" cy="17.1" r="1.9" /></Svg>
  )
  if (type === 'Radial') return <Svg><circle cx="12" cy="12" r="8.5" /><circle cx="12" cy="12" r="4.75" /><path d="M12 12h.01" strokeWidth="2.2" /></Svg>
  if (type === 'Conic') return (
    <Svg><circle cx="12" cy="12" r="8.5" />
      {[0.9, 0.5, 0.18].map((o, i) => (
        <path key={o} fill="currentColor" stroke="none" opacity={o}
          d={`M12 12L${point(angle + 240 - i * 120, 8.5)}A8.5 8.5 0 0 1 ${point(angle + 360 - i * 120, 8.5)}Z`} />
      ))}
    </Svg>
  )
  const [x, y] = point(angle, 4.6).split(' ')
  return <Svg><circle cx="12" cy="12" r="8.5" /><path d={`M12 12L${x} ${y}`} /><circle cx={x} cy={y} r="2" fill="currentColor" stroke="none" /></Svg>
}

/** The phone's top row: the name, Random with its settings, Undo, Preview, More. */
export function GradientPhoneTop({
  randomTitle, narrowed, onRandom, settingsOpen, onSettings, canBack, onBack, previewOpen, previewProps, onPreview,
  canForward, onForward, onPresets, onReverse, onCode, handlesHidden, onToggleHandles, onReset,
}) {
  const navigate = useNavigate()
  const more = [
    { label: 'Presets', glyph: 'presets', onSelect: onPresets },
    { label: 'Random settings', glyph: 'set', onSelect: onSettings },
    { label: 'Reverse', glyph: 'flip', onSelect: onReverse },
    { label: 'Redo', glyph: 'redo', onSelect: () => canForward && onForward() },
    { label: 'See the code', glyph: 'code', onSelect: onCode },
    { label: handlesHidden ? 'Show handles' : 'Hide handles', glyph: handlesHidden ? 'handles' : 'handlesoff', onSelect: onToggleHandles },
    { label: 'Reset to the start', glyph: 'reset', onSelect: onReset },
    { label: 'Send feedback', glyph: 'chat', line: true, onSelect: () => { if (requestFeedbackDialog()) navigate('/feedback') } },
  ]
  return (
    <div className="grd-pbar" role="toolbar" aria-label="Gradient">
      <span className="grd-pbar-back"><ToolBack text="Gradient" label="All tools" /></span>
      <h1 id="grd-title" className="sr-only">Gradient</h1>
      <span className="grd-pbar-gap" />
      <span className="grd-pbar-duo">
        <button type="button" className="grd-pbtn grd-random" onClick={onRandom} title={randomTitle}>
          <ToolIcon name="shuffle" size={20} /><span>Random</span>
        </button>
        <button type="button" className="grd-pbtn grd-pbtn--sq grd-pbar-tune" onClick={onSettings} data-opens="random"
          aria-label={`Random settings${narrowed ? ', on' : ''}`} aria-haspopup="dialog" aria-expanded={settingsOpen}>
          <ToolIcon name="caret-down" size={18} />{narrowed && <i className="grd-bar-dot" aria-hidden="true" />}
        </button>
      </span>
      <button type="button" className="grd-pbtn grd-pbtn--sq grd-back" onClick={canBack ? onBack : undefined}
        aria-disabled={!canBack || undefined} aria-label="Undo"><ToolIcon name="arrow-u-up-left" size={20} /></button>
      <button type="button" className="grd-pbtn grd-pbtn--sq grd-preview-btn" {...previewProps} onClick={onPreview}
        aria-haspopup="dialog" aria-expanded={previewOpen} aria-label="Preview"><ToolIcon name="eye" size={20} /></button>
      <GradientMenu cancel label="More" buttonClass="grd-pbtn grd-pbtn--sq grd-pbar-more" button={<ToolIcon name="dots-three" size={22} />} items={more} />
    </div>
  )
}

/** The phone's bottom row: Stops, the shape, Fill style, Save, Copy CSS. */
export function GradientPhoneDock({
  word, stopsRef, open, onStops, shapeRef, onShape, type, angle, fill, saveRef, saveOpen, onSave, copied, copyLabel, onCopy, onCopyKey,
}) {
  const turns = type === 'Linear' || type === 'Conic'
  return (
    <div className="grd-modes">
      <button ref={stopsRef} type="button" className="grd-m grd-sheet-pill" aria-haspopup="dialog" aria-expanded={open === 'stops'} onClick={onStops}>
        <Svg><rect x="2.75" y="4" width="18.5" height="7.5" rx="2" /><path d="M7.5 14 10 17v3H5v-3zM16.5 14 19 17v3h-5v-3z" /></Svg>
        <span>{word}</span>
      </button>
      <button ref={shapeRef} type="button" className="grd-m grd-m--shape" aria-haspopup="dialog" aria-expanded={open === 'shape'} onClick={onShape}
        aria-label={`Shape, ${type}${turns ? ` ${angle} degrees` : ''}`}>
        <span className="grd-m-ic"><TypeIcon type={type} angle={angle} /><ToolIcon name="caret-down" size={11} /></span>
        <span>{type}{turns && <span className="grd-m-deg"> {angle}°</span>}</span>
      </button>
      {fill}
      <button ref={saveRef} data-sav-opener="" type="button" className="grd-m grd-dock-save" aria-haspopup="dialog" aria-expanded={saveOpen} onClick={onSave} aria-label="Save or share">
        <ToolIcon name="bookmark-simple" size={22} /><span>Save</span>
      </button>
      <button type="button" className="tl-btn tl-btn--accent grd-dock-copy" onClick={onCopy} onKeyDown={onCopyKey}>{copied ? 'Copied' : `Copy ${copyLabel}`}</button>
    </div>
  )
}
