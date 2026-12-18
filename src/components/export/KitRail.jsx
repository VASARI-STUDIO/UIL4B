import { KIT_MENU, KIT_SHAPES, KIT_SWITCHES, samplePageUrl } from '../../config/exportKitMenu'
import { ContentFields } from './ExportSteps'
import { FREE_KIT } from '../../data/exportThemes'

// The choices of the Export menu: the four kits (2 x 2), the shape, the file, and the quiet way to the other files. All of them are
// plain buttons that say what they are; the menu holds the state.

export const ProTag = () => (
  <span className="xk-tag">
    <svg width="12" height="12" viewBox="0 0 16 16" aria-hidden="true"><rect x="3" y="7" width="10" height="7" rx="1.5" fill="currentColor" /><path d="M5.5 7V5a2.5 2.5 0 0 1 5 0v2" stroke="currentColor" strokeWidth="1.5" fill="none" /></svg>
    Pro
  </span>
)

// Shape tiles. Custom size and A4 wide are not launched (KIT_SWITCHES), so they are not drawn at all.
const SHAPE_TILES = [
  { id: '16x9', text: '16:9', box: [34, 19] },
  { id: 'a4-portrait', text: 'A4 tall', box: [20, 28] },
  { id: 'web', text: 'Web', box: [30, 22], web: true },
]

export const tileList = () => SHAPE_TILES.filter((t) => (t.id !== 'a4-landscape' || KIT_SWITCHES.a4Landscape))

export function KitCards({ kitId, onKit, isPro, loading }) {
  if (loading) {
    return (
      <div className="xk-grid" aria-busy="true">
        {KIT_MENU.map((k) => <span key={k.id} className="xk-card xk-sk"><span className="xk-im" /><span className="xk-nm" /></span>)}
      </div>
    )
  }
  return (
    <div className="xk-grid" role="group" aria-label="Kit">
      {KIT_MENU.map((k) => (
        <button key={k.id} type="button" className="xk-card" aria-pressed={k.id === kitId} onClick={() => onKit(k.id)}>
          <span className="xk-im">
            {[k.sample.lead, ...k.sample.three].map((n, i) => (
              <img key={n} alt="" decoding="async" loading={i ? 'lazy' : 'eager'} src={samplePageUrl(k, '16x9', n)} />
            ))}
          </span>
          <span className="xk-nm">{k.name}{!isPro && (k.id === FREE_KIT ? <span className="xk-tag xk-free">Free</span> : <ProTag />)}</span>
        </button>
      ))}
    </div>
  )
}

const Seg = ({ label, items, value, onPick }) => (
  <div className="xk-seg" role="group" aria-label={label}>
    {items.map(([id, text]) => <button key={id} type="button" aria-pressed={id === value} onClick={() => onPick(id)}>{text}</button>)}
  </div>
)

export default function KitRail({ kitId, onKit, isPro, loading, shape, setShape, web, file, setFile, onEdit, onEditIntent, phone, edit, checking, onBack, name, project, onRenameState }) {
  if (edit) {
    return (
      <div className="xk-opt xk-ed">
        {!phone && (
          <div className="xk-back">
            <button type="button" className="xk-ib" aria-label="Back to export options" onClick={onBack}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m15 6-6 6 6 6" /></svg>
            </button>
            <h3 id="xk-edit-h" tabIndex={-1}>Edit content</h3>
          </div>
        )}
        <div className="xk-fields">
          <ContentFields name={name} project={project} onRenameState={onRenameState} />
          <p className="xd-note">Pages you haven’t filled in are left out.</p>
        </div>
      </div>
    )
  }
  const current = web ? 'web' : shape
  return (
    <div className="xk-opt">
      <div className="xk-c1"><KitCards kitId={kitId} onKit={onKit} isPro={isPro} loading={loading} /></div>
      <div className="xk-c2">
        <div>
          <div className="xk-lb"><span>Shape</span></div>
          <div className="xk-tiles" role="group" aria-label="Shape" style={{ '--tiles': tileList().length }}>
            {tileList().map((t) => (
              <button key={t.id} type="button" className="xk-tile" aria-pressed={t.id === current} onClick={() => setShape(t.id)}>
                <i><span style={{ width: t.box[0], height: t.box[1], borderTopWidth: t.web ? 6 : undefined }} /></i>{t.text}
              </button>
            ))}
          </div>
        </div>
        {!web && (
          <div className="xk-two">
            <div><div className="xk-lb"><span>File</span></div><Seg label="File" value={file} onPick={setFile} items={[['PDF', 'PDF'], ['PNG', 'PNG']]} /></div>
          </div>
        )}
        {!checking && (
          <button type="button" className="xk-edit" onClick={onEdit} onPointerEnter={onEditIntent} onFocus={onEditIntent}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16z" /></svg>Edit words and pages
          </button>
        )}
      </div>
    </div>
  )
}

export { KIT_SHAPES }
