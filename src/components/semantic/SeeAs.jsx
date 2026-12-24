import { stateTokens } from '../../utils/semanticRoleModel'
import { hexToOklch } from '../../utils/colors'
import Menu from './Menu'
import SemIcon from './SemIcon'
import { numberWord } from '../../config/planFacts'
import SemanticScene from '../tool-previews/semantic/scenes'

// See as: the stage as a colour-blind viewer would see it. The three views are the
// Machado et al. (2009) matrices at full severity, applied to linear RGB (the default
// colour space of an SVG filter, and the one the matrices were fitted in). The same
// numbers drive the filter on the frame and the lightness gap measured below it.
export const VISIONS = [
  { id: 'typical', label: 'Typical' },
  { id: 'protan', label: 'Red-weak', m: [0.152286, 1.052583, -0.204868, 0.114503, 0.786281, 0.099216, -0.003882, -0.048116, 1.051998] },
  { id: 'deutan', label: 'Green-weak', m: [0.367322, 0.860646, -0.227968, 0.280085, 0.672501, 0.047413, -0.011820, 0.042940, 0.968881] },
  { id: 'tritan', label: 'Blue-weak', m: [1.255528, -0.076749, -0.178779, -0.078411, 0.930809, 0.147602, 0.004733, 0.691367, 0.303900] },
]
// What a Free viewer is shown on pressing See as.
export const TRY_VISION = 'deutan'

export const visionLabel = (id) => (VISIONS.find((v) => v.id === id) || VISIONS[0]).label
export const visionFilter = (id) => (id && id !== 'typical' ? `url(#stc-vision-${id})` : undefined)

// The filter definitions, drawn once on the stage. They take no room on the page.
export function VisionDefs() {
  return (
    <svg className="stc-defs" width="0" height="0" aria-hidden="true" focusable="false">
      <defs>
        {VISIONS.filter((v) => v.m).map((v) => (
          <filter key={v.id} id={`stc-vision-${v.id}`} colorInterpolationFilters="linearRGB">
            <feColorMatrix type="matrix" values={[...v.m.slice(0, 3), 0, 0, ...v.m.slice(3, 6), 0, 0, ...v.m.slice(6, 9), 0, 0, 0, 0, 0, 1, 0].join(' ')} />
          </filter>
        ))}
      </defs>
    </svg>
  )
}

// The same matrix on one hex, so the lightness the viewer sees can be measured.
const toLin = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
const toSrgb = (v) => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055)
function seenHex(hex, vision) {
  const v = VISIONS.find((x) => x.id === vision)
  if (!v?.m) return hex
  const lin = [1, 3, 5].map((i) => toLin(parseInt(hex.slice(i, i + 2), 16) / 255))
  const out = [0, 1, 2].map((r) => {
    const s = v.m[r * 3] * lin[0] + v.m[r * 3 + 1] * lin[1] + v.m[r * 3 + 2] * lin[2]
    return Math.round(Math.min(1, Math.max(0, toSrgb(Math.min(1, Math.max(0, s))))) * 255)
  })
  return `#${out.map((n) => n.toString(16).padStart(2, '0')).join('')}`
}

/** How far apart the Success and Error icons sit in lightness (0 to 1) as `vision` shows them. */
export function iconGap(live, mode, vision) {
  const tk = stateTokens(live, mode)
  if (!tk.success?.border || !tk.error?.border) return null
  const L = (hex) => hexToOklch(seenHex(hex, vision))[0] / 100
  return Math.abs(L(tk.success.border) - L(tk.error.border))
}

// The footer line while a view is on: the lightness gap it measures, in plain words, with its own
// verdict. 0.1 is where the two icons stop reading as different lightness (judgement).
export const SEE_AS_MIN_GAP = 0.1
export function seeAsFlag({ live, mode, both, vision }) {
  if (!vision || vision === 'typical') return null
  const gaps = (both ? ['light', 'dark'] : [mode]).map((m) => iconGap(live, m, vision))
  if (gaps.some((g) => g == null)) return null
  const sized = both ? `${gaps[0].toFixed(2)} in light and ${gaps[1].toFixed(2)} in dark` : gaps[0].toFixed(2)
  const ok = gaps.every((g) => g >= SEE_AS_MIN_GAP)
  return {
    tone: ok ? 'ok' : 'error',
    text: `Seen as ${visionLabel(vision)}: success and error icons differ by ${sized} in lightness${ok ? '' : '. The icon and the word carry the difference'}`,
  }
}

