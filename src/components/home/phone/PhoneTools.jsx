import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import PhIcon from '../../spectrum/PhIcon'
import { TOOL_COUNT, route } from '../../spectrum/spectrumFacts'
import { formatBytes, ratio } from '../../spectrum/spectrumKit'
import { toolGroups } from '../../../data/toolGroups'
import { navigatesThisTab } from '../../../utils/handoffSlot'
import { setImageHandoff } from '../../../utils/imageHandoff'
import { loadHomeFaces } from '../homeFaces'
import { COLOUR_NAMES, FONT_SAMPLE, KIT_ICONS, PALETTE_SAMPLE } from '../uil4bKit'
import { ROLES, build, mix } from '../try/paletteLogic'
import { UIL4B_BODIES } from '../try/uil4bIcons'
import { useTryMeasure } from '../try/useTryMeasure'
import { Choices, LockIcon, RowSign, useCopy } from './phoneParts'
import { findIcons } from './iconSearch'
import '../../../styles/pages/home-phone.css'

// TRY THE TOOLS ON A PHONE: four names, one open at a time, each opening a small working version of
// the tool, then the rest of the tools as plain links.

const OpenTool = ({ to, name, onClick }) => (
  <Link className="pho-btn ui-pill-out" to={to} aria-label={`Open tool, ${name}`} onClick={onClick}>Open tool</Link>
)

// ── Palette Builder ──────────────────────────────────────────────────────────

const inkOn = (hex) => (ratio('#FFFFFF', hex) >= 4.5 ? '#FFFFFF' : '#0F0F10')

function PalettePanel({ name }) {
  const [colours, setColours] = useState(PALETTE_SAMPLE)
  const [locked, setLocked] = useState([false, false, false, false, false])
  const [namer, setNamer] = useState(null)
  const [copied, copy] = useCopy()
  useEffect(() => {
    let live = true
    import('../../../utils/paletteNames.js').then((m) => { if (live) setNamer(() => m.colorName) }, () => {})
    return () => { live = false }
  }, [])
  const nameOf = (hex, i) => COLOUR_NAMES[hex] || (namer ? namer(hex) : ROLES[i])
  return (
    <>
      <ul className="pho-pal" role="list">
        {colours.map((hex, i) => (
          <li key={ROLES[i]} style={{ background: hex, color: inkOn(hex) }}>
            <button type="button" className="pho-pal-c" aria-label={`Copy ${nameOf(hex, i)}, ${hex}`} onClick={() => copy(hex, hex)}>
              <span>{nameOf(hex, i)}</span>
              <code>{copied === hex ? 'Copied' : hex}</code>
            </button>
            <button type="button" className="pho-pal-l" aria-pressed={locked[i]} aria-label={`Lock ${nameOf(hex, i)}`} onClick={() => setLocked((was) => was.map((v, n) => (n === i ? !v : v)))}>
              <LockIcon on={locked[i]} />
            </button>
          </li>
        ))}
      </ul>
      <p className="sr-only" role="status">{copied === 'failed' ? 'Couldn’t copy. Try again.' : copied ? `Copied ${copied}.` : ''}</p>
      <div className="pho-ft">
        <button type="button" className="pho-btn ui-pill-out" disabled={locked.every(Boolean)} onClick={() => setColours((now) => mix(now, locked, build(Math.floor(Math.random() * 360))))}>Randomise</button>
        <OpenTool name={name} to={`${route('palette')}?c=${colours.map((h) => h.slice(1)).join(',')}`} />
      </div>
    </>
  )
}

// ── Icon Library ─────────────────────────────────────────────────────────────

const SHOWN = 15
const START = KIT_ICONS.slice(0, SHOWN).map((name) => ({ name, body: UIL4B_BODIES[name] }))
const SEARCH_DELAY = 300
const svgOf = (icon) => `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 256 256" fill="currentColor">${icon.body}</svg>`

