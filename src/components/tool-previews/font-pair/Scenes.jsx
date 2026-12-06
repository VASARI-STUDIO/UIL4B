import './preview.css'

export default function Scenes({ use, model }) {
  const { headingStack, bodyStack, headingW, bodyW, buttonW, text, ground } = model
  return (
    <article className={`fpr-specimen tpf-scene tpf-scene--${use.id}`} data-ground={ground} style={{ fontFamily: bodyStack, fontWeight: bodyW, '--tpf-heading': headingStack, '--tpf-weight': headingW, '--tpf-button': buttonW }}>
      <header>Kerbside <span>Pickup guide</span></header>
      <main>
        <h1>{text.trim() || 'Choose a pickup address'}</h1>
        {use.id === 'specimen' ? <>
          <h2>ABCDEFGHIJKLMNOPQRSTUVWXYZ</h2>
          <h2>abcdefghijklmnopqrstuvwxyz 0123456789</h2>
          <p className="tpf-letters">ABCDEFGHIJKLMNOPQRSTUVWXYZ<br />abcdefghijklmnopqrstuvwxyz<br />0123456789 !?&amp;@</p>
          <p>{text || 'Check the letters your project needs.'}</p>
        </> : use.id === 'product' ? <>
          <p>Enter the address where your parcel will be collected.</p>
          <div className="tpf-field">Pickup address<span>Street address</span></div>
          <div className="tpf-field">Collection notes<span>Entrance or access instructions</span></div>
          <span className="tpf-action">Save changes</span>
          <p>Check the address before continuing.</p>
        </> : <>
          <p className="tpf-intro">Prepare your parcel and add the details a rider needs to find the entrance.</p>
          {use.id === 'article' && <><h2>Make collection straightforward</h2>
          <p>Choose a street address for collection. Add the building name and describe the entrance if it is away from the street.</p>
          <h2>Add helpful instructions</h2><p>Keep access notes clear. Include a contact name so the rider knows who to ask for when they arrive.</p><h2>Check the details</h2><p>Review the pickup and delivery addresses before saving your changes.</p></>}
          <span className="tpf-action">Edit pickup details</span>
        </>}
      </main>
    </article>
  )
}