// The Pro views as menu groups: a Free viewer's rows try the view and raise the Pro popup; `pro`
// carries the state (see ColorStudio).
export function proGroups(pro) {
  if (!pro.isPro) {
    return [{ head: 'Views', items: [
      { label: 'See as', hint: 'Pro', onSelect: () => pro.tryVision() },
      { label: 'Both themes', hint: 'Pro', onSelect: () => pro.tryBoth() },
    ] }]
  }
  return [
    { head: 'See as', items: VISIONS.map((v) => ({ label: v.label, pressed: pro.vision === v.id, onSelect: () => pro.onVision(v.id) })) },
    { head: 'Views', items: [{ label: 'Both themes', pressed: pro.both, onSelect: pro.onBoth }] },
  ]
}

// The 12px lock after a Pro control's label. Free sees it; Pro does not.
export function ProLock() {
  return (
    <svg className="stc-lock" viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="2.25" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <rect x="4" y="10.5" width="16" height="10.5" rx="1.5" /><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3" />
    </svg>
  )
}

// The bar control. Pro opens the four views; Free presses once, the view is applied and
// the Pro popup opens (`onTry`).
export function SeeAsControl({ isPro, vision, onPick, onTry }) {
  const on = vision !== 'typical'
  if (!isPro) {
    return (
      <button type="button" className="ps-quiet stc-pro" aria-pressed={on} aria-haspopup="dialog" onClick={(e) => onTry(e.currentTarget)}>
        See as<ProLock /><span className="stc-sr">, Pro</span>
      </button>
    )
  }
  return (
    <Menu
      label="See as" align="end"
      groups={[{ head: 'See as', items: VISIONS.map((v) => ({ label: v.label, pressed: vision === v.id, onSelect: () => onPick(v.id) })) }]}
      trigger={(p) => (
        <button type="button" className="ps-quiet" aria-pressed={on} {...p}>
          See as{on ? <span className="stc-seg-v">{visionLabel(vision)}</span> : null}<SemIcon name="caret" size={14} />
        </button>
      )}
    />
  )
}

// What the Pro popup shows on the right: the user's Repairs screen, under the view they tried.
export function SeeAsThumb({ live, mode, vision }) {
  return (
    <div className="stc-thumb" aria-hidden="true">
      <SemanticScene live={live} mode={mode} scene="app" filter={visionFilter(vision)} thumb />
    </div>
  )
}

// The popup's words and picture for a Free viewer trying See as.
export function seeAsTry({ live, mode, vision = TRY_VISION }) {
  const gap = iconGap(live, mode, vision)
  return {
    gate: 'semantic-see-as',
    title: 'See your colours as colour-blind people do',
    subtitle: `Pro shows ${numberWord(VISIONS.filter((v) => v.m).length)} kinds of colour blindness, and checks success and error still look different.`,
    lock: 'This view comes with Pro',
    reason: 'see your roles as colour-blind users do',
    thumb: <SeeAsThumb live={live} mode={mode} vision={vision} />,
    trying: visionLabel(vision),
    measure: gap == null ? null : `Success and error icons differ by ${gap.toFixed(2)}`,
  }
}

// A phone's one "More" pill for the two Pro views: the tool's Menu, opened as a sheet.
export function ViewsMore({ pro }) {
  return (
    <Menu
      label="More" align="end" groups={proGroups(pro)}
      trigger={(p) => (
        <button type="button" className="ps-quiet" aria-pressed={pro.vision !== 'typical' || pro.both} {...p}>
          More<SemIcon name="caret" size={14} />
        </button>
      )}
    />
  )
}
