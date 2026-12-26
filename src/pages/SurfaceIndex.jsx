import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import PillNav from '../components/PillNav'
import { useIsAdmin } from '../hooks/useIsAdmin'
import { useFontCatalog } from '../hooks/useFontCatalog'
import { DISCOVER_GROUPS, DISCOVER_LIBRARIES, LEARN_ROADMAP } from '../data/toolTree'
import LearnGuideIndex from '../components/LearnGuideIndex'
import { LEARN_ARTICLES } from '../data/learnIndex'
import { readCommunitySubmissions } from '../utils/communitySubmissions'
import { LIBRARY_PALETTE_ROWS } from '../data/paletteLibrary'
import { LIBRARY_GRADIENT_ROWS } from '../data/gradientLibrary'
import { gradientCss } from '../data/gradientGallery'
import { LIBRARY_TOTALS } from '../data/libraryTotals'
import { BUTTON_ITEMS, buttonCss } from '../data/buttonLibrary'
import { startersForDay } from '../data/dailyStarters'
import { ICON_START, UIL4B_BODIES } from '../components/home/try/uil4bIcons'
import { FALLBACK_FONTS } from '../data/fallbackFonts'
import { loadFont, fontStack } from '../utils/googleFonts'
import { contrastRatio } from '../utils/colors'
// This page is lazy, so its sheet rides its chunk and never the entry
// stylesheet (tests/unit/home-asset-budget.test.js).
import '../styles/pages/surface.css'

const DISCOVER_LIVE = DISCOVER_LIBRARIES.length
// The Button Library can be held back (`held` on its row in data/toolTree.js); the second row then holds two doors.
const BUTTONS_OPEN = DISCOVER_LIBRARIES.some((g) => g.id === 'button-library')
const DISCOVER_SOON = DISCOVER_GROUPS.filter((g) => g.soon).length

const SURFACES = {
  discover: {
    title: 'Discover',
    hint: `${DISCOVER_LIVE} libraries open · ${DISCOVER_SOON} still being built`,
    liveHint: `${DISCOVER_LIVE} libraries open`,
    gridTitle: 'All libraries',
  },
  learn: {
    title: 'Learn',
    groups: LEARN_ROADMAP,
    hint: `${LEARN_ARTICLES.length} guides. Every figure is cited or measured on the page.`,
    gridTitle: 'Topics still being written.',
    gridLede: "These topics aren't written yet.",
  },
}

// Plate samples: the first free rows of each library, as the library lists them.
const PLATE_PALETTES = LIBRARY_PALETTE_ROWS.slice(0, 3)
const PLATE_GRADIENTS = LIBRARY_GRADIENT_ROWS.slice(0, 3)
const PLATE_ICONS = ICON_START.slice(0, 6)
const PLATE_BUTTONS = ['solid', 'outline']
  .map((id) => BUTTON_ITEMS.find((b) => b.id === id))
  .filter(Boolean)
const PLATE_BUTTON_CSS = PLATE_BUTTONS
  .map((item) => buttonCss(item, {}, { scope: '.srf-btns' }))
  .join('\n')

const DARK_INK = '#060607'
const LIGHT_INK = '#EFEEEA'
const inkOn = (hex) => (contrastRatio(hex, LIGHT_INK) >= contrastRatio(hex, DARK_INK) ? LIGHT_INK : DARK_INK)

function Go({ small }) {
  return (
    <span className={small ? 'srf-go srf-go--s' : 'srf-go'} aria-hidden="true">
      <svg className="srf-go-a" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M7 17L17 7M8 7h9v9" />
      </svg>
    </span>
  )
}

function Door({ id, group, count, plate, plateClass = 'srf-plate--raised', names, className = '' }) {
  if (!group) return null
  return (
    <div className={`srf-door surface-card ${className}`.trim()}>
      <div className={`srf-plate ${plateClass}`} aria-hidden="true">{plate}</div>
      {names}
      <Link className="srf-door-t surface-card--link" to={group.route} aria-describedby={`${id}-d`}>
        <span className="surface-card-title">{group.label}</span>
        <Go />
      </Link>
      {count && <span className="srf-meta srf-door-c">{count}</span>}
      <span className="srf-door-d" id={`${id}-d`}>{group.desc}</span>
    </div>
  )
}

