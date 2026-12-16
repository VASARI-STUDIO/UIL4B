// The Semantic Colour preview's three scenes: the Brand kits screen (App), the "Export Fieldwork"
// form, and the States scene. Everything but the four role colours is UI L4B's own neutral tokens
// in the scene's theme; the roles come from the user's own set (stateTokens), so the scene shows
// their colours and nothing else. A fail is a 3 px left rule plus words, never colour alone.
//
// A scene is a picture: no focusable elements, except the States scene's one live button per role.
// `data-role="<role>"` marks what a legend chip traces. The root keeps the `stc-frame` class so the
// theme neutrals (`--card`, `--t0`, `--t1`, `--border`) and the `.r-<role>` aliases still apply.
import { useId, useMemo, useRef } from 'react'
import SemIcon, { ROLE_GLYPH } from '../../semantic/SemIcon'
import { SCENES } from '../../semantic/config'
import StatesScene from '../../semantic/scenes/StatesScene'
import { semanticPairs } from '../../../utils/semanticRoleModel.js'
import { frameVars, roleWords, useFrameTokens } from './frame.js'
import '../../../styles/tool-previews/semantic-scenes.css'

export const SEMANTIC_SCENES = SCENES

const SIDE = ['Dashboard', 'Tools', 'Brand kits', 'Discover', 'Settings']
// The Brand kits table: the kit, its parts set, and the status each one reads as.
const KITS = [
  { name: 'Toolbook', parts: 4, status: 'Exported', role: 'success' },
  { name: 'Foundry', parts: 4, status: 'Export failed', role: 'error' },
  { name: 'Fieldwork', parts: 3, status: 'Contrast to fix', role: 'warning' },
  { name: 'Daybook', parts: 2, status: 'Draft', role: 'info' },
]
const FORMATS = ['Figma kit', 'Adobe kit', 'Code tokens']

const Glyph = ({ role, size = 14, stroke = 2 }) => (
  <span className="ss-gl"><SemIcon name={ROLE_GLYPH[role]} size={size} stroke={stroke} /></span>
)

function Top({ title, phone }) {
  return (
    <header className="ss-top">
      <b className="ss-wm">UI L4B</b>
      <span className="ss-top-l">{title}</span>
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
      {SIDE.map((s) => <span key={s} className={s === 'Brand kits' ? 'is-cur' : undefined}>{s}</span>)}
    </nav>
  )
}

const Badge = ({ role, children }) => (
  <span className={`ss-bdg r-${role}`} data-role={role}><Glyph role={role} size={12} stroke={2.25} />{children}</span>
)

function AppScene({ phone }) {
  const body = (
    <main className="ss-main">
      <div className="ss-head">
        <div className="ss-h2 ss-h">Brand kits</div>
        {!phone && <span className="ss-btn ss-btn--out">New kit</span>}
      </div>
      <div className="ss-banner r-error" data-role="error">
        <Glyph role="error" size={18} />
        <p>Foundry didn't export. Try again.</p>
        <span className="ss-link">Try again</span>
      </div>
      <div className="ss-tbl">
        {!phone && (
          <div className="ss-tr is-th"><span>Kit</span><span>Parts set</span><span>Status</span><span /></div>
        )}
        {KITS.map((k) => (
          <div key={k.name} className={`ss-tr${k.role === 'error' ? ' is-fail' : ''}`}>
            <span className="ss-kit">{k.name}</span>
            <span className="ss-parts">{k.parts} of 4{phone ? ' parts set' : ''}</span>
            <span className="ss-st"><Badge role={k.role}>{k.status}</Badge></span>
            <span className="ss-act">
              {k.role === 'warning' && <span className="ss-open r-warning"><span data-role="warning"><Glyph role="warning" size={16} /></span>Open</span>}
            </span>
          </div>
        ))}
      </div>
      <p className="ss-infoline r-info" data-role="info"><Glyph role="info" size={16} />Daybook has 2 of 4 parts set.</p>
      {!phone && (
        <section className="ss-exp">
          <div className="ss-h3 ss-exp-h">Export formats</div>
          <div className="ss-exp-row">
            {FORMATS.map((f) => <span key={f} className="ss-btn ss-btn--out">{f}</span>)}
          </div>
        </section>
      )}
    </main>
  )
  return (
    <>
      <Top title="Brand kits" phone={phone} />
      <div className="ss-body">
        {!phone && <Side />}
        {body}
      </div>
      <div className="ss-toast r-success" data-role="success"><SemIcon name="check" size={16} stroke={2.25} />Toolbook exported.</div>
    </>
  )
}

function FormScene({ phone }) {
  return (
    <>
      <Top title="Brand kits" phone={phone} />
      <div className="ss-body">
        {!phone && <Side />}
        <main className="ss-main ss-main--form">
          <div className="ss-h2 ss-h">Export Fieldwork</div>
          <div className="ss-fd is-fail r-error">
            <span className="ss-lab">Kit name</span>
            <span className="ss-in" data-role="error"><span className="ss-caret" aria-hidden="true" /></span>
            <p className="ss-msg"><Glyph role="error" size={16} /><span data-role="error">Give the kit a name before you export it.</span></p>
          </div>
          <div className="ss-fd">
            <span className="ss-lab">Format</span>
            <div className="ss-fmt">
              {FORMATS.map((f, i) => (
                <span key={f} className={`ss-rad${i === 0 ? ' is-on' : ''}`}><i />{phone && f === 'Code tokens' ? 'Tokens' : f}</span>
              ))}
            </div>
          </div>
          <div className="ss-note r-warning" data-role="warning"><Glyph role="warning" size={16} />Fieldwork has contrast to fix.</div>
          <p className="ss-infoline r-info" data-role="info"><Glyph role="info" size={16} />Fieldwork has 3 of 4 parts set.</p>
          <div className="ss-btns">
            <span className="ss-btn ss-btn--out">Cancel</span>
            <span className="ss-btn ss-btn--off">Export kit</span>
          </div>
        </main>
      </div>
    </>
  )
}

/**
 * One scene in one mode, on the user's roles. `filter` is a CSS filter value (the See as view);
 * `thumb` draws the App scene small and inert for the Pro popup. `phone` is the narrow variant.
 */
export default function SemanticScene({ live, mode, scene, filter, thumb = false, phone = false }) {
  const frameRef = useRef(null)
  const descId = useId()
  const { tk, ground } = useFrameTokens(live, mode, frameRef)
  const measured = useMemo(() => semanticPairs(live, mode, ground), [live, mode, ground])
  const vars = useMemo(() => ({ ...frameVars(tk), ...(filter ? { filter } : null) }), [tk, filter])
  const name = SEMANTIC_SCENES.find((s) => s.id === scene)?.name || 'App screen'
  const body = scene === 'states' ? <StatesScene tk={tk} />
    : scene === 'form' ? <FormScene phone={phone} /> : <AppScene phone={phone} />

  return (
    <div
      ref={frameRef}
      className={`stc-frame ss ss--${scene}${phone ? ' ss--phone' : ''}${thumb ? ' is-thumb' : ''}`}
      data-theme={mode}
      data-scene={scene}
      data-vision={filter ? '' : undefined}
      style={vars}
    >
      {scene === 'states' && !thumb ? body : (
        <figure className="ss-fig" role="img" aria-label={`${name} scene in ${mode} mode`} aria-describedby={thumb ? undefined : descId}>
          <div className="ss-fig-in" inert>{body}</div>
        </figure>
      )}
      {!thumb && <p id={descId} className="ss-sr">{`${name}. ${roleWords(measured, mode)}`}</p>}
    </div>
  )
}

