import { iconPreviewSvg } from './exports.js'
import './preview.css'

export default function Scenes({ use, model }) {
  const src = `data:image/svg+xml;utf8,${encodeURIComponent(iconPreviewSvg(model.svg, model.ink))}`
  const art = px => <img className="tpi-art" src={src} width={px} height={px} alt={model.name} />
  return <section className={`tpi-scene tpi-scene--${use.id}`}>
    {use.id === 'toolbar' ? <>
      <header>Document</header>
      <div className="tpi-toolbar"><span>Pickup guide</span><span className="tpi-placement">{art(24)}<span>Document action</span></span><span>Share</span></div>
    </> : use.id === 'navigation' ? <>
      <header>Settings</header><h1>Manage your workspace</h1>
      <div className="tpi-nav"><span>General</span><span className="tpi-placement">{art(24)}<span>Selected destination</span></span><span>Access</span><span>Preferences</span></div>
      <p>Choose a section to review your settings.</p>
    </> : use.id === 'feature' ? <>
      <header>Pickup guide</header><main>{art(model.size)}<h1>Keep collection details clear</h1><p>Add an address and describe the entrance so the collection point is easy to find.</p><span className="tpi-action">Edit pickup details</span></main>
    </> : <>
      <div className="tpi-proof">{art(model.size)}</div>
    </>}
  </section>
}
