import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { route } from '../../spectrum/spectrumFacts'
import { TOOL_COUNT } from '../../../config/planFacts'
import { logoSvg } from '../../../config/brandLogo'
import HomeFinalCall from '../HomeFinalCall'
import PhonePlans from './PhonePlans'
import Line from './Line'
import { PHONE_ICONS } from './phoneIcons'
import { markOn, mixPalette, onColour, randomPalette } from './phoneColour'
import {
  BAND_NAMES, COLOURS_HEADING, FREE_LINE, COLOURS_LEDE, COLOURS_LINK, NOTE_ALL_KEPT, NOTE_KEEP, NOTE_START, OPENING_PALETTE, PATH_ARROW,
  PATH_OPEN_LOCK, PATH_SHUFFLE, PATH_SHUT_LOCK, PHONE_HEADLINE, PHONE_LEDE,
} from './phoneCopy'
import '../../../styles/pages/home-phone.css'

// THE SALES PAGE ON A PHONE: five colour rows that can be kept or randomised,
// with the page below taking the same colours, then plans and the closing call.
// The first screen's styles are in home-phone-first.css, which is render-blocking
// because the served shell paints it.

const STORE = 'vs-home-phone'

// Kept colours survive a trip to a tool and Back.
function readStored() {
  try {
    const s = JSON.parse(window.sessionStorage.getItem(STORE))
    if (s?.pal?.length === 5 && s.pal.every((c) => /^#[0-9A-F]{6}$/i.test(c)) && s.keep?.length === 5) return s
  } catch { /* storage off or unreadable */ }
  return { pal: [...OPENING_PALETTE], keep: [false, false, false, false, false], mixed: false }
}

// The picture leads to the sample website once it is published and has an
// address here. Until then it leads to the toolkit, where the export is made.
const SAMPLE_SITE = null

// What the site's converter makes of the sample photo, as WebP.
const PHOTO_SAVING = { percent: 93, before: '2.42 MB', after: '175 KB' }

const ICONS = ['palette', 'swatches', 'eyedropper', 'paint-brush', 'ruler', 'text-aa', 'shapes', 'image', 'bookmark-simple']

const KIT_COVERS = [
  ['Toolbook', 'Toolbook cover: a blue grid with the logo as a browser tab and an app icon'],
  ['Foundry', 'Foundry cover: Visual guidelines in large type beside the logo'],
  ['Fieldwork', 'Fieldwork cover: the brand name in white on blue'],
  ['Daybook', 'Daybook cover: the name, six parts and a blue block'],
]

const Icon = ({ name }) => (
  <svg viewBox="0 0 256 256" aria-hidden="true" focusable="false" dangerouslySetInnerHTML={{ __html: PHONE_ICONS[name] }} />
)

const Mark = ({ className }) => (
  <span className={className} aria-hidden="true" dangerouslySetInnerHTML={{ __html: logoSvg({ kind: 'symbol', attrs: 'focusable="false"' }) }} />
)

// A picture is asked for only as it comes near. The browser's own lazy loading
// starts thousands of pixels early, which would fetch all of them with the page.
// Its box is reserved from width and height until then.
function Photo({ base, widths, sizes, width, height, alt, className }) {
  const ref = useRef(null)
  const [near, setNear] = useState(() => typeof IntersectionObserver === 'undefined')
  useEffect(() => {
    if (near) return undefined
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) setNear(true)
    }, { rootMargin: '400px' })
    observer.observe(ref.current)
    return () => observer.disconnect()
  }, [near])
  const set = (ext) => (near ? widths.map((w) => `${base}-${w}.${ext} ${w}w`).join(', ') : undefined)
  return (
    <picture>
      {near && <source type="image/avif" srcSet={set('avif')} sizes={sizes} />}
      <img ref={ref} className={className} src={near ? `${base}-${widths[0]}.webp` : undefined} srcSet={set('webp')} sizes={sizes} width={width} height={height} loading="lazy" decoding="async" alt={alt} />
    </picture>
  )
}