function PalettePlate() {
  return (
    <div className="srf-set">
      {PLATE_PALETTES.map((p) => (
        <div className="srf-pal" key={p.id}>
          {p.colors.map((c, i) => (
            <span className="srf-stop" key={`${c}-${i}`} style={{ background: c }}>
              {i === 0 && <span className="srf-hex" style={{ color: inkOn(c) }}>{c}</span>}
            </span>
          ))}
        </div>
      ))}
    </div>
  )
}

function GradientPlate() {
  return (
    <div className="srf-set">
      {PLATE_GRADIENTS.map((g) => (
        <span className="srf-tile" key={g.id} style={{ backgroundImage: gradientCss(g.type, g.angle, g.stops) }} />
      ))}
    </div>
  )
}

const Names = ({ rows }) => (
  <div className="srf-names" aria-hidden="true">
    {rows.map((r) => <span className="srf-nm" key={r.id}>{r.name}</span>)}
  </div>
)

function ButtonPlate() {
  return (
    <div className="srf-btns">
      <style>{PLATE_BUTTON_CSS}</style>
      {PLATE_BUTTONS.map((item) => (
        <span className={item.cls} key={item.id}>{item.label}</span>
      ))}
    </div>
  )
}

function FontPlate() {
  const { fonts } = useFontCatalog()
  const families = (fonts.length ? fonts : FALLBACK_FONTS).slice(0, 3)
  const key = families.map((f) => f.family).join('|')
  useEffect(() => {
    families.forEach((f) => { loadFont(f.family, [500]) })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])
  return (
    <div className="srf-fonts">
      {families.map((f) => (
        <span key={f.family} style={{ fontFamily: fontStack(f) }}>{f.family}</span>
      ))}
    </div>
  )
}

function IconPlate() {
  return (
    <div className="srf-icons">
      {PLATE_ICONS.map((id) => (
        <span key={id}>
          <svg viewBox="0 0 256 256" fill="currentColor" focusable="false" dangerouslySetInnerHTML={{ __html: UIL4B_BODIES[id] }} />
        </span>
      ))}
    </div>
  )
}

// Copy from the daily tile (audit DS2): top-left of the plate, on hover and focus for a mouse and
// always there for touch. It sits over the plate and takes no room. "Copied" shows on the button
// for 1.5 s, and a toast says what went on the clipboard.
function TodayCopy({ item }) {
  const [copied, setCopied] = useState(false)
  const timer = useRef(0)
  useEffect(() => () => clearTimeout(timer.current), [])
  if (!item.copy) return null
  const say = (message, type) => window.dispatchEvent(new CustomEvent('uil4b:toast', { detail: { message, type } }))
  const run = async () => {
    try {
      await navigator.clipboard.writeText(item.copy.text)
    } catch {
      say('Couldn’t copy. Try again.', 'error')
      return
    }
    say(`Copied ${item.name}`, 'success')
    setCopied(true)
    clearTimeout(timer.current)
    timer.current = setTimeout(() => setCopied(false), 1500)
  }
  return (
    <button
      type="button"
      className={`srf-td-copy${copied ? ' is-copied' : ''}`}
      onClick={run}
      aria-label={copied ? `Copied ${item.name}` : `${item.copy.label}: ${item.name}`}
    >
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        {copied
          ? <path d="m5 12.5 4.5 4.5L19 7.5" />
          : <><rect x="9" y="9" width="11" height="11" rx="2" /><path d="M5 15V6a2 2 0 0 1 2-2h9" /></>}
      </svg>
      <span className="srf-td-copy-label" aria-hidden="true">{copied ? 'Copied' : item.copy.label}</span>
    </button>
  )
}

