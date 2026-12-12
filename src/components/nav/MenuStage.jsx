import { Link } from 'react-router-dom'
import { useAuth } from '../../contexts/AuthContext'
import { useWorkspace } from '../../contexts/WorkspaceContext'
import { TOOLS } from '../../data/tools'
import { CREATE_TOOL_SEARCH } from '../../data/toolIndex'
import { inkFor } from '../../utils/styleGuideExport'
import { contrastRatio } from '../../utils/colors'
import { BRAND_KIT_IS_FOOT_LINK, menuPromo } from './menuModel'
import { contrastGrade, formatRatio } from './menuBrand'
import { MenuGlyph } from './MenuVisuals'
import DiscoverRecommended from './DiscoverRecommended'
import LearnRecommended from './LearnRecommended'

export function PinStar({ tool }) {
  const { pinned, togglePinned } = useWorkspace()
  const isPinned = pinned.includes(tool.id)
  return <button type="button" className="mx-pin" aria-pressed={isPinned} aria-label={`${isPinned ? 'Unpin' : 'Pin'} ${tool.name || tool.label}`} onClick={() => togglePinned(tool.id)} data-pnav-menuitem><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-3-5.6 3 1.1-6.2L3 9.6l6.2-.9Z" /></svg></button>
}

export function MenuPins({ phone = false, onPick }) {
  const { user } = useAuth()
  const { pinned, recent } = useWorkspace()
  const starters = ['/create/palette', '/create/contrast', '/create/file-converter'].map((path) => TOOLS.find((tool) => tool.path === path)).filter(Boolean)
  const pins = user ? pinned.map((id) => TOOLS.find((tool) => tool.id === id)).filter(Boolean) : starters
  const last = TOOLS.find((tool) => tool.id === recent[0])
  const title = user ? 'Pinned' : 'Three to try first'
  if (phone) return <><p className="mx-sh-lab">{title}</p><div className="mx-sh-pins rail-overflow">{pins.map((tool) => <Link key={tool.id} to={tool.path} onClick={onPick}>{tool.label}</Link>)}{!pins.length && <span>Star a tool to pin it here.</span>}</div></>
  const list = (tools) => <ul className="mx-st-list">{tools.map((tool) => <li key={tool.id}><Link to={tool.path} onClick={onPick} data-pnav-menuitem>{tool.label}</Link><PinStar tool={tool} /></li>)}</ul>
  return <><section className="mx-st-sec"><h3 className="mx-st-h">{title}</h3>{pins.length ? list(pins) : <p className="mx-st-sub">Star a tool to pin it here.</p>}</section>{user && <section className="mx-st-sec"><h3 className="mx-st-h">Last used</h3>{last ? list([last]) : <p className="mx-st-sub">Your last tool will appear here.</p>}</section>}</>
}

function Ramp({ brand }) {
  return <><div className="mx-o-ramp">{brand.ramp.map((hex, i) => <i key={i} style={{ background: hex }} />)}</div><div className="mx-o-labels"><span>50</span><span>{brand.names[0]}</span><span>900</span></div></>
}

