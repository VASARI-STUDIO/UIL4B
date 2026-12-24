import { Link } from 'react-router-dom'
import PhIcon from '../spectrum/PhIcon'
import '../../styles/pages/home-proof.css'

// The community band. It prints no figure: a count belongs here only once it is
// measured. Shared work is read by the community pages through Firebase, which
// the home page does not load, so the band shows the ways in and a share card,
// with no empty places standing in for work.
const WAYS = [
  { to: '/community', icon: 'export', label: 'Send in your work for review' },
  { to: '/discover', icon: 'magnifying-glass', label: 'Browse Discover' },
  { to: '/feedback', icon: 'swatches', label: 'Send feedback' },
]

export default function HomeProof() {
  return (
    <section id="proof" className="hp" aria-labelledby="proof-h">
      <div className="hp-in">
        <div className="hp-head">
          <h2 id="proof-h" className="hp-h" tabIndex={-1}>Join the community.</h2>
          <p className="hp-sub">UI L4B is made in Brisbane by a small team. Share a palette, gradient or icon, and tell us what to build next.</p>
        </div>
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
        <div className="hp-share">
          <div>
            <p className="hp-share-h">Share yours.</p>
            <p className="hp-share-p">Send in your work for review. Approved palettes and gradients join the Discover libraries for signed-in members.</p>
          </div>
          <Link className="hp-pill" to="/community">Share your work</Link>
        </div>
      </div>
    </section>
  )
}
