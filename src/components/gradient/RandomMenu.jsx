import { RANDOM_HUES, RANDOM_STOPS, RANDOM_TONES } from '../../utils/gradientRandom.js'
import { Icon } from './Icons.jsx'
import { Pills } from './Panel.jsx'
import { Popover } from './Popover.jsx'

const HUE_NAMES = { any: 'Any', warm: 'Warm', earth: 'Earth', cool: 'Cool', mono: 'Mono' }
const TONE_NAMES = { any: 'Any', pale: 'Pale', mid: 'Mid', deep: 'Deep' }
const STOP_COUNTS = [2, 3, 4]
const BASE_FALLBACK = '#2F5D52'

/**
 * Random's settings: hue, tone, how many stops, an optional base colour (Pro) and
 * Keep shape. `rnd` is { hue, tone, stops, base } and `setRnd` merges a change into
 * it. `onBase(hex)` is called with the picked colour so the page can gate it.
 */
export function RandomMenu({ anchorRef, rnd, setRnd, state, caps, maxStops, mesh, onKeep, onBase, onRoll, onClose }) {
  const stops = STOP_COUNTS.filter((n) => n >= RANDOM_STOPS.min && n <= Math.min(RANDOM_STOPS.max, maxStops))
  return <Popover anchorRef={anchorRef} label="Random settings" onClose={onClose}>
    <h3 className="gu-menu-h">Random settings</h3>
    <Pills label="Hue" value={rnd.hue} options={RANDOM_HUES.map((h) => [h, HUE_NAMES[h]])} onPick={(hue) => setRnd({ hue })} />
    <Pills label="Tone" value={rnd.tone} options={RANDOM_TONES.map((t) => [t, TONE_NAMES[t]])} onPick={(tone) => setRnd({ tone })} />
    {!mesh && <Pills label="Stops" value={Math.min(rnd.stops, maxStops)} options={stops.map((n) => [n, String(n)])} onPick={(n) => setRnd({ stops: n })} />}
    <div className="gu-ctl">
      <div className="gu-ctl-h"><span className="gu-lbl">Base colour</span><span className="gu-pro">Pro</span></div>
      <div className="gu-row">
        <label className="gu-sw" style={{ background: rnd.base || 'var(--v3-l2)' }}>
          <input type="color" value={(rnd.base || BASE_FALLBACK).toLowerCase()} aria-label="Pick a base colour for Random" onChange={(e) => onBase(e.target.value.toUpperCase())} />
        </label>
        <span className="gu-hint gu-grow">{rnd.base || 'Not set'}</span>
        {rnd.base && <button type="button" className="gu-tl-btn gu-tl-btn--ghost" onClick={() => setRnd({ base: null })}>Clear</button>}
      </div>
    </div>
    {caps.keep && <div className="gu-ctl">
      <div className="gu-tl-pills">
        <button type="button" className="gu-tl-pill" aria-pressed={!!state.keep} onClick={() => onKeep(!state.keep)}>Keep shape</button>
      </div>
    </div>}
    <button type="button" className="gu-tl-btn gu-tl-btn--accent gu-tl-btn--wide" onClick={onRoll}><Icon name="shuffle" />Roll</button>
  </Popover>
}
