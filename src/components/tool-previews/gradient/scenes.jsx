// The Gradient preview's four scenes, painted with the user's gradient: UI L4B's home hero, its
// Learn social card, the app icon at each store size, and the spec card. Scenes are pictures (no
// focusable parts). Every number printed is worked out from the gradient.
//
// `g` is the gradient: { paint (CSS background), blend (its background-blend-mode, for Grain), stops, type, angle, oklch, mesh, cssCode }.
import { useLayoutEffect, useRef } from 'react'
import { contrast, floorRatio } from '../contrast.js'
import { specStrip, specHexes, specTypeLine, specSampledNote } from '../../../utils/gradientPreviewStyles.js'
import { ICON_SIZES } from './sceneList.js'
import '../../../styles/tool-previews/gradient-scenes.css'

const THEMES = {
  light: { bg: '#FFFFFF', text: '#0F0F10', muted: '#5F5F59', line: '#DAD8CF', tint: '#F2F1EC', wall: '#DAD8CF' },
  dark: { bg: '#0F0F10', text: '#F5F5F2', muted: '#A9A9A2', line: '#2A2B30', tint: '#17181B', wall: '#33353B' },
}
const themeVars = (theme) => {
  const t = THEMES[theme] || THEMES.light
  return { '--gp-bg': t.bg, '--gp-text': t.text, '--gp-muted': t.muted, '--gp-line': t.line, '--gp-tint': t.tint, '--gp-wall': t.wall }
}

const ICON_RADIUS = 0.2237
const ratioText = (hex) => `${floorRatio(contrast('#FFFFFF', hex))}:1`

const Icon = ({ g, size, font }) => (
  <div className="gp-ic" style={{ width: size, height: size, borderRadius: size * ICON_RADIUS, fontSize: font ?? size * 0.34, background: g.paint, backgroundBlendMode: g.blend }}>L4B</div>
)

/**
 * The home hero on the gradient. `top` moves the text block (px from the scene's top); `scrim`
 * ({ colour, opacity }) lays a solid layer behind the text only. `onBlock` is told where the
 * block sits ({ width, height, left, top, block: {left, top, width, height} } in scene px) so the
 * host can run the text check; the invisible `data-check-box` marks where the ring goes.
 */
export function HeroScene({ g, phone, short = false, wide = false, top, scrim, onBlock }) {
  const root = useRef(null)
  const text = useRef(null)
  useLayoutEffect(() => {
    const r = root.current
    const t = text.current
    if (!r || !t || !onBlock) return undefined
    const measure = () => {
      const rr = r.getBoundingClientRect()
      const tr = t.getBoundingClientRect()
      const k = rr.width / r.offsetWidth || 1
      onBlock({
        width: r.offsetWidth,
        height: r.offsetHeight,
        block: { left: (tr.left - rr.left) / k, top: (tr.top - rr.top) / k, width: tr.width / k, height: tr.height / k },
      })
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(r)
    ro.observe(t)
    return () => ro.disconnect()
  }, [onBlock, top, phone, scrim])
  return (
    <div ref={root} className={phone ? `gp-hero is-phone${short ? ' is-short' : ''}${wide ? ' is-wide' : ''}` : 'gp-hero'} style={{ background: g.paint, backgroundBlendMode: g.blend }} role="img" aria-label="UI L4B home hero on your gradient">
      <nav>
        <b>UI L4B</b>
        {phone ? <span className="gp-burger" /> : (
          <>
            <span>Tools</span><span>Discover</span><span>Learn</span><span>Plans</span>
            <span className="gp-btn gp-btn--solid">Start free</span>
          </>
        )}
      </nav>
      <div className="gp-hc" style={top == null ? undefined : { paddingTop: top, paddingBottom: 0 }}>
        <div ref={text} className="gp-text">
          {scrim && <span className="gp-scrim" data-scrim style={{ background: scrim.colour, opacity: scrim.opacity }} />}
          <i className="gp-checkbox" data-check-box aria-hidden="true" />
          <h1>Colour, type and icons in one brand kit.</h1>
          {!short && <p>Build each part with a free tool, then export the kit for Figma, Adobe or code.</p>}
          <div className="gp-ctas">
            <span className="gp-btn gp-btn--solid">Start free</span>
            <span className="gp-btn gp-btn--line">See the tools</span>
          </div>
        </div>
      </div>
    </div>
  )
}

export function SocialScene({ g }) {
  return (
    <div className="gp-social" style={{ background: g.paint, backgroundBlendMode: g.blend }} role="img" aria-label="UI L4B Learn social card on your gradient">
      <b>UI L4B Learn</b>
      <h1>Colour contrast and the WCAG thresholds</h1>
    </div>
  )
}

export function IconScene({ g, theme, phone }) {
  const sizes = phone ? ICON_SIZES.filter(([s]) => s <= 180) : ICON_SIZES
  return (
    <div className={phone ? 'gp-icons is-phone' : 'gp-icons'} style={themeVars(theme)} role="img" aria-label="App icon on your gradient at each store size">
      <div>
        <h2>App icon</h2>
        <p>Each size the stores and home screens ask for, at true size. The 1024 master is shown at 240.</p>
      </div>
      <div className="gp-row">
        {sizes.map(([size, shown]) => (
          <figure key={size}><Icon g={g} size={shown} />{size} px</figure>
        ))}
      </div>
      {!phone && (
        <>
          <div>
            <h2>On a home screen</h2>
            <p>60 px, on a light and a dark wallpaper.</p>
          </div>
          <div className="gp-row">
            {['light', 'dark'].map((mode) => (
              <div key={mode} className="gp-wall" style={{ background: mode === 'light' ? '#F2F1EC' : '#1C1D21' }}>
                {[0, 1, 2, 3].map((i) => (i === 1
                  ? <Icon key={i} g={g} size={60} font={20} />
                  : <span key={i} className="gp-ghost" style={{ background: mode === 'light' ? '#DAD8CF' : '#33353B' }} />))}
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  )
}

export function SpecScene({ g, theme, name, phone, wide }) {
  const strip = specStrip(g.stops, g.oklch)
  const hexes = specHexes(g.stops)
  const note = specSampledNote(g.stops)
  return (
    <div className={`gp-spec${phone ? ' is-phone' : ''}${wide ? ' is-wide' : ''}`} style={themeVars(theme)} role="img" aria-label={`${name} spec card`}>
      <div className="gp-bar" style={{ background: g.paint, backgroundBlendMode: g.blend }} />
      <div>
        <h3>{name}</h3>
        <p className="gp-sub">{specTypeLine(g.type, g.angle, g.oklch)}{note ? `. ${note}` : ''}</p>
        <div className="gp-sw">{strip.map((h, i) => <i key={i} style={{ background: h }} />)}</div>
        <div className="gp-sw gp-sw--hex">{strip.map((h, i) => <span key={i}>{h}</span>)}</div>
        <p className="gp-sub">Stops: {hexes.join(', ')}</p>
      </div>
      <div>
        <h3>White text on each sample</h3>
        <table>
          <tbody>
            {strip.map((h, i) => (
              <tr key={i}><td>{[0, 25, 50, 75, 100][i]}%</td><td className="gp-mono">{h}</td><td className="gp-r">{ratioText(h)}</td></tr>
            ))}
          </tbody>
        </table>
      </div>
      <pre>{g.cssCode.replace(/url\("data:[^"]+"\)/, 'url("data:…")')}</pre>
    </div>
  )
}

