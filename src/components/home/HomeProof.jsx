import { Link } from 'react-router-dom'
import PhIcon from '../spectrum/PhIcon'
import '../../styles/pages/home-proof.css'

// The community band. It prints no figure: a count belongs here only once it is
// measured. Shared work is read by the community pages through Firebase, which
// the home page does not load, so the band shows the ways in and one card that
// says where shared work will appear. The three outlined tiles are drawn empty
// and hidden from assistive tech; they are the slots, not samples.
const WAYS = [
  { to: '/community', icon: 'export', label: 'Share your work with the community' },
  { to: '/discover', icon: 'magnifying-glass', label: 'Browse Discover' },
  { to: '/feedback', icon: 'swatches', label: 'Send feedback' },
]

export default function HomeProof() {
  return (
    <section id="proof" className="hp" aria-labelledby="proof-h">
      <div className="hp-in">
        <div className="hp-head">
          <h2 id="proof-h" className="hp-h" tabIndex={-1}>An active community.</h2>
          <p className="hp-sub">UI L4B is made in Brisbane by a small team. Share a palette, gradient or icon, and tell us what to build next.</p>
          <ul role="list" className="hp-ways">
            {WAYS.map((w) => (
              <li key={w.to}>
                <Link className="hp-way" to={w.to}>
                  <PhIcon name={w.icon} className="hp-way-i" />
                  <span>{w.label}</span>
                  <PhIcon name="arrow-up-right" className="hp-way-go" />
                </Link>
              </li>
            ))}
          </ul>
        </div>
        <div className="hp-board">
          <div className="hp-slots" aria-hidden="true">
            {[0, 1, 2].map((i) => (
              <div className="hp-slot" key={i}>
                <span className="hp-strip"><i /><i /><i /></span>
                <span className="hp-line" />
                <span className="hp-line hp-line--s" />
              </div>
            ))}
          </div>
          <div className="hp-share">
            <div>
              <p className="hp-share-h">Share yours.</p>
              <p className="hp-share-p">Send a palette, gradient or icon to the community. Approved work joins the library for everyone to use.</p>
            </div>
            <Link className="hp-pill" to="/community">Share your work</Link>
          </div>
        </div>
      </div>
    </section>
  )
}
