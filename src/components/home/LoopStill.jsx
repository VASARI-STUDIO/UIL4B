import { DEMO_STILL } from './phone/demoStill.js'

/** What the hero's demo shows while its code loads: the phone's own first frame, nothing at the other sizes. */
export default function LoopStill({ size }) {
  return size === 'phone' ? <div className="hh-still" aria-hidden="true" dangerouslySetInnerHTML={{ __html: DEMO_STILL }} /> : null
}
