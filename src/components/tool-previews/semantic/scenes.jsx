// The Semantic Colour preview's three scenes: a bike repair shop's Repairs screen (App), its "Book in a bike"
// form, and the States scene. Everything but the four role colours is UI L4B's own neutral tokens
// in the scene's theme; the roles come from the user's own set (stateTokens), and the one main button
// takes "Your colour", as the page's own sample does. A fail is a 3 px left rule plus words, never colour alone.
//
// A scene is a picture: no focusable elements, except the States scene's one live button per role.
// `data-role="<role>"` marks what a legend chip traces. The root keeps the `stc-frame` class so the
// theme neutrals (`--card`, `--t0`, `--t1`, `--border`) and the `.r-<role>` aliases still apply.
import { useId, useMemo, useRef } from 'react'
import SemIcon, { ROLE_GLYPH } from '../../semantic/SemIcon'
import { SCENES } from '../../semantic/config'
import StatesScene from '../../semantic/scenes/StatesScene'
import { contrastRatio, textColorForBg } from '../../../utils/colors'
import { semanticPairs } from '../../../utils/semanticRoleModel.js'
import { frameVars, roleWords, useFrameTokens } from './frame.js'
import '../../../styles/tool-previews/semantic-scenes.css'

export const SEMANTIC_SCENES = SCENES

const SIDE = ['Today', 'Bookings', 'Repairs', 'Customers', 'Settings']
// The Repairs table: the bike, its jobs done, and the status each one reads as.
const BIKES = [
  { name: 'Gravel bike', parts: 4, status: 'Ready', role: 'success' },
  { name: 'Road bike', parts: 4, status: 'Text not sent', role: 'error' },
  { name: 'Cargo bike', parts: 3, status: 'Part on order', role: 'warning' },
  { name: 'City bike', parts: 2, status: 'In progress', role: 'info' },
]
const SERVICES = ['Full service', 'Safety check', 'Puncture']
// The form's radio row is one line, so a phone takes the shorter words.
const SERVICES_PHONE = ['Full', 'Safety', 'Puncture']

const Glyph = ({ role, size = 14, stroke = 2 }) => (
  <span className="ss-gl"><SemIcon name={ROLE_GLYPH[role]} size={size} stroke={stroke} /></span>
)

function Top({ phone }) {
  return (
    <header className="ss-top">
      <b className="ss-wm">Spokes</b>
      {phone && (
        <svg className="ss-menu" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true" focusable="false">
          <path d="M3.75 6.75h16.5M3.75 12h16.5M3.75 17.25h16.5" />
        </svg>
      )}
    </header>
  )
}

function Side() {
  return (
    <nav className="ss-side" aria-hidden="true">
      {SIDE.map((s) => <span key={s} className={s === 'Repairs' ? 'is-cur' : undefined}>{s}</span>)}
    </nav>
  )
}

const Badge = ({ role, children }) => (
  <span className={`ss-bdg r-${role}`} data-role={role}><Glyph role={role} size={12} stroke={2.25} />{children}</span>
)

function AppScene({ phone, main }) {
  const banner = (
    <div className="ss-banner r-error" data-role="error">
      <Glyph role="error" size={18} />
      <p>The pickup text to Mia didn’t send.</p>
      <span className="ss-link">Try again</span>
    </div>
  )
  const table = (
    <div className="ss-tbl">
      {!phone && (
        <div className="ss-tr is-th"><span>Bike</span><span>Jobs done</span><span>Status</span><span /></div>
      )}
      {BIKES.map((k) => (
        <div key={k.name} className={`ss-tr${k.role === 'error' ? ' is-fail' : ''}`}>
          <span className="ss-kit">{k.name}</span>
          <span className="ss-parts">{k.parts} of 4{phone ? ' jobs done' : ''}</span>
          <span className="ss-st"><Badge role={k.role}>{k.status}</Badge></span>
          <span className="ss-act">
            {k.role === 'warning' && <span className="ss-open">See part</span>}
          </span>
        </div>
      ))}
    </div>
  )
  const body = (
    <div className="ss-main">
      <div className="ss-head">
        <div className="ss-h2 ss-h">Repairs</div>
        {!phone && <span className="ss-btn ss-btn--main" style={main}>New repair</span>}
      </div>
      {/* A phone reads the table first, so all four statuses are on the first screen. */}
      {phone ? <>{table}{banner}</> : <>{banner}{table}</>}
      <p className="ss-infoline r-info" data-role="info"><Glyph role="info" size={16} />City bike will be ready on Friday.</p>
      {!phone && (
        <section className="ss-exp">
          <div className="ss-h3 ss-exp-h">Services</div>
          <div className="ss-exp-row">
            {SERVICES.map((f) => <span key={f} className="ss-btn ss-btn--out">{f}</span>)}
          </div>
        </section>
      )}
    </div>
  )
  return (
    <>
      <Top phone={phone} />
      <div className="ss-body">
        {!phone && <Side />}
        {body}
      </div>
      <div className="ss-toast r-success" data-role="success"><SemIcon name="check" size={16} stroke={2.25} />Gravel bike is ready.</div>
    </>
  )
}