function ToolBand({ to, band, label, children }) {
  return (
    <Link className={`mh-tool mh-b${band}`} to={to}>
      {children}
      <span className="mh-n">{label}<Line d={PATH_ARROW} /></span>
    </Link>
  )
}

export default function PhoneHome() {
  const [state, setState] = useState(readStored)
  const [said, setSaid] = useState('')
  const { pal, keep, mixed } = state
  const allKept = keep.every(Boolean)

  useEffect(() => {
    try { window.sessionStorage.setItem(STORE, JSON.stringify(state)) } catch { /* storage off */ }
  }, [state])

  const toggle = (i) => setState((s) => ({ ...s, keep: s.keep.map((k, j) => (j === i ? !k : k)) }))
  const mix = () => {
    const next = mixPalette(pal, keep, randomPalette())
    setState({ pal: next, keep, mixed: true })
    setSaid(`New palette: ${next.map((c, i) => `${BAND_NAMES[i]} ${c}`).join(', ')}`)
  }

  const vars = Object.fromEntries(pal.flatMap((c, i) => [[`--c${i + 1}`, c], [`--t${i + 1}`, onColour(c)]]))
  vars['--m1'] = markOn(pal)

  let note = NOTE_START
  if (allKept) note = NOTE_ALL_KEPT
  else if (mixed || keep.some(Boolean)) note = NOTE_KEEP

  const randomise = (
    <button className="mh-mix" type="button" data-mix="" disabled={allKept} onClick={mix}>
      <Line d={PATH_SHUFFLE} />Randomise
    </button>
  )
  const paletteHref = `${route('palette')}?c=${pal.map((c) => c.slice(1)).join(',')}`
  const sample = (
    <Photo base="/home-phone/export-colour" widths={[560, 780]} sizes="calc(100vw - 32px)" width="780" height="1328" alt="The Colour page of a Toolbook website on a phone. L4B Blue is open, with its HEX, RGB and HSL values and a Copy link beside each." />
  )

  return (
    <div className="mh" style={vars}>
      <section id="top" className="mh-first" aria-labelledby="mh-h1">
        <div className="mh-pad">
          <h1 id="mh-h1" className="mh-h1" tabIndex={-1}>{PHONE_HEADLINE[0]}<br />{PHONE_HEADLINE[1]}</h1>
          <p className="mh-lede">{PHONE_LEDE}</p>
        </div>
        <div>
          {BAND_NAMES.map((name, i) => (
            <button key={name} type="button" className={`mh-band mh-b${i + 1}`} aria-pressed={keep[i]} aria-label={`Keep ${name}, ${pal[i]}`} onClick={() => toggle(i)}>
              <span>{name}</span>
              {keep[i] && <span className="mh-kept">kept</span>}
              <span className="mh-hex">{pal[i]}</span>
              <Line d={keep[i] ? PATH_SHUT_LOCK : PATH_OPEN_LOCK} />
            </button>
          ))}
        </div>
        <div className="mh-pad">
          <div className="mh-act">{randomise}<p>{note}</p></div>
          <Link className="mh-go" to="/projects">Open the toolkit<Line d={PATH_ARROW} /></Link>
          <p className="mh-start">{FREE_LINE}</p>
        </div>
        <div className="sr-only" role="status" aria-live="polite">{said}</div>
      </section>

      <section id="colours" className="mh-poster mh-b1" aria-labelledby="mh-colours-h">
        <div className={mixed ? 'mh-swap mh-mixed' : 'mh-swap'}>
          <h2 id="mh-colours-h" className="mh-h2">
            <span className="mh-before">{COLOURS_HEADING[0]}</span>
            <span className="mh-after">{COLOURS_HEADING[1]}</span>
          </h2>
          <p className="mh-poster-lede">
            <span className="mh-before">{COLOURS_LEDE[0]}</span>
            <span className="mh-after">{COLOURS_LEDE[1]}</span>
          </p>
        </div>
        {randomise}
        <Link className="mh-link" to={paletteHref}>{COLOURS_LINK}</Link>
        <Mark className="mh-big" />
      </section>

      <section id="try" className="mh-tools" aria-labelledby="try-h">
        <h2 id="try-h" className="mh-h2 mh-pad" tabIndex={-1}>Say hello to UI L4B.</h2>
        <ToolBand to={route('font-gallery')} band={2} label="Find a typeface in Font Gallery">
          <span className="mh-face mh-kit">Instrument<br />Sans</span>
        </ToolBand>
        <ToolBand to={route('icons')} band={4} label="Match a set in Icon Library">
          <span className="mh-set" aria-hidden="true">
            {ICONS.map((name, i) => <span key={name} className={i ? undefined : 'mh-one mh-b1'}><Icon name={name} /></span>)}
          </span>
        </ToolBand>
        <ToolBand to={route('file-converter')} band={5} label="Shrink yours in File Converter">
          <Photo className="mh-photo" base="/home-try/riders" widths={[640, 1280]} sizes="100vw" width="1280" height="809" alt="Two riders waiting at a city intersection, one in an orange jacket" />
          <span className="mh-less"><b>{PHOTO_SAVING.percent}% smaller</b><span>This photo went from {PHOTO_SAVING.before} to {PHOTO_SAVING.after}.</span></span>
        </ToolBand>
        <p className="mh-pad mh-all"><Link className="mh-link" to="/tools">See all {TOOL_COUNT} tools</Link></p>
      </section>

      <section id="exports" className="mh-out" aria-labelledby="exports-h">
        <div className="mh-pad">
          <h2 id="exports-h" className="mh-h2" tabIndex={-1}>Take it with you.</h2>
          <p className="mh-lede2">Export your logo, colours and type as one brand guide, as PNG pages or a website. Toolbook is free with an account. Pro has all four designs.</p>
        </div>
        <figure className="mh-file mh-b3">
          <div className="mh-name"><Icon name="file-arrow-down" /><span>ui-l4b-brand-guidelines.html</span></div>
          {SAMPLE_SITE
            ? <a className="mh-see" href={SAMPLE_SITE}>{sample}<span>Open this sample website<Line d={PATH_ARROW} /></span></a>
            : <Link className="mh-see" to="/projects">{sample}<span>Make yours in the toolkit<Line d={PATH_ARROW} /></span></Link>}
          <figcaption>This one is in our colours. Yours uses&nbsp;your&nbsp;own.</figcaption>
        </figure>
      </section>

      <section id="examples" className="mh-kits" aria-labelledby="examples-h">
        <div className="mh-pad">
          <h2 id="examples-h" className="mh-h2" tabIndex={-1}>See the kits in use.</h2>
          <p className="mh-lede2">UI L4B’s own kit on a street photo, then the four designs you can pick from.</p>
        </div>
        <div className="mh-ad mh-kit">
          <Photo base="/home-phone/courier" widths={[640, 944]} sizes="100vw" width="944" height="1065" alt="A courier in a yellow jacket checks a phone beside a bike in low evening light" />
          <p>Build the<br />kit once<Mark className="mh-sig" /></p>
        </div>
        <ul className="mh-four">
          {KIT_COVERS.map(([name, alt]) => (
            <li key={name}>
              <Photo base={`/home-phone/kit-${name.toLowerCase()}`} widths={[400, 640]} sizes="50vw" width="640" height="360" alt={alt} />
              <span>{name}</span>
            </li>
          ))}
        </ul>
      </section>

      <PhonePlans />
      <HomeFinalCall
        lead={null}
        actions={<>
          <Link className="mh-go" to="/projects">Open the toolkit<Line d={PATH_ARROW} /></Link>
          <p>{FREE_LINE}</p>
        </>}
      />
    </div>
  )
}
