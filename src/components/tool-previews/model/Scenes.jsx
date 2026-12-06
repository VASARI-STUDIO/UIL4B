import { useRef, useState } from 'react'
import UsesList from '../UsesList'
import SceneFrame from '../SceneFrame'
import ExportFooter from '../ExportFooter'
import '../../../styles/tool-previews/shared.css'

// Independent shared pieces allow the two supported destinations for point clouds.
// Children retain the same position and identity when the destination changes.
export default function ModelPreview({ uses, activeUse, onUseChange, action, children, dimensions }) {
  const [phoneList, setPhoneList] = useState(true)
  const root = useRef(null)
  const heading = useRef(null)
  const select = id => {
    onUseChange(id)
    setPhoneList(false)
    if (window.matchMedia('(max-width: 767px)').matches) requestAnimationFrame(() => heading.current?.focus())
  }
  return <div ref={root} className="tp-shell mp-host" data-tool-id="model" data-phone-list={phoneList}>
    <UsesList uses={uses} activeUseId={activeUse.id} onUseChange={select} />
    <div className="tp-content">
      <div className="tp-heading-row"><button type="button" className="tl-btn tp-button tp-back" onClick={() => {
        setPhoneList(true)
        requestAnimationFrame(() => root.current?.querySelector(`[data-use-id="${activeUse.id}"]`)?.focus())
      }}>Back to uses</button><h2 ref={heading} tabIndex={-1}>{activeUse.label}</h2></div>
      <SceneFrame viewport={activeUse.viewport} label={activeUse.label} caption={activeUse.caption}>{children}</SceneFrame>
      {dimensions && <p className="mp-dimensions">Bounding extent: {dimensions}</p>}
      <ExportFooter action={action} contextKey={`model:${activeUse.id}`} />
    </div>
  </div>
}