function IconPanel({ name }) {
  const [q, setQ] = useState('')
  const [icons, setIcons] = useState(START)
  const [picked, setPicked] = useState(START[0])
  // '' at rest, 'busy' while icons are on the way, 'none' or 'failed' when there are none to show.
  const [state, setState] = useState('')
  const [again, setAgain] = useState(0)
  const [copied, copy] = useCopy()

  useEffect(() => {
    const text = q.trim()
    if (text.length < 2) return undefined
    let live = true
    const timer = setTimeout(() => {
      findIcons(text, SHOWN).then((found) => {
        if (!live) return
        setState(found.length ? '' : 'none')
        if (found.length) { setIcons(found); setPicked(found[0]) }
      }, () => { if (live) setState('failed') })
    }, SEARCH_DELAY)
    return () => { live = false; clearTimeout(timer) }
  }, [q, again])

  const search = (value) => {
    setQ(value)
    if (value.trim().length < 2) { setIcons(START); setState('') } else setState('busy')
  }
  const say = { busy: 'Searching', none: `No icons for “${q.trim()}”. Try a shorter word.`, failed: 'Icons didn’t load. Check your connection.' }[state]
  return (
    <>
      <label className="pho-find">
        <PhIcon body={UIL4B_BODIES['magnifying-glass']} />
        <input type="search" value={q} placeholder="Search icons" aria-label="Search icons" autoComplete="off" autoCapitalize="none" spellCheck="false" enterKeyHint="search" maxLength={40} onChange={(e) => search(e.target.value)} />
      </label>
      {state === 'none' || state === 'failed' ? (
        <div className="pho-ic pho-ic--msg">
          <p>{say}</p>
          {state === 'failed' && <button type="button" className="pho-btn ui-pill-out" onClick={() => { setState('busy'); setAgain(again + 1) }}>Try again</button>}
        </div>
      ) : (
        <div className="pho-ic" role="group" aria-label="Icons" aria-busy={state === 'busy'}>
          {icons.map((icon) => (
            <button key={icon.name} type="button" aria-label={icon.name} aria-pressed={icon.name === picked.name} onClick={() => setPicked(icon)}><PhIcon body={icon.body} /></button>
          ))}
        </div>
      )}
      <p className="sr-only" role="status">{say || (copied === 'failed' ? 'Couldn’t copy. Try again.' : copied ? `Copied ${picked.name} as SVG.` : '')}</p>
      <div className="pho-ft">
        <button type="button" className="pho-btn ui-pill-out" disabled={state !== ''} onClick={() => copy(svgOf(picked))}>{copied === 'failed' ? 'Try again' : copied ? 'Copied' : 'Copy SVG'}</button>
        <OpenTool name={name} to={route('icons')} />
      </div>
    </>
  )
}

// ── Font Gallery ─────────────────────────────────────────────────────────────

const FACES = [
  ['Instrument Sans', 'sans-serif', 600],
  ['Fraunces', 'serif', 600],
  ['Big Shoulders', 'sans-serif', 700],
  ['Caveat', 'cursive', 600],
]

function FontPanel({ name }) {
  const [text, setText] = useState(FONT_SAMPLE)
  const [picked, setPicked] = useState(FACES[0][0])
  const field = useRef(null)
  useEffect(() => { loadHomeFaces() }, [])
  const write = () => { field.current.focus(); field.current.select() }
  return (
    <>
      <input ref={field} className="pho-words" type="text" value={text} aria-label="Your words" placeholder="Type your own words" maxLength={48} autoComplete="off" spellCheck="false" onChange={(e) => setText(e.target.value)} />
      <ul className="pho-fn" role="list">
        {FACES.map(([family, kind, weight]) => (
          <li key={family}>
            <button type="button" aria-pressed={picked === family} aria-label={`Pick ${family}`} onClick={() => setPicked(family)}>
              <span style={{ fontFamily: `'${family}', ${kind}`, fontWeight: weight }}>{text.trim() || family}</span>
              <small>{family}</small>
            </button>
          </li>
        ))}
      </ul>
      <div className="pho-ft">
        <button type="button" className="pho-btn ui-pill-out" onClick={write}>Your words</button>
        <OpenTool name={name} to={`${route('font-gallery')}?font=${encodeURIComponent(picked)}`} />
      </div>
    </>
  )
}

// ── File Converter ───────────────────────────────────────────────────────────

const FORMATS = [['WebP', 'image/webp'], ['JPEG', 'image/jpeg'], ['PNG', 'image/png']]
const QUALITY = 90

