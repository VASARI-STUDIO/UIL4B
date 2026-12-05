import { effectiveState, gradientImage, grainLayer, stateCss } from '../../utils/gradientExport.js'
import { pickTextColour, regionFor } from '../../utils/gradientInk.js'
import '../../styles/pages/gradient-use.css'

const LABELS = {
  hero: 'Website hero preview',
  app: 'Booking app preview',
  post: 'Social poster preview',
  icon: 'App icon preview',
  wall: 'Wallpaper preview',
  css: 'CSS code preview',
}

function Mark() {
  return <svg viewBox="0 0 100 100" strokeWidth="6" aria-hidden="true">
    <g transform="translate(20 20) scale(.6)">
      <path d="M36 38a16 16 0 0 0 0 24" />
      <path d="M26 30a28 28 0 0 0 0 40" />
      <path d="M64 38a16 16 0 0 1 0 24" />
      <path d="M74 30a28 28 0 0 1 0 40" />
      <circle cx="50" cy="50" r="7" />
    </g>
  </svg>
}

export function GradientScene({ use, state, narrow, contrast, overlay = null, fade = false, chip = null }) {
  const effective = effectiveState(state, use)
  const image = gradientImage(effective)
  // Mesh layers end in a colour and require the background shorthand.
  const paint = effective.type === 'mesh'
    ? { background: image }
    : { backgroundImage: image, backgroundColor: 'var(--v3-ground)' }
  const ink = use === 'wall'
    ? pickTextColour(state, regionFor('wall'), { aspect: 9 / 19.5, use: 'wall' })
    : contrast
  const colours = { '--tc': ink?.col, '--bc': ink?.alt }
  const frame = (ratio) => ({ ...colours, '--r': ratio })
  const background = <>
    <div className="gu-bg" style={paint} aria-hidden="true" />
    <div className="gu-grain" style={{ backgroundImage: grainLayer(effective.grain) || 'none', backgroundSize: '128px' }} aria-hidden="true" />
  </>
  let scene

  switch (use) {
    case 'hero':
      scene = <div className={`gu-frame${narrow ? ' gu-tall' : ''}`} style={frame(narrow ? 0.8 : 16 / 9)} data-host="">
        {background}<div className="gu-c"><div className="gu-hero" data-side={state.textSide}>
          <div className="gu-hero-text">
            <span className="gu-brand">Harbour Line</span>
            <h3 className="gu-t-h">Late ferries are back on Friday nights</h3>
            <p>From Fri 5 December, the last ferry leaves Wharf 3 at 11:40 pm.</p>
            <span className="gu-hero-btn">See the timetable</span>
          </div>
          <div className="gu-hero-photo" aria-hidden="true"><img
            src="/previews/ferry/ferry-morning-1080.webp"
            srcSet="/previews/ferry/ferry-morning-640.webp 640w, /previews/ferry/ferry-morning-1080.webp 1080w"
            sizes="(max-width: 767px) 100vw, 46vw" alt="" draggable={false}
          /></div>
        </div></div>
        {overlay}{chip}
      </div>
      break
    case 'app':
      scene = <div className={`gu-frame${narrow ? ' gu-phone' : ''}`} style={frame(narrow ? 9 / 19.5 : 1.6)} data-host="">
        <div className="gu-wash" style={paint} aria-hidden="true" />
        <div className="gu-c"><div className="gu-app-body">
          {narrow && <div className="gu-status"><span>9:41</span><span>Harbour Line</span></div>}
          <div className="gu-app-head"><span className="gu-k">Harbour Line</span><h3 className="gu-t-h">Book the Friday late ferry</h3><p>Wharf 3 to Circular Quay</p></div>
          <div className="gu-app-main">
            <div className="gu-fields">
              <div className="gu-fld"><small>From</small>Wharf 3</div>
              <div className="gu-fld"><small>To</small>Circular Quay</div>
              <div className="gu-fld"><small>When</small>Fri 5 Dec, 11:40 pm</div>
            </div>
            <div className="gu-deps">
              <div className="gu-dep"><span>11:40 pm</span><b>Circular Quay</b></div>
              <div className="gu-dep"><span>12:10 am</span><b>Manly</b></div>
              <span className="gu-app-go">Book 2 seats</span>
            </div>
          </div>
        </div></div>
        {overlay}{chip}
      </div>
      break
    case 'post':
      scene = <div className="gu-frame" style={frame(state.ratio === '1:1' ? 1 : 0.8)} data-host="">
        {background}<div className="gu-c"><div className="gu-post">
          <span className="gu-wm">Harbour Line</span>
          {state.headline && <div><h3 className="gu-t-h">Late ferries are back on Friday nights</h3><p>From Fri 5 December.<br />Wharf 3 to Circular Quay.</p></div>}
        </div></div>
        {overlay}{chip}
      </div>
      break
    case 'icon': {
      const square = (size, label, host = false) => <div className="gu-icon-w">
        <div className={`gu-sq gu-${size}`} data-host={host ? '' : undefined}>
          {background}{state.mark && <Mark />}{host && overlay}
        </div><small>{label}</small>
      </div>
      scene = <div className="gu-frame" style={frame(1.34)}><div className="gu-c"><div className="gu-icons">
        <div className="gu-ic-main">{square('big', '1024 px', true)}</div>
        <div className="gu-ic-col">{square('m1', '180 px')}{square('m2', '120 px')}{square('m3', '60 px')}</div>
      </div></div>{chip}</div>
      break
    }
    case 'wall': {
      const phone = <div className="gu-frame gu-phone gu-f2" style={frame(9 / 19.5)} data-host={narrow ? '' : undefined}>
        {background}<div className="gu-c"><div className="gu-clock"><b>9:41</b><span>Friday 5 December</span></div></div>
        {narrow && overlay}
      </div>
      scene = narrow ? phone : <div className="gu-wall">
        <div className="gu-frame" style={frame(16 / 10)} data-host="">{background}{overlay}</div>{phone}
      </div>
      break
    }
    default:
      scene = <div className="gu-frame" style={frame(16 / 9)} data-host="">
        {background}<div className="gu-c"><pre className="gu-codecard">{stateCss(state, { use: 'css', display: true })}</pre></div>
        {overlay}{chip}
      </div>
  }

  return <div className="gu-scene" role={overlay ? 'group' : 'img'} aria-label={LABELS[use] || LABELS.css} data-fade={fade ? '' : undefined}>{scene}</div>
}
