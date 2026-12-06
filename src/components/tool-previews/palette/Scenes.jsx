import { pvVars } from '../../../utils/palettePreviewRoles.js'
import { PREVIEW_ASSETS } from '../../../data/previewAssets.js'
import PreviewImage from '../../palette/PreviewImage.jsx'
import Recolour from '../../palette/Recolour.jsx'
import './preview.css'

export default function PaletteScene({ use, model }) {
  const { roles, labels, productRole, formState } = model
  return <div className={`tap-palette tap-palette-${use.id}`} style={pvVars(roles)} data-mode={roles.mode} role="img" aria-label={`${use.label} using current palette, ${roles.mode}`}>
    {use.id === 'hero' && <><header><strong>Harbour journal</strong><span>Stories / Places / About</span></header><div className="tap-palette-editorial"><div><h3>A closer look at the harbour</h3><p>Follow the shoreline, watch the boats and find a place to pause.</p><span className="tap-palette-cta">Read the article</span></div><PreviewImage asset={PREVIEW_ASSETS['ferry-morning']} sizes="760px" eager /></div><footer className="tap-palette-harbour-foot"><span>Explore the shoreline</span><span>Read the harbour guide</span></footer></>}
    {use.id === 'product' && <><header><strong>Orra Workroom</strong><span>Clothing / Materials / Care</span></header><div className="tap-palette-product"><Recolour asset={PREVIEW_ASSETS['overshirt-front']} color={roles[productRole]} role={productRole} sizes="660px" eager /><div><h3>The overshirt</h3><p>A closer look at the shape, colour and finishing details.</p><p>Colour: {labels[productRole]}<br />{roles[productRole]}</p><span className="tap-palette-colour" style={{ background: roles[productRole] }} /><span className="tap-palette-cta">View garment details</span><h4>Care for your garment</h4><p>Read the care label before washing.</p></div></div></>}
    {use.id === 'app' && <><header><strong>Pickup details</strong></header><div className="tap-palette-body"><h3>Choose a pickup address</h3><p>Enter the address where your items will be collected.</p><p className="tap-palette-label">Street address</p><span className="tap-palette-field" data-focus={formState === 'focus'}>Enter street address</span><p className="tap-palette-label">Delivery instructions</p><span className="tap-palette-field">Add access details</span><p><span className="tap-palette-check" data-selected={formState === 'selected'}>{formState === 'selected' ? 'Selected' : 'Not selected'}</span> Save this address</p><span className="tap-palette-cta">Save changes</span></div></>}
    {use.id === 'email' && <><header><strong>Delivery details</strong></header><div className="tap-palette-body"><h3>Check your delivery details</h3><p>Before continuing, review your pickup address and add any access instructions.</p><hr /><h4>Need to make a change?</h4><p>You can edit the address and instructions together.</p><span className="tap-palette-cta">Edit delivery details</span><p>Keep your details up to date so they are ready when you need them.</p></div></>}
  </div>
}
