import { useState } from 'react'
import { KIT_MENU, samplePageUrl } from '../../config/exportKitMenu'
import { ContentFields } from './ExportSteps'
import SamplePicture from './SamplePicture'
import { FREE_KIT } from '../../data/exportThemes'

// The choices of the Export menu: the file, its shape, Edit content and the four kits. All of them are plain buttons that say what
// they are; the menu holds the state. Below 1024px the kits come first and the file is one switch; on a computer the file is drawn tiles.
// On a phone the shape sits on the file's line, and Edit content beside the main button (ExportKitMenu), so the pages keep half the screen.

const Icon = ({ d, size = 16 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>
)
export const PEN = 'M4 20h4L19 9l-4-4L4 16z'

const ProTag = () => (
  <span className="xk-tag">
    <svg width="12" height="12" viewBox="0 0 16 16" aria-hidden="true"><rect x="3" y="7" width="10" height="7" rx="1.5" fill="currentColor" /><path d="M5.5 7V5a2.5 2.5 0 0 1 5 0v2" stroke="currentColor" strokeWidth="1.5" fill="none" /></svg>
    <span className="xk-tag-t">Pro</span>
  </span>
)

// The three files: what is picked, its name, what it is for, and its small drawing.
export const KIT_FILES = [
  { id: 'PDF', name: 'Book', use: 'PDF to send or print', draw: 'M12 6c-2-1.5-5-2-9-2v14c4 0 7 .5 9 2 2-1.5 5-2 9-2V4c-4 0-7 .5-9 2zM12 6v14' },
  { id: 'PNG', name: 'Page images', use: 'PNGs for slides and posts', draw: 'M7 4h14v10H7zM17 14v6H3V10h4' },
  { id: 'web', name: 'Website', use: 'A web page and its fonts, in a zip', draw: 'M3 4.5h18v15H3zM3 9h18' },
]

export function KitCards({ kitId, onKit, isPro, loading, edited = [], offline, tries, shape }) {
  // The kit the person has just picked: its outline turns once. The one already picked on opening stays still.
  const [fresh, setFresh] = useState('')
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
        <button key={k.id} type="button" className="xk-card" aria-pressed={k.id === kitId} data-fresh={fresh === k.id ? '' : undefined} onClick={() => { setFresh(k.id); onKit(k.id) }}>
          <span className="xk-ring">
            <span className="xk-im">
              {[k.sample.lead, ...k.sample.three].map((n, i) => (
                <SamplePicture key={`${n}${tries}`} box offline={offline} ask={kitId + shape} loading={i ? 'lazy' : 'eager'} src={samplePageUrl(k, '16x9', n)} />
              ))}
              {edited.includes(k.id) && <span className="xk-em xk-em-card">Edited</span>}
            </span>
          </span>
          <span className="xk-nm">
            <span>{k.id === kitId && <Icon d="M4 12.5l5 5L20 7" size={14} />}{k.name}</span>
            {!isPro && (k.id === FREE_KIT ? <span className="xk-tag xk-free">Free</span> : <ProTag />)}
          </span>
        </button>
      ))}
    </div>
  )
}

const Seg = ({ label, items, value, onPick, className = '' }) => (
  <div className={`xk-seg ${className}`} role="group" aria-label={label}>
    {items.map(([id, text]) => <button key={id} type="button" aria-pressed={id === value} onClick={() => onPick(id)}>{text}</button>)}
  </div>
)

export default function KitRail({ kitId, onKit, isPro, loading, shape, setShape, file, setFile, device, setDevice, desk, phone, onEdit, edit, onBack, name, project, onRenameState, onEditKit, onEditIntent, edited, note, offline, tries }) {
  if (edit) {
    return (
      <div className="xk-opt xk-ed">
        {desk && (
          <div className="xk-back">
            <button type="button" className="xk-ib" aria-label="Back to export options" onClick={onBack}><Icon d="m15 6-6 6 6 6" /></button>
            <h3 id="xk-edit-h" tabIndex={-1}>Edit content</h3>
          </div>
        )}
        <div className="xk-fields">
          {/* A phone has one Edit button, so the kit's own words and pages open from here. */}
          {phone && !loading && <button type="button" className="xk-edit xk-edit-kit ui-pill-out" onClick={onEditKit} onPointerEnter={onEditIntent} onFocus={onEditIntent}><Icon d={PEN} />Edit words and pages</button>}
          <ContentFields name={name} project={project} onRenameState={onRenameState} note={note} />
          <p className="xd-note">Pages you haven’t filled in are left out.</p>
        </div>
      </div>
    )
  }
  const web = file === 'web'
  const picked = KIT_FILES.find((f) => f.id === file) || KIT_FILES[0]
  const kits = (
    <div className="xk-kits" key="kits">
      <h3 className="xk-lb xk-lb--kit">Kit <span>shown in our brand</span></h3>
      <KitCards kitId={kitId} onKit={onKit} isPro={isPro} loading={loading} edited={edited} offline={offline} tries={tries} shape={shape} />
    </div>
  )
  const files = (
    <div className="xk-files" key="files">
      {desk ? (
        <>
          <h3 className="xk-lb">File <span>{picked.use}</span></h3>
          <div className="xk-tiles" role="group" aria-label="File">
            {KIT_FILES.map((f) => (
              <button key={f.id} type="button" className="xk-tile" aria-pressed={f.id === file} onClick={() => setFile(f.id)}><Icon d={f.draw} size={26} />{f.name}</button>
            ))}
          </div>
        </>
      ) : <Seg label="File" className="xk-big" value={file} onPick={setFile} items={KIT_FILES.map((f) => [f.id, f.id === 'PNG' ? <><span className="xk-wide">Page images</span><span className="xk-slim" aria-hidden="true">Images</span></> : f.name])} />}
      <div className="xk-two">
        {web
          ? <Seg label="Screen" value={device} onPick={setDevice} items={[['desk', 'Desktop'], ['mob', 'Phone']]} />
          : <Seg label="Shape" value={shape} onPick={setShape} items={[['16x9', <><i aria-hidden="true" />Wide</>], ['a4-portrait', <><i className="tall" aria-hidden="true" />A4</>]]} />}
      </div>
      {!phone && !loading && (
        <div className="xk-edits">
          <button type="button" className="xk-edit ui-pill-out" onClick={onEdit}><Icon d={PEN} />Edit content</button>
          <button type="button" className="xk-edit xk-edit-kit ui-pill-out" onClick={onEditKit} onPointerEnter={onEditIntent} onFocus={onEditIntent}><Icon d={PEN} />Edit words and pages</button>
        </div>
      )}
    </div>
  )
  // The reading order matches the screen.
  return <div className="xk-opt">{desk ? [files, kits] : [kits, files]}</div>
}
