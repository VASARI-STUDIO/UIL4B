import { Link } from 'react-router-dom'
import PhIcon from '../spectrum/PhIcon'
import { KitRow, KitSheet } from './HomeKitSheet'
import '../../styles/pages/home-showcase.css'

// The live kit samples replace the retired template comparison gallery.
export default function HomeShowcase() {
  return (
    <div className="hsc">
      <div className="hsc-inner">
        <div className="hsc-head">
          <h2 id="examples-h" className="hsc-h" tabIndex={-1}>
            <span className="hsc-h-line">See the kits</span>{' '}
            <span className="hsc-h-line">in use.</span>
          </h2>
        </div>
        <div className="hsc-kits">
          <KitRow />
          <KitSheet />
        </div>
        <div className="hsc-foot">
          <Link className="hsc-cta ui-pill-out" to="/projects">
            Open the toolkit
            <span className="mi-go" aria-hidden="true"><PhIcon name="arrow-up-right" /></span>
          </Link>
        </div>
      </div>
    </div>
  )
}