function Output({ row, brand }) {
  const id = row.id
  const name = brand.name
  const colors = brand.colors.slice(0, 5)
  const note = (text) => <p className="mx-o-note">{text}</p>
  if (id === 'palette' || id === 'palette-library') return <div className="mx-o-sw">{Array.from({ length: 5 }, (_, i) => {
    const at = i % colors.length
    const hex = colors[at]
    return <div key={i} style={{ background: hex, color: inkFor(hex).ink }}><b>{brand.names[at]}</b><span>{hex.toUpperCase()}</span></div>
  })}</div>
  if (id === 'tint' || id === 'learn-brand-colour') return <Ramp brand={brand} />
  if (id === 'semantic') return <><div className="mx-o-chips">{['Success', 'Warning', 'Error', 'Info'].map((label, i) => {
    const hex = colors[i % colors.length]
    return <span className="mx-o-chip" key={label} style={{ background: hex, color: inkFor(hex).ink }}><i />{label}</span>
  })}</div>{note(<>Palette roles, with text ink chosen for each fill. Lowest contrast: <b>{formatRatio(Math.min(...colors.map((hex) => inkFor(hex).ratio)))}</b>.</>)}</>
  if (id === 'gradient' || id === 'gradient-gallery') {
    const css = `linear-gradient(90deg in oklab, ${brand.accent}, ${brand.second})`
    return <><div className="mx-o-grad" style={{ background: css }} /><p className="mx-o-code">{css}</p></>
  }
  if (id === 'contrast' || id === 'learn-colour-contrast') return <><div className="mx-o-big">{formatRatio(brand.ratio)}</div>{note(<>{brand.names[0]} on {brand.names[1]}: <b>{contrastGrade(brand.ratio)}</b>.</>)}{note(<>Suggested ink on {brand.names[0]}: <b>{formatRatio(inkFor(brand.accent).ratio)}</b>.</>)}</>
  if (id === 'font-gallery') return <div className="mx-o-faces">{[brand.heading, 'Big Shoulders Display', brand.body].map((font, i) => <div key={i} style={{ fontFamily: `"${font}"` }}>{name}<small>{font}</small></div>)}</div>
  if (id === 'font-pair') return <><div className="mx-pair-heading" style={{ fontFamily: `"${brand.heading}"` }}>{name}, in your own words.</div><p className="mx-pair-body" style={{ fontFamily: `"${brand.body}"` }}>A clear heading and body pair for everything you make.</p><div className="mx-o-pair"><span>{brand.heading}</span><span>{brand.body}</span></div></>
  if (id === 'type-scale' || id === 'learn-type-scales') return <><div className="mx-o-scale">{brand.scale.map((size, i) => <div key={i}><span style={{ fontSize: Math.min(size, 40) }}>Aa</span><small>{size}px</small></div>)}</div>{note(<><b>{brand.scaleBase}px</b> base, ratio <b>{brand.scaleRatio}</b>.</>)}</>
  if (id === 'icons' || id === 'icon-library') return <><div className="mx-o-icons" style={{ color: brand.accent }}>{['icons', 'emoji', 'help', 'inspiration', 'collections', 'button-library'].map((key) => <MenuGlyph key={key} row={{ id: key }} />)}</div>{note('Copy as SVG or JSX, in your brand colour.')}</>
  if (id === 'emoji') return <><div className="mx-o-emoji">🧾 📅 ✅ 💸</div>{note('Copy the character or its code point.')}</>
  if (id === 'file-converter') return <><div className="mx-o-file"><div className="mx-f" style={{ borderColor: brand.accent }}><b>image.png</b>Original</div><span>→</span><div className="mx-f" style={{ borderColor: brand.accent }}><b>image.webp</b>Converted</div></div>{note('Example formats. File size depends on the image and quality you choose.')}</>
  if (id === 'ratio') return <div className="mx-o-frames" style={{ color: brand.accent }}>{[[16, 9], [4, 5], [1, 1]].map(([w, h]) => <div key={w} style={{ width: w === 16 ? 104 : 56, aspectRatio: `${w}/${h}`, borderColor: brand.accent }}>{w}:{h}</div>)}</div>
  if (id === 'alt-text') {
    const alt = `An abstract circle in ${brand.name}'s primary colour above a contrasting band.`
    return <div className="mx-o-alt"><div className="mx-ph" style={{ background: brand.accent, '--mx-picture-circle': brand.second, '--mx-picture-band': brand.paper }} /><div>“{alt}”{note(`${alt.length} characters`)}</div></div>
  }
  if (id === 'button-library') return <><div className="mx-o-btns"><span style={{ background: brand.accent, color: inkFor(brand.accent).ink, borderRadius: 99 }}>Get started</span><span style={{ border: `1px solid ${brand.accent}`, borderRadius: 8 }}>Get started</span></div>{note('Hover, focus, pressed and disabled states, built in.')}</>
  if (id === 'learn-typeface-metrics') return <div className="mx-o-guide"><div className="mx-metrics"><span style={{ fontFamily: `"${brand.heading}"` }}>xg</span><span style={{ fontFamily: `"${brand.body}"` }}>xg</span></div>{note('The same size, with different x-heights and proportions.')}</div>
  if (id === 'learn-font-loading') return <div className="mx-o-guide"><div className="mx-loading-periods"><span>Block</span><span>Swap</span><span>Failure</span></div>{note('The three periods every webfont passes through.')}</div>
  if (id === 'learn-colour-spaces') return <><div className="mx-colour-spaces"><i style={{ background: brand.accent }} /><i style={{ background: brand.paper }} /></div>{note(<>Relative contrast between these colours: <b>{formatRatio(contrastRatio(brand.accent, brand.paper))}</b>.</>)}</>
  if (id === 'learn-theme-systems') return <><div className="mx-theme-pair"><span style={{ background: brand.accent, color: inkFor(brand.accent).ink }}>Primary</span><span style={{ background: brand.paper, color: inkFor(brand.paper).ink }}>Surface</span></div>{note('One set of names, with values for each theme.')}</>
  const lines = id === '3d-converter' ? ['Open a model file', 'Choose an output format', 'Convert in your browser'] : id === 'inspiration' ? ['Browse what people have made', 'Save your favourites', 'Submit your own'] : id === 'help' ? ['Start with a palette, then fonts', 'Save a brand to your account', 'Export when you are ready'] : id === 'learn-improving-value-proposition' ? ['What the research supports', 'Value and pricing', 'Trust and defaults', 'Where persuasion becomes a dark pattern'] : ['Clear hierarchy', 'Consistent spacing', 'Readable type and contrast']
  return <div className="mx-o-lines">{lines.map((text) => <div key={text}><MenuGlyph row={{ id: 'principles' }} /><span>{text}</span></div>)}</div>
}

