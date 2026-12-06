import { resolveScale } from './model.js'
import './preview.css'

export default function Scenes({ use, model }) {
  const { steps, missing } = resolveScale(model.steps, model.fluid, use.viewport.width)
  const base = steps.find(step => step.exp === 0)
  const h1 = steps.find(step => step.exp === 3) || base
  const h2 = steps.find(step => step.exp === 2) || base
  const caption = steps.find(step => step.exp === -1) || base
  const style = step => step ? {
    fontSize: `${step.previewPx}px`, lineHeight: step.lead, letterSpacing: `${step.track}em`, fontWeight: step.weight,
    fontFamily: step.role === 'heading' ? model.headingStack : model.bodyStack,
  } : {}
  return <article className={`tps-scene tps-scene--${use.id}`} style={style(base)}>
    <header style={style(caption)}>Kerbside / Pickup guide</header>
    <main>
      {missing.length > 0 && <p className="tps-notice">Missing steps: {missing.join(', ')}. Unavailable hierarchy roles use the base step here.</p>}
      {use.id === 'proof' ? <>
        <p className="tps-notice">Exact sizes at {use.viewport.width}px. Scroll to inspect all steps. No individual fitting.</p>
        {steps.map(step => <section key={step.exp} className="tps-proof-row">
          <p className="tps-numbers">{step.name}: {step.previewPx}px / mobile {step.mobilePx}px / desktop {step.px}px</p>
          <p style={style(step)}>{model.text.trim() || 'Choose a pickup address'}</p>
        </section>)}
      </> : <>
        <h1 style={style(h1)}>{model.text.trim() || 'Choose a pickup address'}</h1>
        <p>Enter the address where your parcel will be collected.</p>
        {use.id === 'app' ? <>
          <div className="tps-field">Pickup address<span>Street address</span></div>
          <div className="tps-field">Collection notes<span>Entrance or access instructions</span></div>
          <span className="tps-action">Save changes</span>
          <p style={style(caption)}>Check the collection address before continuing.</p>
        </> : <>
          <h2 style={style(h2)}>Prepare for collection</h2>
          <p>Pack the parcel securely. Make the delivery details easy to read and include a contact name.</p>
          <h2 style={style(h2)}>Add clear access notes</h2>
          <p>Describe the entrance and where to find the collection point. Include the building name if it helps identify the address.</p>
          <span className="tps-action">Edit pickup details</span>
          <p style={style(caption)}>Review the address and collection notes before saving.</p>
        </>}
      </>}
    </main>
  </article>
}
