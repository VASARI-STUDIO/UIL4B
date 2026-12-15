import React from 'react'
import '../../styles/tool-previews/shared.css'

export default function UsesList({ uses, activeUseId, onUseChange, label = 'Preview uses' }) {
  return (
    <nav className="tp-uses" aria-label={label}>
      {uses.map((use) => (
        <button type="button" className="tp-use" key={use.id} data-use-id={use.id}
          aria-current={use.id === activeUseId ? 'true' : undefined}
          onClick={() => onUseChange(use.id)}>
          {use.label}
        </button>
      ))}
    </nav>
  )
}