function FormScene({ phone, main }) {
  return (
    <>
      <Top phone={phone} />
      <div className="ss-body">
        {!phone && <Side />}
        <div className="ss-main ss-main--form">
          <div className="ss-h2 ss-h">Book in a bike</div>
          <div className="ss-fd is-fail r-error">
            <span className="ss-lab">Customer name</span>
            <span className="ss-in" data-role="error"><span className="ss-caret" aria-hidden="true" /></span>
            <p className="ss-msg"><span className="ss-msg-in" data-role="error"><Glyph role="error" size={16} />Add a name before you book it in.</span></p>
          </div>
          <div className="ss-fd">
            <span className="ss-lab">Service</span>
            <div className="ss-fmt">
              {(phone ? SERVICES_PHONE : SERVICES).map((f, i) => (
                <span key={f} className={`ss-rad${i === 0 ? ' is-on' : ''}`}><i />{f}</span>
              ))}
            </div>
          </div>
          <div className="ss-note r-warning" data-role="warning"><Glyph role="warning" size={16} />Thursday is nearly full.</div>
          <p className="ss-infoline r-info" data-role="info"><Glyph role="info" size={16} />Most repairs take two days.</p>
          <div className="ss-btns">
            <span className="ss-btn ss-btn--out">Cancel</span>
            <span className="ss-btn ss-btn--main" style={main}>Book it in</span>
          </div>
        </div>
      </div>
    </>
  )
}

/**
 * One scene in one mode, on the user's roles. `filter` is a CSS filter value (the See as view);
 * `phone` is the narrow variant.
 */
export default function SemanticScene({ live, mode, scene, filter, phone = false, brand }) {
  const frameRef = useRef(null)
  const descId = useId()
  const { tk, ground } = useFrameTokens(live, mode, frameRef)
  const measured = useMemo(() => semanticPairs(live, mode, ground), [live, mode, ground])
  const vars = useMemo(() => ({ ...frameVars(tk), ...(filter ? { filter } : null) }), [tk, filter])
  const main = useMemo(() => (brand ? { background: brand, color: textColorForBg(brand), borderColor: contrastRatio(brand, ground) < 3 ? textColorForBg(ground) : 'transparent' } : undefined), [brand, ground])
  const name = SEMANTIC_SCENES.find((s) => s.id === scene)?.name || 'App screen'
  const body = scene === 'states' ? <StatesScene tk={tk} />
    : scene === 'form' ? <FormScene phone={phone} main={main} /> : <AppScene phone={phone} main={main} />

  return (
    <div
      ref={frameRef}
      className={`stc-frame ss ss--${scene}${phone ? ' ss--phone' : ''}`}
      data-theme={mode}
      data-scene={scene}
      data-vision={filter ? '' : undefined}
      style={vars}
    >
      {scene === 'states' ? body : (
        <figure className="ss-fig" role="img" aria-label={`${name} scene in ${mode} mode`} aria-describedby={descId}>
          <div className="ss-fig-in" inert>{body}</div>
        </figure>
      )}
      <p id={descId} className="ss-sr">{`${name}. ${roleWords(measured, mode)}`}</p>
    </div>
  )
}