function ConverterPanel({ name }) {
  const [fmt, setFmt] = useState(0)
  const type = FORMATS[fmt][1]
  const { pick, file, failed, src, out, takeImage } = useTryMeasure({ near: true, source: '/home-try/white-wall-1600.webp', format: type, quality: QUALITY, limit: 0 })
  const size = out?.type === type ? out.size : null
  const pct = src && size != null ? Math.round(100 - (size / src.before) * 100) : null
  const figure = pct == null ? 'Measuring' : pct > 0 ? `${pct}% smaller` : pct < 0 ? `${-pct}% larger` : 'Same size'
  // A chosen photo goes with the link, set to the format on screen. One that won’t open stays behind.
  const carry = (e) => {
    if (!file || !navigatesThisTab(e)) return
    setImageHandoff([file], { resolution: 'original', format: type, compression: type === 'image/png' ? 'lossless' : 'high' })
  }
  return (
    <>
      {pick && (src || !failed)
        ? <img className="pho-photo" src={pick.url} alt="The photo you chose" data-wait={!src || undefined} />
        : (
          <picture>
            <source type="image/avif" srcSet="/home-try/white-wall-640.avif 640w, /home-try/white-wall-1280.avif 1280w" sizes="calc(100vw - 56px)" />
            <img className="pho-photo" src="/home-try/white-wall-640.webp" srcSet="/home-try/white-wall-640.webp 640w, /home-try/white-wall-1280.webp 1280w" sizes="calc(100vw - 56px)" width="640" height="389" loading="lazy" decoding="async" alt="A street lamp’s shadow on a white and blue wall with black shutters" />
          </picture>
        )}
      <div className="pho-res" aria-live="polite" data-wait={!failed && pct == null}>
        <p>{failed ? 'That file won’t open' : figure}</p>
        <p>{failed ? (failed === 'type' ? 'Try a JPG, PNG or WebP.' : 'It may be too large or damaged. Try another photo.') : `${pct == null ? '' : `${formatBytes(src.before)} to ${formatBytes(size)}. `}Your photo stays on your phone.`}</p>
      </div>
      <Choices label="Output format" items={FORMATS.map(([label]) => label)} value={fmt} onPick={setFmt} />
      <div className="pho-ft">
        <label className="pho-btn ui-pill-out">
          Choose a photo
          <input className="sr-only" type="file" accept="image/png,image/jpeg,image/webp,image/gif,image/bmp,image/avif" onChange={(e) => { takeImage(e.target.files?.[0]); e.target.value = '' }} />
        </label>
        <OpenTool name={name} to={route('file-converter')} onClick={carry} />
      </div>
    </>
  )
}

// ── the section ──────────────────────────────────────────────────────────────

const DEMOS = [
  ['palette', 'Palette Builder', PalettePanel],
  ['icons', 'Icon Library', IconPanel],
  ['font-gallery', 'Font Gallery', FontPanel],
  ['file-converter', 'File Converter', ConverterPanel],
]
const REST = toolGroups({ exclude: DEMOS.map(([id]) => id) }).flatMap((g) => g.tools)

// Kept while the app is open, so coming back from a tool finds the row as it was left.
let lastOpen = 'icons'

export default function PhoneTools() {
  const [open, setOpen] = useState(lastOpen)
  useEffect(() => { lastOpen = open }, [open])
  // The pressed row and where it stood, so a panel closing above it doesn't pull it away from the thumb.
  const pressed = useRef(null)
  useLayoutEffect(() => {
    if (!pressed.current) return
    const { el, top } = pressed.current
    pressed.current = null
    window.scrollBy({ top: el.getBoundingClientRect().top - top, behavior: 'instant' })
  }, [open])
  const toggle = (id, el) => {
    pressed.current = { el, top: el.getBoundingClientRect().top }
    setOpen(open === id ? '' : id)
  }
  return (
    <div className="pho pho-tools">
      <h2 id="try-h" className="pho-h" tabIndex={-1}>Say hello to UI&nbsp;L4B.</h2>
      <div className="pho-list">
        {DEMOS.map(([id, name, Panel]) => (
          <div key={id}>
            <h3>
              <button type="button" className="pho-row" aria-expanded={open === id} aria-controls={open === id ? `pho-p-${id}` : undefined} onClick={(e) => toggle(id, e.currentTarget)}>
                {name}<RowSign open={open === id} />
              </button>
            </h3>
            {open === id && <div className="pho-panel" id={`pho-p-${id}`}><Panel name={name} /></div>}
          </div>
        ))}
      </div>
      <ul className="pho-rest" role="list">
        {REST.map((t) => <li key={t.id}><Link to={route(t.id)}>{t.label}</Link></li>)}
        <li><Link className="pho-link" to="/tools">{`See all ${TOOL_COUNT} tools`}</Link></li>
      </ul>
    </div>
  )
}
