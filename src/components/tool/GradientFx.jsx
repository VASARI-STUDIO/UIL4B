import { styleVars, specHexes, waveBands, wavePath, CAPTION_NARROW_HEXES } from '../../utils/gradientPreviewStyles'

// The Gradient Generator's preview styles, drawn over the canvas slot. Everything is CSS
// (gradients, masks, blur and an SVG noise tile) so it is vector-crisp at any pixel
// density and is painted once per gradient change, never per frame. The rules live in
// gradient-fill.css, which the PNG export also uses.
//
// Fluted glass and Glow ring are seen through reeded glass: the scene is drawn several
// times, each copy shifted a little sideways and masked to one narrow slice of every
// flute, so each flute shows a sweep of the scene around where it sits.
const SLICES = 6

function Flutes({ children }) {
  return (
    <div className="grd-fx-flutes">
      {Array.from({ length: SLICES }, (_, k) => (
        <div key={k} className="grd-fx-slice" style={{ '--k': k }}>
          <div className="grd-fx-slice-in">{children}</div>
        </div>
      ))}
    </div>
  )
}

// Slit-scan columns: three layers of the same colours, each cut into thin columns of its
// own pitch and faded at its own top and bottom, so the streaks differ in length and weight.
const STREAKS = [
  { pitch: 'clamp(3px, .9cqw, 7px)', bar: 'clamp(1px, .4cqw, 3px)', from: '6%', to: '94%', alpha: 0.95 },
  { pitch: 'clamp(5px, 1.4cqw, 11px)', bar: 'clamp(1px, .26cqw, 2px)', from: '22%', to: '100%', alpha: 0.75 },
  { pitch: 'clamp(8px, 2.2cqw, 17px)', bar: 'clamp(2px, .52cqw, 4px)', from: '0%', to: '70%', alpha: 0.6 },
]

function Scene({ id, stops, oklch, name }) {
  switch (id) {
    case 'fresnel':
      return (<><div className="grd-lens-ground" />{Array.from({ length: 10 }, (_, ring) => (
        <div key={ring} className="grd-lens-band" style={{ '--ring': ring, '--scale': `${135 + ring * 13}%`, '--radius': `${98 - ring * 9}%`, '--offset': `${Math.min(100, ring * 14)}%` }} />
      ))}</>)
    case 'riso':
      return (<><div className="grd-press-sheet" /><div className="grd-press-ink" /><div className="grd-fx-grain" /></>)
    case 'aperture':
      return <><div className="grd-fx-aperture"><div className="grd-fx-lamp" /><Flutes><div className="grd-fx-lamp" /></Flutes></div><div className="grd-fx-grain" /></>
    case 'satin':
    case 'folds':
    case 'halftone':
      return <div className="grd-fx-material" />
    case 'grain':
      return (<><div className="grd-fx-fill" /><div className="grd-fx-grain" /></>)
    case 'fluted':
      return (<><div className="grd-fx-fill" /><Flutes><div className="grd-fx-fill" /></Flutes></>)
    case 'ring':
      return (<Flutes><div className="grd-fx-halo" /><div className="grd-fx-ring" /></Flutes>)
    case 'streak':
      return STREAKS.map((s) => (
        <div key={s.pitch} className="grd-fx-cols" style={{ '--fx-pitch': s.pitch, '--fx-bar': s.bar, '--fx-alpha': s.alpha }}>
          <div className="grd-fx-col-fill" style={{ '--fx-from': s.from, '--fx-to': s.to }} />
        </div>
      ))
    case 'glow':
      return (
        <>
          <div className="grd-fx-orb grd-fx-orb--low" />
          <div className="grd-fx-orb grd-fx-orb--high" />
          <div className="grd-fx-orb grd-fx-orb--heart" />
          <div className="grd-fx-vignette" />
          <div className="grd-fx-grain" />
        </>
      )
    case 'fade':
      return (<><div className="grd-fx-wash" /><div className="grd-fx-grain" /></>)
    case 'poster':
      return (<div className="grd-poster-frame"><div className="grd-fx-grain" /></div>)
    case 'spec':
      // The ground only: the card, its strip and its words are drawn by the preview dialog.
      return null
    case 'waves':
      return (<><Waves stops={stops} oklch={oklch} /><Caption name={name} stops={stops} /></>)
    default:
      return null
  }
}

// Seven bands in a 100 x 100 box stretched to the stage: only flat fills with no strokes, so
// the stretch changes the shapes and never the look of an edge. Each band paints over the last.
function Waves({ stops, oklch }) {
  const bands = waveBands(stops, oklch)
  return (
    <svg className="grd-fx-waves" viewBox="0 0 100 100" preserveAspectRatio="none" focusable="false">
      {bands.map((fill, k) => <path key={k} d={wavePath(k)} fill={fill} />)}
    </svg>
  )
}

// The name and the stops' hexes on the ratio badge's scrim. Under 1024px only the first few
// hexes show, then "+N" (the rest are hidden by gradient.css).
function Caption({ name, stops }) {
  const hexes = specHexes(stops)
  const extra = hexes.length - CAPTION_NARROW_HEXES
  return (
    <p className="grd-fx-cap">
      <span className="grd-fx-cap-name">{name}</span>
      <span>·</span>
      <span className="grd-fx-cap-hexes">
        {hexes.map((hex, i) => <span key={`${hex}-${i}`} className={i >= CAPTION_NARROW_HEXES ? 'is-extra' : undefined}>{hex}</span>)}
        {extra > 0 && <span className="grd-fx-cap-more">{`+${extra}`}</span>}
      </span>
    </p>
  )
}

/**
 * One preview style drawn from the stops. `paint` is the canvas's own gradient CSS and
 * `oklch` says whether it blends in OKLCH, so a style reads colour as the canvas does;
 * `name` is the caption's name on Waves.
 */
export default function GradientFx({ id, stops, paint, oklch, name, strength = 100 }) {
  return (
    <div className="grd-fx" data-fx={id} aria-hidden="true" style={styleVars(id, { stops, paint, oklch })}>
      <Scene id={id} stops={stops} oklch={oklch} name={name} />
      {strength < 100 && <div className="grd-finish-mix" style={{ background: paint, opacity: 1 - strength / 100 }} />}
    </div>
  )
}
