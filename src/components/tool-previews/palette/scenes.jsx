// The Palette preview's three scenes: UI L4B's own Brand kits screen, its Learn article and its
// social card, painted with the user's palette. Scenes read only the --p-* roles painted on
// their root (tokens.js), and every number printed is worked out from those roles.
//
// A scene is a picture: no focusable elements, so the stage never adds tab stops. `data-role`
// marks what a legend colour paints; the roles layer in PreviewStage traces one at a time.
import ToolIcon from '../../tool/ToolIcon'
import { paintVars, chartRows, worstColour, CHART_MAX } from './tokens.js'
import KettlebirdSite from './kettlebird/KettlebirdSite.jsx'
import TidemarkHotel from './tidemark/TidemarkHotel.jsx'
import TradeDashboard from './trade/TradeDashboard.jsx'
import { paintedFills as tradePainted } from './trade/tradeVars.js'
import { paintedFills as tidemarkPainted } from './tidemark/tidemarkVars.js'
import LowTidePoster from './lowtide/LowTidePoster.jsx'
import BigTuesdayPost from './bigtuesday/BigTuesdayPost.jsx'
import { paintedFills as lowTidePainted } from './lowtide/lowtideVars.js'
import { paintedFills as bigTuesdayPainted } from './bigtuesday/bigTuesdayVars.js'
import '../../../styles/tool-previews/palette-scenes.css'

// The few glyphs ToolIcon does not carry. 24-unit box, 1.5 stroke, as ToolIcon draws.
const GLYPHS = {
  'squares-four': <><rect x="3.75" y="3.75" width="6.75" height="6.75" rx=".75" /><rect x="13.5" y="3.75" width="6.75" height="6.75" rx=".75" /><rect x="3.75" y="13.5" width="6.75" height="6.75" rx=".75" /><rect x="13.5" y="13.5" width="6.75" height="6.75" rx=".75" /></>,
  palette: <><path d="M12 3.75a8.25 8.25 0 1 0 0 16.5 1.88 1.88 0 0 0 1.4-3.13 1.88 1.88 0 0 1 1.4-3.12h2.2A3.75 3.75 0 0 0 20.8 10.5C20.8 6.7 16.9 3.75 12 3.75Z" /><circle cx="7.5" cy="11.25" r=".75" /><circle cx="10.5" cy="7.5" r=".75" /><circle cx="15" cy="7.5" r=".75" /></>,
  compass: <><circle cx="12" cy="12" r="9" /><path d="m15.75 8.25-1.9 5.6-5.6 1.9 1.9-5.6Z" /></>,
  list: <><path d="M3.75 6.75h16.5" /><path d="M3.75 12h16.5" /><path d="M3.75 17.25h16.5" /></>,
}

function Ico({ name }) {
  if (GLYPHS[name]) {
    return (
      <svg className="pp-i" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
        {GLYPHS[name]}
      </svg>
    )
  }
  return <ToolIcon name={name} size={20} className="pp-i" />
}

const Swatch = ({ a, b, c }) => (
  <span className="pp-sw"><i style={{ background: a }} /><i style={{ background: b }} /><i style={{ background: c }} /></span>
)

/** A scene's root: paints the roles, names the scene for a screen reader. */
function Root({ t, name, theme, className, children, fixed }) {
  return (
    <div
      className={`pps ${className || ''}`}
      style={{ ...paintVars(t), ...(fixed || {}) }}
      role="img"
      aria-label={`${name} preview using your palette, ${theme} theme`}
    >
      {children}
    </div>
  )
}

/** The "Text on this background" chart: each colour as text on the page colour. */
function Chart({ t, theme }) {
  const x = (v) => (Math.min(v, CHART_MAX) / CHART_MAX) * 100
  return (
    <div className="pp-card pp-chart" data-chart>
      <div className="pp-h3">Text on this background</div>
      <p className="pp-s pp-muted">Each colour as text on the page colour.</p>
      <div className="pp-bars">
        {chartRows(t, { dark: theme === 'dark' }).map((r) => (
          <div className="pp-bar-row" key={r.key}>
            <span>{r.name}</span>
            <span className="pp-tr">
              <b data-role={['secondary', 'accent', 'deep', 'primary'].includes(r.key) ? r.key : undefined} style={{ width: `${x(r.ratio)}%`, background: r.colour }} />
              <i className="pp-rule" style={{ left: `${x(3)}%` }} />
              <i className="pp-rule" style={{ left: `${x(4.5)}%` }} />
            </span>
            <span className="pp-v" data-pass={r.passes ? 'yes' : 'no'} data-ratio={r.key}>{r.text}</span>
          </div>
        ))}
      </div>
      <p className="pp-muted pp-note">Dashed lines: 3:1 for large text, 4.5:1 for body text.{theme === 'dark' && ' Deep is the page colour in dark, so it is left out.'}</p>
    </div>
  )
}

