import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import PhIcon from '../../spectrum/PhIcon'
import { ratio } from '../../spectrum/spectrumKit'
import { prefersReducedMotion } from '../../spectrum/reducedMotion'
import { KIT_MENU, samplePageUrl } from '../../../config/exportKitMenu'
import { COLOUR_NAMES, FONT_SAMPLE, KIT_ICONS, LOOP_NAMES, LOOP_PALETTES, PALETTE_SAMPLE, SAMPLE_PAGE } from '../uil4bKit'
import { ROLES, build, mix } from '../try/paletteLogic'
import { UIL4B_BODIES } from '../try/uil4bIcons'
import { PAUSE, TABS } from './demoStill.js'
import { LockIcon } from './phoneParts'
import { useLargeText } from './useLargeText'
import '../../../styles/pages/home-phone-demo.css'
import '../../../styles/pages/home-phone-large.css'

// THE OPENING DEMO ON A PHONE. Four views under four tabs, filling whatever box the hero gives it.
// Left alone it moves on by itself, three beats to a view. Choosing a tab stays on that view, which
// keeps changing; the pause button stops everything. With reduced motion it starts paused.

const BEATS = 3
const BEAT_MS = 1700
// One hue a beat; null is the kit's own five colours. The first, with blue locked, builds the five
// the palette opens on (LOOP_PALETTES[0]), so nothing jumps when the loop comes round.
const HUES = [158, 24, null]
// Those hues' colours, named in one short word each: a column is 50px wide on the smallest phone.
const NAMES = {
  ...LOOP_NAMES, ...COLOUR_NAMES,
  '#9F4C49': 'Brick', '#CF7A3D': 'Amber', '#FC98D4': 'Pink', '#FFE5DE': 'Blush', '#351C1A': 'Cocoa',
  '#1E7C50': 'Fern',
}
const ICONS = KIT_ICONS.slice(0, 12)
const FACES = [
  { name: 'Instrument Sans', family: "'Instrument Sans', sans-serif" },
  { name: 'Fraunces', family: "'Fraunces', serif" },
  { name: 'Big Shoulders', family: "'Big Shoulders', sans-serif" },
]
const inkOn = (hex) => (ratio('#FFFFFF', hex) >= 4.5 ? '#FFFFFF' : '#0F0F10')

function Palette({ beat }) {
  const [locked, setLocked] = useState([true, false, false, false, false])
  const [colours, setColours] = useState(LOOP_PALETTES[0])
  const [seen, setSeen] = useState(beat)
  if (seen !== beat) {
    setSeen(beat)
    const hue = HUES[beat % BEATS]
    setColours((now) => mix(now, locked, hue == null ? PALETTE_SAMPLE : build(hue)))
  }
  return (
    <div className="phd-cols">
      {colours.map((hex, i) => (
        <button
          key={ROLES[i]}
          type="button"
          aria-pressed={locked[i]}
          aria-label={`${locked[i] ? 'Unlock' : 'Lock'} ${NAMES[hex] || ROLES[i]}, ${hex}`}
          style={{ background: hex, color: inkOn(hex) }}
          onClick={() => setLocked((was) => was.map((v, n) => (n === i ? !v : v)))}
        >
          <LockIcon on={locked[i]} />
          <span>
            {NAMES[hex] && <b>{NAMES[hex]}</b>}
            <code>{hex.slice(1)}</code>
          </span>
        </button>
      ))}
    </div>
  )
}

function Icons({ beat }) {
  const [picked, setPicked] = useState(null)
  const shown = picked ?? ICONS[(beat % BEATS) * 5]
  return (
    <div className="phd-icons">
      <div>
        {ICONS.map((name) => (
          <button key={name} type="button" aria-label={name} aria-pressed={shown === name} onClick={() => setPicked(name)}>
            <PhIcon body={UIL4B_BODIES[name]} />
          </button>
        ))}
      </div>
      <span><PhIcon body={UIL4B_BODIES[shown]} /></span>
    </div>
  )
}

function Type({ beat }) {
  const face = FACES[beat % BEATS]
  return (
    <div className="phd-type" style={{ fontFamily: face.family }}>
      <p>{FONT_SAMPLE}</p>
      <p>{SAMPLE_PAGE.lead}</p>
      <p>Aa Bb Cc 0123456789</p>
      <p>{face.name}</p>
    </div>
  )
}

function Export({ beat }) {
  const kit = KIT_MENU[beat % BEATS]
  return (
    <div className="phd-export">
      <img key={kit.id} src={samplePageUrl(kit, '16x9', 1)} width="1280" height="720" alt={`Cover of the ${kit.name} kit, made with UI L4B's own brand`} decoding="async" />
      <Link className="ui-pill-out" to="/projects">Export your brand</Link>
    </div>
  )
}

const VIEWS = [Palette, Icons, Type, Export]

export default function PhoneDemo({ active }) {
  useLargeText()
  const [tab, setTab] = useState(0)
  const [beat, setBeat] = useState(0)
  const [held, setHeld] = useState(false)
  const [on, setOn] = useState(() => !prefersReducedMotion())
  const View = VIEWS[tab]

  useEffect(() => {
    if (!active || !on) return undefined
    const timer = setTimeout(() => {
      if (!held && beat % BEATS === BEATS - 1) { setTab((tab + 1) % TABS.length); setBeat(0) } else setBeat(beat + 1)
    }, BEAT_MS)
    return () => clearTimeout(timer)
  }, [active, on, held, beat, tab])

  const pick = (i) => { setTab(i); setBeat(0); setHeld(true) }
  const onKey = (e) => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key]
    if (!step) return
    e.preventDefault()
    const to = (tab + step + TABS.length) % TABS.length
    pick(to)
    e.currentTarget.querySelectorAll('[role="tab"]')[to].focus()
  }

  return (
    <div className="phd" role="group" aria-label="The toolkit, making UI L4B's own brand kit">
      <div className="phd-bar">
        <div role="tablist" aria-label="Demo" onKeyDown={onKey}>
          {TABS.map((name, i) => (
            <button key={name} type="button" role="tab" id={`phd-t${i}`} aria-selected={tab === i} aria-controls="phd-view" tabIndex={tab === i ? 0 : -1} onClick={() => pick(i)}>
              {name}
            </button>
          ))}
        </div>
        <button type="button" className="phd-pause" aria-label={on ? 'Pause the demo' : 'Play the demo'} onClick={() => setOn(!on)}>
          <svg width="14" height="14" viewBox="0 0 14 14" fill="currentColor" aria-hidden="true">
            {on ? <path d={PAUSE} /> : <path d="M3.500 1.800 12 7l-8.500 5.200z" />}
          </svg>
        </button>
      </div>
      <div className="phd-view" id="phd-view" role="tabpanel" aria-labelledby={`phd-t${tab}`}>
        <View beat={beat} />
      </div>
    </div>
  )
}
