import React, { useId, useRef, useState } from 'react'
import SceneFrame from './SceneFrame.jsx'
import UsesList from './UsesList.jsx'
import ExportFooter from './ExportFooter.jsx'
import '../../styles/tool-previews/shared.css'

export default function ToolPreview({ toolId, uses, activeUseId, onUseChange, model, renderScene, action }) {
  const [phoneList, setPhoneList] = useState(true)
  const root = useRef(null)
  const heading = useRef(null)
  const headingId = useId()
  if (!Array.isArray(uses) || uses.length < 3 || uses.length > 6 ||
      new Set(uses.map((use) => use.id)).size !== uses.length) {
    throw new TypeError('ToolPreview needs 3 to 6 uses with unique ids.')
  }
  const activeUse = uses.find((use) => use.id === activeUseId)
  if (!activeUse) throw new TypeError('ToolPreview needs an active use from uses.')
  const viewport = typeof activeUse.viewport === 'function' ? activeUse.viewport(model) : activeUse.viewport
  function selectUse(id) {
    onUseChange(id)
    setPhoneList(false)
    if (window.matchMedia('(max-width: 767px)').matches) {
      requestAnimationFrame(() => heading.current?.focus())
    }
  }
  function backToUses() {
    setPhoneList(true)
    requestAnimationFrame(() => {
      const buttons = root.current?.querySelectorAll('[data-use-id]') || []
      Array.from(buttons).find((button) => button.dataset.useId === activeUseId)?.focus()
    })
  }
  return (
    <section ref={root} className="tp-shell" data-tool-id={toolId} data-phone-list={phoneList}
      aria-label="Tool preview">
      <UsesList uses={uses} activeUseId={activeUseId} onUseChange={selectUse} />
      <div className="tp-content" aria-labelledby={headingId}>
        <div className="tp-heading-row">
          <button type="button" className="tl-btn tp-button tp-back" onClick={backToUses}>Back to uses</button>
          <h2 ref={heading} tabIndex={-1} id={headingId}>{activeUse.label}</h2>
        </div>
        <SceneFrame viewport={viewport} label={activeUse.label} caption={activeUse.caption}
          loading={activeUse.loading} error={activeUse.error} attribution={activeUse.attribution}
          overlay={activeUse.overlay}>
          {renderScene(activeUse, model)}
        </SceneFrame>
        <ExportFooter action={action} contextKey={`${toolId}:${activeUse.id}:${activeUse.exportId}`} />
      </div>
    </section>
  )
}