function Alert({ t }) {
  const w = worstColour(t)
  if (!w.fails) return null
  return (
    <div className="pp-alert" data-role="status" data-alert>
      <Ico name="warning" />
      <div><b>{w.name} is {w.text} on this background.</b> Use it for fills and icons, not body text.</div>
    </div>
  )
}

const KITS = [
  ['Toolbook', '4 of 4', 'ok', 'Exported', ['primary', 'accent', 'deep']],
  ['Foundry', '4 of 4', 'ok', 'Exported', ['secondary', 'subtle', 'deep']],
  ['Fieldwork', '3 of 4', 'warn', 'Contrast to fix', ['accent', 'primary', 'subtle']],
  ['Daybook', '2 of 4', 'neu', 'Draft', ['deep', 'secondary', 'subtle']],
]

const EXPORTS = [
  ['Toolbook', 'Figma kit', KITS[0][4]],
  ['Foundry', 'Adobe kit', KITS[1][4]],
  ['Fieldwork', 'Code tokens', KITS[2][4]],
]

export function AppScene({ t, theme, phone }) {
  if (phone) return <PhoneApp t={t} theme={theme} />
  return (
    <Root t={t} theme={theme} name="App screen" className="pp-app">
      <aside>
        <div className="pp-wm">UI L4B</div>
        <span><Ico name="squares-four" />Dashboard</span>
        <span><Ico name="palette" />Tools</span>
        <span className="pp-on" data-role="subtle"><Ico name="swatches" />Brand kits</span>
        <span><Ico name="compass" />Discover</span>
        <span><Ico name="sliders-horizontal" />Settings</span>
      </aside>
      <div className="pp-main">
        <div className="pp-hd">
          <div><div className="pp-h1">Brand kits</div><p className="pp-muted">Four kits. Each one holds colour, type, icons and a logo.</p></div>
          <span className="pp-sp" />
          <span className="pp-btn pp-sec">Import</span>
          <span className="pp-btn pp-pri" data-role="primary"><Ico name="plus" />New kit</span>
        </div>
        <div>
          <div className="pp-tabsx"><span className="pp-on" data-role="primary">All</span><span>Exported</span><span>Drafts</span></div>
          <div className="pp-card pp-krows">
            <table className="pp-k">
              <thead><tr><th>Kit</th><th>Parts set</th><th>Status</th><th /></tr></thead>
              <tbody>
                {KITS.map(([name, parts, tone, label, sw], i) => (
                  <tr key={name}>
                    <td><Swatch a={t[sw[0]]} b={t[sw[1]]} c={t[sw[2]]} /><b>{name}</b></td>
                    <td>{parts}</td>
                    <td><span className={`pp-bdg pp-${tone}`} data-role={tone === 'neu' ? undefined : 'status'}>{label}</span></td>
                    <td><span className="pp-lnk" data-role={i === 0 && t.link === t.primary ? 'primary' : undefined}>Open</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="pp-fld">
            <label>Kit name</label>
            <div className="pp-in pp-focus" data-role="primary">Fieldwork</div>
            <small className="pp-muted">Shown on the cover of the exported book.</small>
          </div>
          <div className="pp-exports">
            <div className="pp-h2">Exports</div>
            <div className="pp-card">
              {EXPORTS.map(([name, format, sw], i) => (
                <div className="pp-erow" key={name}>
                  <Swatch a={t[sw[0]]} b={t[sw[1]]} c={t[sw[2]]} />
                  <span className="pp-n"><b>{name}</b><span className="pp-muted">{format}</span></span>
                  <span className="pp-btn pp-sec">Download</span>
                  {i === 0 && <span className="pp-btn pp-pri" data-role="primary">Export kit</span>}
                </div>
              ))}
            </div>
          </div>
        </div>
        <div className="pp-col">
          <Chart t={t} theme={theme} />
          <Alert t={t} />
        </div>
      </div>
    </Root>
  )
}

function PhoneApp({ t, theme }) {
  return (
    <Root t={t} theme={theme} name="App screen" className="pp-ph">
      <div className="pp-top"><b>UI L4B</b><Ico name="list" /></div>
      <div className="pp-pad">
        <div><div className="pp-h1">Brand kits</div><p className="pp-muted pp-sub">Four kits. Each holds colour, type, icons and a logo.</p></div>
        <span className="pp-btn pp-pri pp-wide" data-role="primary"><Ico name="plus" />New kit</span>
        <div className="pp-card">
          {KITS.filter((k) => k[0] !== 'Foundry').map(([name, , tone, label, sw]) => (
            <div className="pp-krow" key={name}>
              <Swatch a={t[sw[0]]} b={t[sw[1]]} c={t[sw[2]]} /><span className="pp-n">{name}</span>
              <span className={`pp-bdg pp-${tone}`} data-role={tone === 'neu' ? undefined : 'status'}>{label}</span>
            </div>
          ))}
        </div>
        <Chart t={t} theme={theme} />
        <Alert t={t} />
      </div>
    </Root>
  )
}

export function PageScene({ t, theme, phone }) {
  return (
    <Root t={t} theme={theme} name="Web page" className={phone ? 'pp-web pp-web-ph' : 'pp-web'}>
      <nav>
        <span className="pp-wm">UI L4B</span>
        {!phone && <><span>Tools</span><span>Discover</span><span className="pp-on">Learn</span><span>Plans</span></>}
        <span className="pp-sp" />
        <span className="pp-btn pp-pri" data-role="primary">Start free</span>
      </nav>
      <div className="pp-hero" data-role="deep">
        <small>Learn, colour</small>
        <div className="pp-h1">Colour contrast and the WCAG thresholds</div>
        <p>The WCAG contrast thresholds (4.5:1, 3:1 and 7:1), the relative-luminance formula behind them, what counts as large text, and what a ratio cannot see.</p>
      </div>
      <div className="pp-body">
        {!phone && (
          <div className="pp-toc">
            <span className="pp-on" data-role="accent">Thresholds</span><span>Large text</span><span>The formula</span><span>A field’s edge</span><span>Blind spots</span>
          </div>
        )}
        <article>
          <div className="pp-h2">Body text needs 4.5:1. Large text needs 3:1.</div>
          <p>The ratio compares lightness, and green does most of the work. A pass can still be hard to read, so check the pair at the size it will really be used, on the screen it will really be read on. <span className="pp-lnk" data-role={t.link === t.primary ? 'primary' : undefined}>Open the Contrast Checker</span>.</p>
          <div className="pp-callout" data-role="subtle"><b>Large means 24px, or 18.66px in bold.</b>Anything smaller counts as body text and needs the higher ratio.</div>
        </article>
        {!phone && (
          <div className="pp-card pp-check">
            <div className="pp-h3">Check a pair</div>
            <p className="pp-muted">Paste two colours and see the ratio and the rule it meets.</p>
            <span className="pp-btn pp-sec">Contrast Checker</span>
          </div>
        )}
      </div>
    </Root>
  )
}

// On a phone the card is drawn at the 4:5 social size, 390 by 488, so it reads at actual size.
export const CARD_PHONE = { width: 390, height: 488 }

export function CardScene({ t, theme, phone }) {
  return (
    <Root t={t} theme={theme} name="Social card" className={phone ? 'pp-soc pp-soc-ph' : 'pp-soc'} fixed={phone ? CARD_PHONE : { width: 1200, height: 630 }}>
      <span className="pp-wm" data-role="deep">UI L4B</span>
      <div className="pp-h1">Body text needs 4.5:1.</div>
      <i className="pp-rule" data-role="accent" />
      <p>Learn, colour contrast</p>
    </Root>
  )
}

const NOT_USED = 'not used here'

/**
 * The scenes, in the order the index list shows them (grouped: Web, Product, Print and social).
 * `width` and `height` are the logical size; `group`, `line2` and `subtitle` feed the index layout;
 * `where` says what each legend colour paints in the scene.
 */
export const PALETTE_SCENES = [
  {
    // Painted from `roles` (derivePaletteRoles), not `t`; the stage draws a browser bar over it on desktop.
    id: 'kettlebird-site', name: 'Website', hint: 'Kettlebird', width: 1280, height: 756, fill: true, Scene: KettlebirdSite, usesRoles: true,
    frame: { kind: 'browser', address: 'kettlebird.com.au' },
    group: 'Web', line2: 'Kettlebird, 1280 px', subtitle: 'Kettlebird, drinks website',
    where: { primary: 'Extra Time, button', secondary: 'Home Stretch', accent: 'Second Wind', subtle: 'page, plate', deep: 'text, ticker', status: NOT_USED },
  },
  {
    // Painted from `roles`; the stage draws a browser bar over it on desktop. Two photographs, UI L4B's own samples.
    id: 'tidemark', name: 'Hotel site', hint: 'Tidemark', width: 1280, height: 900, fill: true, Scene: TidemarkHotel, usesRoles: true, painted: tidemarkPainted, note: 'Branding project: Tidemark House. Sample content.',
    frame: { kind: 'browser', address: 'tidemark.example' },
    group: 'Web', line2: 'Tidemark House, 1280 px', subtitle: 'Tidemark House, hotel website',
    where: { primary: 'booking bar', secondary: 'tint behind Slow days', accent: 'room prices', subtle: 'page', deep: 'close band, footer', status: NOT_USED },
  },
  {
    // Desktop only, like the card: no Device switch, and the stage shows its width as text. Below 1440 the
    // 390 px layout (cards instead of a table) is drawn at actual size, so no text is scaled under 12 px.
    id: 'trade', name: 'Orders dashboard', hint: 'Kettlebird Trade', width: 1280, height: 860, fill: true, Scene: TradeDashboard, usesRoles: true, desktopOnly: true, painted: tradePainted, note: 'Branding project: Kettlebird Trade. Sample content.',
    group: 'Web', line2: 'Kettlebird Trade, 1280 px', subtitle: 'Kettlebird Trade, orders dashboard',
    where: { primary: 'New order, Extra Time', secondary: 'Home Stretch', accent: 'Second Wind', subtle: 'sidebar', deep: 'bulk bar', status: 'status words' },
  },
  {
    // A printed sheet: `fixed` means one medium at one size (no Device switch, never the 390 layout), drawn whole and
    // scaled to fit like the card. The stage's label reads "1190 × 1684 px, shown at N%"; `medium` names the sheet.
    id: 'lowtide', name: 'Poster', hint: 'Low Tide', width: 1190, height: 1684, fill: false, Scene: LowTidePoster, usesRoles: true, fixed: true, medium: 'A2 poster',
    painted: lowTidePainted, textRoles: ['secondary'], note: 'Branding project: Low Tide Sessions. Sample content.',
    group: 'Print and social', line2: 'Low Tide Sessions, A2', subtitle: 'Low Tide Sessions, A2 poster',
    where: { primary: 'sun, reflection', secondary: 'sky, title', accent: 'tide line', subtle: NOT_USED, deep: 'sea, line-up', status: NOT_USED },
  },
  {
    id: 'bigtuesday', name: 'Social post', hint: 'Big Tuesday', width: 1120, height: 600, fill: true, wholeScreen: true, Scene: BigTuesdayPost, usesRoles: true,
    painted: bigTuesdayPainted, textRoles: ['primary', 'secondary', 'accent'], note: 'Branding project: Big Tuesday. Sample content.',
    group: 'Print and social', line2: 'Big Tuesday, 4 pictures', subtitle: 'Big Tuesday, social post',
    where: { primary: 'logo picture, avatar', secondary: 'big slice, menu', accent: 'ring, Tuesday deal', subtle: NOT_USED, deep: 'slices, type', status: NOT_USED },
  },
  {
    id: 'page', name: 'Web page', hint: 'Article', width: 1280, height: 900, fill: true, Scene: PageScene,
    group: 'UI L4B', line2: 'Learn article, 1280 px', subtitle: 'Learn article, web page',
    where: { primary: 'Start free, link', secondary: NOT_USED, accent: 'topic tab', subtle: 'callout', deep: 'hero', status: NOT_USED },
  },
  {
    id: 'app', name: 'App screen', hint: 'UI', width: 1280, height: 800, fill: true, Scene: AppScene,
    group: 'UI L4B', line2: 'Brand kits, 1280 px', subtitle: 'Brand kits, app screen',
    where: { primary: 'New kit, tabs, chart', secondary: 'chart', accent: 'chart', subtle: 'nav', deep: 'chart', status: 'badges, alert' },
  },
  {
    id: 'card', name: 'Social card', hint: '1200 × 630', width: 1200, height: 630, fill: false, Scene: CardScene,
    group: 'UI L4B', line2: '1200 × 630', subtitle: 'Social card, 1200 × 630',
    where: { primary: NOT_USED, secondary: NOT_USED, accent: 'rule', subtle: NOT_USED, deep: 'wordmark', status: NOT_USED },
  },
]

/** Today's three scenes in today's order, for surfaces that keep the right-hand rail (Gallery). */
export const PALETTE_SCENES_CLASSIC = ['app', 'page', 'card'].map((id) => PALETTE_SCENES.find((s) => s.id === id))
