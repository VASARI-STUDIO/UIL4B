import { failingSizes, pickOutlineColour, textSizeClass } from '../../../utils/palettePairSizes.js'
import './preview.css'

export default function ContrastScene({ use, model, specimen }) {
  const { fg, bg, ratio, ratioText, highlight, paletteRoles, tests, passes } = model
  const failing = failingSizes(ratio)
  const mark = (size, weight = 400) => {
    const cls = size === 'ui' ? 'ui' : textSizeClass(size, weight)
    return { 'data-size': cls, 'data-hit': highlight === cls || (!highlight && failing.includes(cls)) ? 'on' : undefined,
      style: size === 'ui' ? undefined : { fontSize: size, fontWeight: weight } }
  }
  return <div role="group" aria-label={`${use.label}, ${fg} on ${bg}, ${ratioText} to 1`} className={`tap-contrast tap-contrast-${use.scene}`} style={{ color: fg, background: bg, '--tap-outline': pickOutlineColour(bg, fg) }}>
    {use.id === 'specimen' ? <><div className="tap-contrast-specimen">{specimen}</div><ul className="tap-contrast-results">{tests.map(t => <li key={t.label}>{t.label}: {passes(t.min) ? 'Pass' : 'Fail'} ({t.min}:1)</li>)}</ul></> : <>
      <header style={paletteRoles ? { color: paletteRoles.text, background: paletteRoles.surface } : undefined}><strong>Pickup guide</strong><span>Details / Help</span></header>
      <div className="tap-contrast-body">
        {use.id === 'interface' ? <><h3 {...mark(32, 600)}>Settings</h3><p {...mark(16)}>Choose how you keep your pickup details.</p><p {...mark(16, 600)}>Street address</p><div className="tap-contrast-field" {...mark('ui')}><span {...mark(16)}>Enter street address</span></div><p {...mark(16, 600)}>Access instructions</p><div className="tap-contrast-field tap-contrast-focus" {...mark('ui')}><span {...mark(16)}>Add access details</span></div><p {...mark(16)}>Review these details before continuing.</p><span className="tap-contrast-button" {...mark('ui')}><span {...mark(16, 600)}>Save changes</span></span></> : <><h3 {...mark(use.id === 'landing' ? 72 : 48, 600)}>Make room for your next pickup</h3><p {...mark(20)}>A practical guide to preparing your items and checking the details.</p>{use.id === 'article' && <><h4 {...mark(28, 600)}>Choose an accessible address</h4><p {...mark(18)}>Check the street address and describe how to reach the entrance. Add any access instructions to your delivery details.</p><h4 {...mark(28, 600)}>Prepare your items</h4><p {...mark(18)}>Keep the path clear and group your items together. Review the collection instructions before you continue.</p><h4 {...mark(28, 600)}>Keep your details together</h4><p {...mark(18)}>Save the address with your access notes so you can review them in one place.</p></>}<span className="tap-contrast-button" {...mark('ui')}><span {...mark(16, 600)}>Read the guide</span></span></>}
      </div>
    </>}
    <p className="tap-contrast-ratio">{ratioText}:1</p>
  </div>
}