export default function MenuStage({ row, family, section, brand, path, onPick, onBrandKit }) {
  const promo = menuPromo(section)
  if (!row) return <aside className="mx-stage"><div className="mx-st-body">{section.id === 'create' && BRAND_KIT_IS_FOOT_LINK ? <MenuPins onPick={onPick} /> : <><h3 className="mx-st-name">{promo.title}</h3><p className="mx-st-desc">{promo.blurb}</p>{section.id === 'discover' && <DiscoverRecommended path={path} onPick={onPick} />}{section.id === 'learn' && <LearnRecommended path={path} onPick={onPick} />}<div className="mx-st-act">{section.id === 'create' ? <button className="mx-btn" onClick={onBrandKit} data-pnav-menuitem>{promo.cta}</button> : <Link className="mx-btn" to={promo.href} onClick={onPick} data-pnav-menuitem>{promo.cta}</Link>}</div></>}</div></aside>
  const tool = !row.soon && TOOLS.find((tool) => tool.path === row.route)
  const description = row.soon ? 'Coming soon' : CREATE_TOOL_SEARCH[row.id]?.description || row.desc
  return <aside className="mx-stage"><div className="mx-st-body" key={row.id}><p className="mx-st-k">{family}</p><h3 className="mx-st-name">{row.label}</h3><p className="mx-st-desc" id="pnav-readout">{description}</p>{!row.soon && <>{row.mins ? <p className="mx-st-cap mx-st-mins">{row.mins} read</p> : brand.showOutput ? <><div className="mx-st-out" aria-hidden="true"><Output row={row} brand={brand} /></div><p className="mx-st-cap">{brand.sample ? 'Shown on a sample brand' : `Shown on ${brand.name}`}</p></> : <p className="mx-st-cap">Save at least two brand colours to see your output here.</p>}<div className="mx-st-act"><Link className="mx-btn" to={row.route} onClick={onPick} data-pnav-menuitem>Open {row.label}</Link>{tool && <PinStar tool={tool} />}</div></>}</div></aside>
}