function TodayDiscover() {
  const items = useMemo(() => startersForDay(new Date()), [])
  return (
    <section className="srf-today" aria-labelledby="srf-today-h">
      <h2 className="srf-tt" id="srf-today-h">Picked for today</h2>
      <p className="srf-tl">Two gradients and two palettes, different each day. Each loads in its tool with the colours already in.</p>
      <ul className="srf-td">
        {items.map((t) => (
          <li className="srf-door srf-door--today" key={t.id}>
            <div className="srf-plate" aria-hidden="true" style={{ background: t.art }} />
            <TodayCopy item={t} />
            <span className="srf-td-n">{t.name}</span>
            <Link className="srf-td-l srf-door-t" to={t.to} aria-label={`Open in ${t.opens}: ${t.name}`}>
              Open in {t.opens}
              <Go small />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}

export default function SurfaceIndex({ surface }) {
  const s = SURFACES[surface] || SURFACES.discover
  const { isAdmin } = useIsAdmin()
  // Discover names what is in it, so a visitor can tell the libraries before the daily picks.
  const hint = isAdmin ? s.hint : (surface === 'discover' ? `Palettes, gradients, ${BUTTONS_OPEN ? 'buttons, ' : ''}fonts and icons, ready to copy.` : (s.liveHint || s.hint))
  useEffect(() => {
    if (surface === 'discover') readCommunitySubmissions()
  }, [surface])

  const byId = (id) => DISCOVER_GROUPS.find((g) => g.id === id)
  const community = byId('inspiration')
  const collections = byId('collections')
  const roadmap = (s.groups || []).filter((g) => isAdmin || !g.soon)

  return (
    <div className={`home srf srf--${surface}`}>
      <PillNav />

      <main id="main" className="srf-wrap" tabIndex={-1}>
        <header className="home-hero home-hero--surface srf-head">
          <h1 className="home-hero-h1 srf-h1">{s.title}</h1>
          {hint && <p className="home-hero-hint srf-hint">{hint}</p>}
        </header>

        {surface === 'learn' && (
          <section className="srf-sec" aria-labelledby="surface-guides-heading">
            <h2 className="srf-h2 srf-h2--q" id="surface-guides-heading">Why colour and type behave the way they do on screen.</h2>
            <div className="srf-after">
              <LearnGuideIndex />
            </div>
          </section>
        )}

        {surface === 'discover' && (
          <>
            <TodayDiscover />
            <section className="srf-sec" aria-labelledby="surface-grid-heading">
              <h2 className="srf-tt" id="surface-grid-heading">{s.gridTitle}</h2>
              <div className="srf-after">
                <div className="srf-row1">
                  <Door
                    id="srf-d1"
                    group={byId('palette-library')}
                    count={`${LIBRARY_TOTALS.palettes} palettes`}
                    plate={<PalettePlate />}
                    names={<Names rows={PLATE_PALETTES} />}
                  />
                  <Door
                    id="srf-d2"
                    group={byId('gradient-gallery')}
                    count={`${LIBRARY_TOTALS.gradients} gradients`}
                    plate={<GradientPlate />}
                    names={<Names rows={PLATE_GRADIENTS} />}
                  />
                </div>
                <div className={BUTTONS_OPEN ? 'srf-row2' : 'srf-row2 srf-row2--pair'}>
                  <Door
                    id="srf-d3"
                    className="srf-door--btn"
                    group={byId('button-library')}
                    count={`${BUTTON_ITEMS.length} designs`}
                    plate={<ButtonPlate />}
                    plateClass="srf-plate--s srf-plate--l2"
                  />
                  <Door
                    id="srf-d4"
                    className="srf-door--font"
                    group={byId('font-gallery')}
                    plate={<FontPlate />}
                    plateClass="srf-plate--s srf-plate--raised"
                  />
                  <Door
                    id="srf-d5"
                    className="srf-door--ico"
                    group={byId('icon-library')}
                    plate={<IconPlate />}
                    plateClass="srf-plate--s srf-plate--raised"
                  />
                </div>
                {community && (
                  <p className="srf-also">
                    Also in Discover: <Link to={community.route}>{community.label}</Link>. {community.desc}
                  </p>
                )}
                {isAdmin && collections && (
                  <p className="srf-also srf-also--2">
                    <span className="srf-also-nl">{collections.label}</span>. {collections.desc}
                    <span className="srf-meta srf-soon">Soon</span>
                  </p>
                )}
              </div>
            </section>
          </>
        )}

        {surface === 'learn' && roadmap.length > 0 && (
          <section className="srf-sec" aria-labelledby="surface-grid-heading">
            <h2 className="srf-h2" id="surface-grid-heading">{s.gridTitle}</h2>
            {s.gridLede && <p className="srf-lede">{s.gridLede}</p>}
            <ul className="srf-after lidx-soon-list">
              {roadmap.map((g) => (
                <li className="lidx-soon" key={g.id}>
                  <span className="lidx-soon-t">{g.label}</span>
                  <span className="srf-meta">Soon</span>
                  <span className="lidx-soon-d">{g.desc}</span>
                </li>
              ))}
            </ul>
          </section>
        )}
      </main>
    </div>
  )
}
