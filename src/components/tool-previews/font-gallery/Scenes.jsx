import './preview.css'

export default function Scenes({ use, model }) {
  const { text, stack, weight, size } = model
  return <article className={`tpg-scene tpg-scene--${use.id}`} style={{ fontFamily: stack, fontWeight: weight, '--tpg-size': `${size}px` }}>
    <header>Pickup guide</header>
    <main>
      <h1>{text.trim() || 'Prepare for collection'}</h1>
      {use.id === 'letters' ? <div className="tpg-letters">ABCDEFGHIJKLMNOPQRSTUVWXYZ<br />abcdefghijklmnopqrstuvwxyz<br />0123456789 !?&amp;@<p>{text}</p></div>
        : use.id === 'labels' ? <>
          <p>Choose where your parcel will be collected.</p>
          <div className="tpg-field">Pickup address<span>Street address</span></div>
          <div className="tpg-field">Collection notes<span>Entrance or access instructions</span></div>
          <span className="tpg-action">Save changes</span>
        </> : <>
          <p>Choose a street address and add clear instructions for finding the entrance.</p>
          <h2>Pack your parcel</h2>
          <p>Use suitable packaging and secure any loose items. Keep the delivery details easy to read.</p>
          {use.id === 'reading' && <><h2>Check the address</h2><p>Include the building name and a contact name. Review your notes before saving the collection details.</p><h2>Keep access notes clear</h2><p>Describe the entrance using nearby features. Add any information needed to reach the collection point.</p></>}
          <span className="tpg-action">Edit pickup details</span>
        </>}
    </main>
  </article>
}
