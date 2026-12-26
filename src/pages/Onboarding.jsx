import { useRef, useCallback, useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import { useNavigate, Navigate, Link, useLocation } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'
import { useSubscription } from '../contexts/SubscriptionContext'
import { FREE_SAVE_LIMITS } from '../config/plans'
import { useProject } from '../contexts/ProjectContext'
import { FIRST_WINS, FIRST_WIN_SKIPPED } from '../utils/firstWin'
import { trackFirstWinChoice, startTimeToValue } from '../utils/analytics'
import { onboardingDestination, knownProfile, localOnboardingFlag, SIGNED_IN_HOME } from '../utils/onboardingState'
import { BrandLockup } from '../components/BrandLogo'
import { isLocalPath } from '../utils/localPath'
import { routeLabel } from '../data/toolTree'
import { loadFont } from '../utils/googleFonts'
import { DRAFT_KEYS, draftsUnclaimed, onDraftsDropped, readKept, writeKept } from '../utils/keptValues'
import {
  BRANDS, UIL4B_EXAMPLE, RAIL_SIZES, DEFAULT_PROJECT_NAME, TRY_COLOURS, EXPORT_PICTURES,
  brandById, pairsFor, defaultPairId, pairLabel, normHex, fgFor, aaFor, shadeStrip,
  columnsFor, specimenColours, kitPatch,
} from '../utils/onboardingKit'
import '../styles/pages/v3-onboarding.css'

// Where a brand-new account lands when it does NOT pick a starting point.
//
// /projects, not /home: Home.jsx is the anonymous sales page and has no auth
// awareness, so someone who had just created an account would be shown a
// "Start building free" CTA that loops back here. /projects has an empty state
// that teaches without being asked.
const FIRST_RUN_DESTINATION = '/projects'

const ONBOARDED_KEY = 'vs-onboarded'
const RESUME_KEY = 'vs-resume-after-onboarding'

// The length the app's other new-project fields take.
const NAME_MAX = 60

const L6 = 'Skip to Dashboard'
const L6_CHECKOUT = 'Skip to checkout'

// /checkout itself, with or without a plan, but not /checkout/return.
const isCheckoutTarget = (target) => target === '/checkout' || (typeof target === 'string' && target.startsWith('/checkout?'))

// The tool a sign-up began in (a download or save gate stashes the page it was
// on), named as the tool tree names it. Null for anything that is not a tool.
export const resumeToolName = (target) => (
  isLocalPath(target) && !isCheckoutTarget(target) ? routeLabel(target.split(/[?#]/)[0]) : null
)
export const skipLabel = (target) => {
  if (isCheckoutTarget(target)) return L6_CHECKOUT
  const tool = resumeToolName(target)
  if (tool) return `Back to ${tool}`
  // Another page they came from, such as Plans: it goes back there, not to the Dashboard.
  return isLocalPath(target) && !/^\/projects(?:[/?#]|$)/.test(target) ? 'Skip for now' : L6
}
// The last button says where saving lands.
const saveLabel = (target) => {
  if (isCheckoutTarget(target)) return 'Save and go to checkout'
  if (!target) return 'Save and open in Palette'
  const tool = resumeToolName(target)
  return tool ? `Save and open in ${tool}` : 'Save project'
}

// Record completion on the ACCOUNT, with localStorage as a fast local mirror.
// The account copy is what stops onboarding reappearing on a second device.
//
// Module scope, not the component body, because of the Date.now() stamp: the
// timestamp belongs to the moment the person finished, not to whichever render
// built the closure, and the React compiler refuses an impure call in render.
function completeOnboarding(updateProfile, extra = null) {
  writeKept(DRAFT_KEYS.onboarding, undefined, { session: true })
  try { updateProfile?.({ onboarding: { ...(extra || {}), completedAt: Date.now() } }) } catch { /* ignore */ }
  try { localStorage.setItem(ONBOARDED_KEY, '1') } catch { /* ignore */ }
}

// A stashed destination (a sign-up that began on a Pro button) is read once, on mount.
function stashedTarget() {
  try {
    const t = sessionStorage.getItem(RESUME_KEY)
    return isLocalPath(t) ? t : null
  } catch { return null }
}

// Answers kept through a reload, for this tab. Null when there are none this page can use.
function keptAnswers() {
  const kept = readKept(DRAFT_KEYS.onboarding, { session: true })
  if (typeof kept?.text !== 'string' || typeof kept.name !== 'string') return null
  const start = BRANDS.some((b) => b.id === kept.start) ? kept.start : null
  return {
    start,
    text: kept.text.slice(0, 7),
    col: start ? null : normHex(String(kept.col || '')) || null,
    sel: typeof kept.sel === 'string' ? kept.sel : null,
    name: kept.name.slice(0, NAME_MAX),
  }
}

const prefersReducedMotion = () => {
  try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches } catch { return false }
}

const stack = (font) => `"${font.family}", ${font.category === 'serif' ? 'serif' : font.category === 'monospace' ? 'monospace' : 'sans-serif'}`

// Resolves true when both faces of a pair are usable, false when either did not load.
async function pairLoaded(pair) {
  const faces = [pair.heading, pair.body]
  const status = await Promise.all(faces.map((f) => loadFont(f.family, [f.weight]).catch(() => 'error')))
  const specs = faces.map((f) => `${f.weight} 24px "${f.family}"`)
  try { await Promise.all(specs.map((s) => document.fonts.load(s))) } catch { return false }
  return status.every((s) => s !== 'error') && specs.every((s) => document.fonts.check(s))
}

const ARROW_KEYS = ['ArrowRight', 'ArrowLeft', 'ArrowDown', 'ArrowUp', 'Home', 'End']

// Arrow, Home and End on a radio group: wrap, move focus and select.
function radioKey(event, select) {
  if (!ARROW_KEYS.includes(event.key)) return
  const radios = [...event.currentTarget.querySelectorAll('[role="radio"]')]
  if (!radios.length) return
  event.preventDefault()
  let i = radios.indexOf(document.activeElement)
  if (i < 0) i = Math.max(0, radios.findIndex((r) => r.getAttribute('aria-checked') === 'true'))
  if (event.key === 'ArrowRight' || event.key === 'ArrowDown') i = (i + 1) % radios.length
  else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') i = (i + radios.length - 1) % radios.length
  else if (event.key === 'Home') i = 0
  else i = radios.length - 1
  radios[i].focus()
  select(radios[i])
}

// Whether a media query matches, kept current as the window changes.
function useMedia(query) {
  return useSyncExternalStore(
    useCallback((onChange) => {
      const list = window.matchMedia(query)
      list.addEventListener('change', onChange)
      return () => list.removeEventListener('change', onChange)
    }, [query]),
    () => window.matchMedia(query).matches,
    () => false,
  )
}

function BackButton({ onBack }) {
  return (
    <button type="button" className="ob-back" data-back="1" onClick={onBack}>
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M15 6l-6 6 6 6" />
      </svg>
      Back
    </button>
  )
}

export default function Onboarding() {
  const { user, userProfile, profileLoaded, updateProfile, loading, signupVerification, emailVerificationOwed } = useAuth()
  const { saveProject, atProjectLimit } = useProject()
  const { isPro } = useSubscription()
  const navigate = useNavigate()
  const location = useLocation()
  const headingRef = useRef(null)
  const rootRef = useRef(null)
  // Phones put Back in the top bar; below the two-column layout the preview comes first.
  const phone = useMedia('(max-width: 767px)')
  const narrow = useMedia('(max-width: 999px)')

  // Set the moment a choice is made, before completion is written to the
  // profile. State rather than a ref because it is READ during render, and it
  // has to reach the render that sees the completed profile: the profile write
  // can paint this page once more at /onboarding before the route changes, and
  // without this flag that paint would redirect to the User Home instead of the
  // place the person chose.
  const [leaving, setLeaving] = useState(false)

  // The three beats and what has been picked on them.
  const stepInHistory = location.state?.beat || 1
  const [kept, setKept] = useState(keptAnswers)
  const [beat, setBeat] = useState(kept ? stepInHistory : 1)
  const [play, setPlay] = useState(false)
  const [exiting, setExiting] = useState(false)
  const [text, setText] = useState(kept?.text || '')
  const [touched, setTouched] = useState(false)
  const [col, setCol] = useState(kept?.col || null)
  const [repaint, setRepaint] = useState(false)
  const [start, setStart] = useState(kept?.start || null)
  const [sel, setSel] = useState(kept?.sel || null)
  const [shown, setShown] = useState(null)
  const [fontNote, setFontNote] = useState(null)
  const [name, setName] = useState(kept ? kept.name : DEFAULT_PROJECT_NAME)
  const [status, setStatus] = useState('')
  const [resumeTarget] = useState(stashedTarget)

  const debounceRef = useRef(0)
  const clearAnswers = useCallback(() => {
    clearTimeout(debounceRef.current)
    setKept(null)
    setText('')
    setTouched(false)
    setStart(null)
    setCol(null)
    setSel(null)
    setShown(null)
    setFontNote(null)
    setName(DEFAULT_PROJECT_NAME)
  }, [])
  const moveRef = useRef(0)
  // True for a moment after moving on, so a double tap on the main button does not also press the next step's.
  const [settling, setSettling] = useState(false)
  const settleRef = useRef(0)
  const focusRef = useRef('[data-h1]')
  const pairToken = useRef(0)

  // New sign-ups reach /onboarding via a `navigate(..., {replace:true})` that
  // manages no focus of its own, so a keyboard or screen reader user would be
  // dropped to <body> with no announcement. Focus the heading on mount; every
  // later beat sets focus in the effect below.
  //
  // `gated` is the loading shell below: a signed-in account whose profile has not
  // answered yet. There is no heading there, so focus waits for the real flow.
  const fresh = location.state?.fresh === true
  const known = knownProfile(userProfile, profileLoaded)
  const settled = known
    ? onboardingDestination(known)
    : (localOnboardingFlag() ? SIGNED_IN_HOME : '/onboarding')
  // Kept answers wait there too, until they are known to be this person's.
  const gated = (!!user && !profileLoaded && !fresh && !leaving && settled === '/onboarding')
    || (!!kept && !leaving && draftsUnclaimed(user?.uid, loading))
  useEffect(() => {
    if (!gated) (headingRef.current || document.querySelector('[data-h1]'))?.focus()
  }, [gated])
  useEffect(() => () => { clearTimeout(debounceRef.current); clearTimeout(moveRef.current); clearTimeout(settleRef.current) }, [])

  // A profile that never answers (hard offline) gets a calm line and a retry
  // after a while, rather than a shell that waits forever.
  const [stalled, setStalled] = useState(false)
  useEffect(() => {
    if (!gated) return undefined
    const id = setTimeout(() => setStalled(true), 8000)
    return () => clearTimeout(id)
  }, [gated])

  const goTo = (n, back = false) => {
    clearTimeout(moveRef.current)
    focusRef.current = n === 3 && !back ? '#onb-name' : back ? '[data-go]' : '[data-h1]'
    setBeat(n)
    setPlay(!back)
    setExiting(false)
    setRepaint(false)
    setStatus('')
    clearTimeout(settleRef.current)
    setSettling(!back)
    if (!back) settleRef.current = setTimeout(() => setSettling(false), 400)
  }

  // Each step after the first is its own history entry, so the browser's Back
  // and Forward move between steps.
  const seenKey = useRef(location.key)
  useEffect(() => {
    if (seenKey.current === location.key) return
    seenKey.current = location.key
    if (stepInHistory !== beat) goTo(stepInHistory, stepInHistory < beat)
    // Only a history move changes the step.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.key])
  // Mounted on a later step's entry with no answers kept (Back after finishing):
  // step back to the first step's entry.
  const rewound = useRef(false)
  useEffect(() => {
    if (rewound.current) return
    rewound.current = true
    if (stepInHistory > 1 && !kept) navigate(1 - stepInHistory)
  }, [stepInHistory, kept, navigate])

  const finished = !!user && !!userProfile && !fresh && settled !== '/onboarding'
  useEffect(() => {
    if (leaving || finished) return
    const answered = beat > 1 || text || start || name !== DEFAULT_PROJECT_NAME
    writeKept(DRAFT_KEYS.onboarding, answered ? { text, start, col, sel, name } : undefined, { session: true })
  }, [leaving, finished, beat, text, start, col, sel, name])
  // Another account is on this tab now, so it starts with a blank first step.
  useEffect(() => onDraftsDropped(() => {
    clearAnswers()
    const step = window.history.state?.usr?.beat || 1
    if (step > 1) navigate(1 - step)
  }), [navigate, clearAnswers])

  // Back pressed after finishing, before the tool had loaded: this page never left, and the router sees
  // no change of address, so it would sit on "Saving". Finish the leave the same way as a later Back.
  useEffect(() => {
    if (!leaving) return undefined
    const onPop = () => {
      const step = window.history.state?.usr?.beat || 1
      setLeaving(false)
      clearAnswers()
      setStatus('')
      if (step > 1) navigate(1 - step)
    }
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [leaving, navigate, clearAnswers])

  // Escape with nothing focused: between two steps, or after a click on empty space, the key goes to the
  // page itself and never reaches the handler on the steps below.
  const canStepBack = beat > 1 && status !== 'saving' && !leaving
  useEffect(() => {
    if (!canStepBack) return undefined
    const onKey = (event) => {
      if (event.key !== 'Escape' || event.target !== document.body || event.defaultPrevented) return
      event.preventDefault()
      navigate(-1)
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [canStepBack, navigate])

  useEffect(() => {
    // A phone starts each step at the top, where its main button is in view.
    if (window.matchMedia('(max-width: 767px)').matches) window.scrollTo(0, 0)
    const target = focusRef.current
    const el = (target && document.querySelector(target)) || document.querySelector('[data-h1]')
    el?.focus({ preventScroll: true })
    if (target === '#onb-name' && el) el.select?.()
  }, [beat])

  // On a phone the main button stays at the foot of the screen while a field has focus. The browser
  // does not count it as covering the field, so the field is brought clear of it here.
  useEffect(() => {
    const clear = () => {
      const el = document.activeElement
      if (!el?.matches?.('.ob-hex') || !window.matchMedia('(max-width: 767px)').matches) return
      el.style.scrollMarginBottom = `${(document.querySelector('.ob-foot')?.offsetHeight || 0) + 40}px`
      el.scrollIntoView({ block: 'nearest' })
    }
    document.addEventListener('focusin', clear)
    document.addEventListener('input', clear)
    window.addEventListener('resize', clear)
    return () => {
      document.removeEventListener('focusin', clear)
      document.removeEventListener('input', clear)
      window.removeEventListener('resize', clear)
    }
  }, [])

  // The phone's button bar is fixed, so the page leaves its height free at the bottom. With very large
  // text it can fill much of the screen; past two fifths it joins the page instead.
  useEffect(() => {
    const root = rootRef.current
    const foot = root?.querySelector('.ob-foot')
    if (!foot || typeof ResizeObserver === 'undefined') return undefined
    const measure = () => {
      root.style.setProperty('--ob-foot-h', `${foot.offsetHeight}px`)
      const tall = foot.offsetHeight > window.innerHeight * 0.4
      const joined = tall && !root.hasAttribute('data-foot-in-page')
      root.toggleAttribute('data-foot-in-page', tall)
      // The message that made it grow stays in view.
      if (joined && foot.querySelector('.is-err')) foot.scrollIntoView({ block: 'end' })
    }
    const watcher = new ResizeObserver(measure)
    watcher.observe(foot)
    window.addEventListener('resize', measure)
    return () => { watcher.disconnect(); window.removeEventListener('resize', measure) }
  }, [beat, gated])

  // The "check your inbox" line is announced by a status region that is already
  // on the page when the text arrives: a region that mounts holding its text is
  // usually not read, and the heading takes focus on mount.
  const [lineReady, setLineReady] = useState(false)
  useEffect(() => {
    const frame = requestAnimationFrame(() => setLineReady(true))
    return () => cancelAnimationFrame(frame)
  }, [])

  // The pairs on offer: three, plus a sample brand's own first. The first pair's faces load at once
  // (the specimen is set in them); the rest load when the fonts beat opens, so every button shows its own faces.
  const brand = start ? brandById(start) : null
  const pairs = useMemo(() => pairsFor(brand), [brand])
  useEffect(() => {
    const first = pairs[0]
    loadFont(first.heading.family, [first.heading.weight])
    loadFont(first.body.family, [first.body.weight])
  }, [pairs])
  useEffect(() => {
    if (beat < 2) return
    pairs.forEach((p) => {
      loadFont(p.heading.family, [p.heading.weight])
      loadFont(p.body.family, [p.body.weight])
    })
  }, [beat, pairs])

  // Onboarding only makes sense for a signed-in user. While auth is still
  // resolving we show the flow shell; if definitively signed out, go to login.
  if (!loading && !user) return <Navigate to="/login?signup=1" replace state={{ from: '/onboarding' }} />

  // An account that has already finished — /onboarding typed as a URL, or an
  // old bookmark — would otherwise get the whole flow again, and finishing it a
  // second time overwrote the firstWin the admin table reads. The decision is
  // onboardingDestination(), the same function the router uses for `/`. Two
  // cases are exempt: a person mid-choice (`leaving`) and a brand-new sign-up
  // sent here by App.jsx (`state.fresh`: the mirror is per-browser, so a
  // previous account's flag on this device must not skip a new account's first
  // screen). Until the account has answered, only this browser's own record of
  // finishing can send the visitor away.
  // (`fresh`, `known` and `settled` are computed above, beside the focus effect.)
  if (finished && !leaving) {
    // From a later step's entry the rewind above runs first, so one Back is enough.
    return stepInHistory > 1 && !kept ? null : <Navigate to={settled} replace />
  }

  // A finished account signing in on a new device has no local flag, and its
  // profile has not answered yet. Showing the flow now would let a click save a
  // stray project and overwrite the completed `firstWin`, so wait for the
  // profile. A brand-new sign-up (`fresh`) is exempt: it has nothing to lose.
  if (gated) {
    return (
      <div className="ob" role="status" aria-live="polite">
        <header className="ob-bar">
          <span className="ob-lock"><BrandLockup label="UI L4B" /></span>
        </header>
        <p style={{ padding: '2rem 1.5rem' }}>
          {stalled ? 'Still loading your account. Check your connection.' : 'Loading your account…'}
        </p>
        {stalled && (
          <p style={{ padding: '0 1.5rem' }}>
            <button type="button" className="ob-skip is-full" onClick={() => window.location.reload()}>Retry</button>
          </p>
        )}
      </div>
    )
  }

  const firstName = userProfile?.displayName?.split(' ')[0] || user?.email?.split('@')[0] || 'there'
  // Said only to the account that just signed up with a password and whose
  // address is still unproved; 'pending' reads as sent, as the send is under way.
  const owes = !!(emailVerificationOwed && user?.email && signupVerification)
  const sendFailed = owes && signupVerification === 'failed'

  const persist = (extra = null) => completeOnboarding(updateProfile, extra)

  // The stashed destination is read once on mount and removed when onboarding
  // finishes. Returns null when nothing was stashed or what was stashed is not
  // a path on this origin: the writer checks it, and it is checked again here
  // because storage can hold anything by the time it is read.
  const takeResumeTarget = () => {
    try {
      const t = sessionStorage.getItem(RESUME_KEY)
      sessionStorage.removeItem(RESUME_KEY)
      // Re-checked on read: only a path on this origin is a place to send them.
      return isLocalPath(t) ? t : null
    } catch { return null }
  }

  // Analytics for this screen. Always in this order and always wrapped: neither
  // may throw a user out of their own onboarding.
  const recordFirstWin = (choiceId) => {
    try { trackFirstWinChoice(choiceId) } catch { /* metrics never block a flow */ }
    try { startTimeToValue() } catch { /* metrics never block a flow */ }
  }

  // Picked one of the other tools. A stashed checkout wins over the pick:
  // someone who signed up by clicking a Pro button came to pay. Any other
  // stashed target is dropped, because choosing a start here is newer intent.
  const chooseFirstWin = (win) => {
    if (!profileLoaded && !fresh) return
    setLeaving(true)
    persist({ firstWin: win.id })
    recordFirstWin(win.id)
    const resume = takeResumeTarget()
    navigate(isCheckoutTarget(resume) ? resume : win.route)
  }

  // Declined every start. Onboarding is still COMPLETE, and completion goes on
  // the profile, not just localStorage, so a new device does not ask again.
  const skipFirstWin = () => {
    if (!profileLoaded && !fresh) return
    setLeaving(true)
    persist()
    recordFirstWin(FIRST_WIN_SKIPPED)
    navigate(takeResumeTarget() || FIRST_RUN_DESTINATION)
  }

  // ── What is on screen ─────────────────────────────────────────────────────
  const cols = columnsFor({ start, committed: col })
  const { ground, ink, action } = specimenColours(cols)
  const pairId = pairs.some((p) => p.id === sel) ? sel : defaultPairId(brand)
  const shownId = pairs.some((p) => p.id === shown) ? shown : pairId
  const selPair = pairs.find((p) => p.id === pairId) || pairs[0]
  const shownPair = pairs.find((p) => p.id === shownId) || pairs[0]
  const pending = selPair.id !== shownPair.id
  const normalised = normHex(text)
  const bad = touched && !!text.trim() && !normalised
  const sample = brand || (!col && !start ? UIL4B_EXAMPLE : null)
  const projectName = name.trim() || DEFAULT_PROJECT_NAME
  const cover = beat === 3
  const saving = status === 'saving'
  const errored = status === 'error'

  const specLine = `${shownPair.heading.family} ${shownPair.heading.weight} and ${shownPair.body.family} ${shownPair.body.weight}`
  const fontFailed = !pending && fontNote === shownPair.id
  let pairHelp = 'You can change fonts and sizes later.'
  if (pending) pairHelp = `Loading ${selPair.heading.family}…`
  else if (fontFailed) pairHelp = `${shownPair.heading.family} didn’t load. Your choice still saves.`

  let caption = 'Example: UI L4B’s own kit'
  if (brand) caption = `${brand.name}, a sample kit`
  else if (col) caption = 'Your colours so far'
  if (beat === 2) caption = 'Your project so far'
  if (cover) caption = 'Your project, ready to save'
  // On a phone the sample is offered beside the caption until something is chosen.
  const offerSample = phone && beat === 1 && !start && !col

  let pill = beat === 1 ? 'Next: fonts' : beat === 2 ? 'Next: name it' : saveLabel(resumeTarget)
  if (cover && saving) pill = 'Saving…'
  else if (cover && errored) pill = 'Try again'
  const h1 = beat === 1 ? 'Start with your brand colour' : beat === 2 ? 'Pick your fonts' : 'Name your project'

  // ── Actions ───────────────────────────────────────────────────────────────
  const focusSoon = (selector) => {
    setTimeout(() => {
      const el = document.querySelector(selector) || document.querySelector('[data-h1]')
      el?.focus({ preventScroll: true })
    }, 0)
  }

  const forward = (n) => {
    navigate(`${location.pathname}${location.search}`, { state: { ...location.state, beat: n } })
  }

  const setHex = (t) => {
    setText(t)
    setTouched(false)
    setStart(null)
    clearTimeout(debounceRef.current)
    const n = normHex(t)
    // The columns repaint 120ms after the last keystroke, left to right in CSS.
    debounceRef.current = setTimeout(() => {
      if (n) { setRepaint(true); setCol(n) } else if (!t.trim()) setCol(null)
    }, 120)
  }

  // A try colour is committed at once, without the wait that typing has.
  const chooseTry = (hex) => {
    clearTimeout(debounceRef.current)
    setText(hex)
    setTouched(false)
    setStart(null)
    setRepaint(true)
    setCol(hex)
  }

  const chooseSample = (id, { focus = true } = {}) => {
    clearTimeout(debounceRef.current)
    const b = brandById(id)
    setText(b.action)
    setTouched(false)
    setCol(null)
    setRepaint(false)
    setStart(id)
    setSel(defaultPairId(b))
    setShown(null)
    setFontNote(null)
    if (focus) focusSoon('[data-go]')
  }

  const choosePair = (id) => {
    if (id === pairId) return
    const pair = pairs.find((p) => p.id === id)
    if (!pair) return
    const token = ++pairToken.current
    setSel(id)
    setFontNote(null)
    pairLoaded(pair).then((ok) => {
      if (token !== pairToken.current) return
      setShown(id)
      setFontNote(ok ? null : id)
    })
  }

  const save = () => {
    if (!profileLoaded && !fresh) return
    if (saving) return
    setStatus('saving')
    try {
      saveProject(projectName, { identityName: projectName, patch: kitPatch(cols, shownPair) })
    } catch {
      setStatus(atProjectLimit ? 'full' : 'error')
      return
    }
    setLeaving(true)
    persist({ firstWin: 'palette' })
    recordFirstWin('palette')
    // A sign-up that began in a tool goes back to it; the kit is saved either way.
    navigate(takeResumeTarget() || '/create/palette')
  }

  const press = () => {
    if (saving) return
    if (beat === 1) {
      if (text.trim() && !normalised) {
        // Never disabled: an invalid value sends focus to the field and shows the helper line.
        setTouched(true)
        focusSoon('#onb-hex')
        return
      }
      if (!start) {
        clearTimeout(debounceRef.current)
        setCol(normalised)
      }
      if (prefersReducedMotion()) { forward(2); return }
      setExiting(true)
      clearTimeout(moveRef.current)
      moveRef.current = setTimeout(() => forward(2), 100)
      return
    }
    if (beat === 2) { forward(3); return }
    save()
  }

  // A key press has no click count, and is never a double tap.
  const pressButton = (event) => { if (!settling || event.detail === 0) press() }

  // Pressing the button must not take focus from the field first: the layout would move under the press.
  const keepField = (event) => { if (document.activeElement?.matches?.('.ob-hex')) event.preventDefault() }

  const back = () => { if (!saving && beat > 1) navigate(-1) }

  const onRootKey = (event) => {
    if (event.key === 'Escape' && beat > 1 && !saving && !event.defaultPrevented) {
      event.preventDefault()
      back()
    }
  }

  const link = (handler) => (event) => {
    // A modified click keeps the browser's own behaviour (new tab, new window).
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    handler()
  }

  const column = (c, i) => (
    <div key={i} className="ob-col" role="listitem" style={{ backgroundColor: c.hex, color: fgFor(c.hex), transitionDelay: `${i * 40}ms` }}>
      <div className="ob-col-t">
        <p className="ob-col-h">{c.name}</p>
        <p className="ob-col-x">{c.hex}</p>
        <span className="ob-chip">{aaFor(c.hex)}</span>
      </div>
      <div className="ob-shade" aria-hidden="true">
        {shadeStrip(c.hex).map((h, k) => <i key={k} style={{ backgroundColor: h }} />)}
      </div>
    </div>
  )
  const starts = FIRST_WINS.filter((w) => w.id !== 'palette')
  const rootClass = `ob${play ? ' is-play' : ''}${saving ? ' is-saving' : ''}`
  const triedIndex = start ? -1 : TRY_COLOURS.findIndex((c) => c.hex === col)
  const showChip = !offerSample

  const exportsBlock = cover && (
    <div className="ob-exp">
      <p className="ob-exp-c">Your free kit looks like this. This one is ours.</p>
      {EXPORT_PICTURES.map((r) => (
        <span key={r.src} className="ob-exp-f">
          <img src={r.src} alt={r.alt} width={1000} height={562} loading="lazy" decoding="async" />
        </span>
      ))}
    </div>
  )

  const formSide = (
    <div key="form" className={`ob-left ob-left--b${beat}${exiting ? ' is-exiting' : ''}`} data-testid="onboarding-first-win">
      {beat === 1 && (
        <>
          <div role="status" className="ob-hey">
            {sendFailed ? (
              lineReady && <p className="ob-hello is-failed" data-testid="onboarding-verify-line">Your confirmation email didn’t send. You can resend it from Settings.</p>
            ) : (
              <p className="ob-hello">
                You’re in, <b>{firstName}</b>.
                {lineReady && owes && <span data-testid="onboarding-verify-line"> Check your inbox to confirm your email.</span>}
              </p>
            )}
          </div>
          <h1 className="ob-h1" ref={headingRef} tabIndex={-1} data-h1="1">{h1}</h1>
          <p className="ob-lead">Pick a colour or paste its code. We’ll build the shades and check that text on them is readable.</p>
          <div className={`ob-fld${saving ? ' is-inert' : ''}`}>
            <label className="ob-lab" htmlFor="onb-hex">Brand colour</label>
            <div className={`ob-field${bad ? ' is-bad' : ''}`}>
              <label className="ob-well" htmlFor="onb-well" aria-hidden="true">
                <span className={`ob-well-sw${normalised ? '' : ' is-empty'}`} style={normalised ? { backgroundColor: normalised } : undefined} />
              </label>
              <input
                id="onb-hex"
                className="ob-hex"
                type="text"
                name="brand-colour"
                aria-label="Brand colour"
                value={text}
                placeholder="#FF5A1F"
                autoComplete="off"
                autoCapitalize="characters"
                spellCheck={false}
                aria-invalid={bad}
                aria-describedby="onb-help"
                maxLength={7}
                onChange={(e) => setHex(e.target.value)}
                onPaste={(e) => {
                  // A code copied with spaces around it: the length limit would cut its end off.
                  const code = normHex(e.clipboardData.getData('text'))
                  if (code) { e.preventDefault(); setHex(code) }
                }}
                onBlur={() => { if (text.trim()) setTouched(true) }}
                onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); press() } }}
              />
              <span className="ob-pick">
                <span aria-hidden="true">Pick</span>
                <input
                  id="onb-well"
                  className="ob-well-in"
                  type="color"
                  title="Pick a colour"
                  value={(normalised || UIL4B_EXAMPLE.action).toLowerCase()}
                  aria-label="Pick a colour"
                  onChange={(e) => setHex(String(e.target.value).toUpperCase())}
                />
              </span>
            </div>
            <p className="ob-help is-bad" id="onb-help" aria-live="polite">
              {bad ? 'Use a code like #FF5A1F: a # and six characters, 0 to 9 or A to F.' : ''}
            </p>
          </div>
          <div className="ob-try">
            <p className="ob-lab" id="onb-try">No colour yet? Try one</p>
            <div
              className="ob-sws"
              role="radiogroup"
              aria-labelledby="onb-try"
              onKeyDown={(e) => radioKey(e, (el) => (el.dataset.sw ? chooseSample(el.dataset.sw, { focus: false }) : chooseTry(el.dataset.try)))}
            >
              {TRY_COLOURS.map((c, i) => (
                <button
                  key={c.hex}
                  type="button"
                  className="ob-try-c"
                  role="radio"
                  data-try={c.hex}
                  aria-label={c.name}
                  aria-checked={triedIndex === i}
                  tabIndex={(triedIndex >= 0 ? triedIndex === i : !start && i === 0) ? 0 : -1}
                  onClick={() => chooseTry(c.hex)}
                >
                  <i style={{ backgroundColor: c.hex }} />
                </button>
              ))}
              {showChip && BRANDS.map((b) => (
                <button
                  key={b.id}
                  type="button"
                  className="ob-sw"
                  role="radio"
                  data-sw={b.id}
                  aria-checked={start === b.id}
                  tabIndex={start === b.id ? 0 : -1}
                  onClick={() => chooseSample(b.id)}
                >
                  <span className="ob-sw-strip" aria-hidden="true">
                    {b.colors.map((c) => <i key={c.hex} style={{ backgroundColor: c.hex }} />)}
                  </span>
                  {b.name} sample
                </button>
              ))}
            </div>
          </div>
          <div className="ob-foot">
            <button type="button" className="ob-pill" data-go="1" aria-disabled={settling || undefined} onMouseDown={keepField} onClick={pressButton}>
              {pill}
            </button>
          </div>
          <div className="ob-other" role="group" aria-labelledby="onb-or">
            <span id="onb-or">Or go straight to</span>
            {starts.map((win) => (
              <a
                key={win.id}
                className="ob-nx"
                href={win.route}
                data-start={win.id}
                data-first-win={win.id}
                onClick={link(() => chooseFirstWin(win))}
              >
                {routeLabel(win.route)}
              </a>
            ))}
          </div>
          {/* The pricing is not hidden: the tier truth stays as one sentence with a real link. */}
          <p className="ob-free">All of this is free. <Link to="/plans">See what Pro adds</Link></p>
        </>
      )}

      {beat === 2 && (
        <>
          {!phone && <BackButton onBack={back} />}
          <h1 className="ob-h1 ob-a" style={{ '--d': '170ms' }} tabIndex={-1} data-h1="1">{h1}</h1>
          <p className="ob-lead ob-a" style={{ '--d': '230ms' }}>One for headings, one for body text.</p>
          <div
            className="ob-pairs ob-a"
            style={{ '--d': '290ms' }}
            role="radiogroup"
            aria-label="Heading and body fonts"
            onKeyDown={(e) => radioKey(e, (el) => choosePair(el.dataset.pair))}
          >
            {pairs.map((p) => {
              const label = pairLabel(p)
              return (
                <button
                  key={p.id}
                  type="button"
                  className="ob-pair"
                  role="radio"
                  data-pair={p.id}
                  aria-checked={p.id === pairId}
                  tabIndex={p.id === pairId ? 0 : -1}
                  onClick={() => choosePair(p.id)}
                >
                  <span className="ob-pair-ag" aria-hidden="true" style={{ fontFamily: stack(p.heading), fontWeight: p.heading.weight }}>Ag</span>
                  <span className="ob-pair-t">
                    <span className="ob-pair-n" style={{ fontFamily: stack(p.heading), fontWeight: p.heading.weight }}>{label.name}</span>
                    <span className="ob-pair-d" style={{ fontFamily: stack(p.body), fontWeight: p.body.weight }}>{label.note}</span>
                  </span>
                </button>
              )
            })}
          </div>
          <p className={`ob-pair-help${fontFailed ? ' is-failed' : ''}`} role="status">{pairHelp}</p>
          <div className="ob-foot ob-a" style={{ '--d': '350ms' }}>
            <button type="button" className="ob-pill" data-go="1" aria-disabled={settling || undefined} onClick={pressButton}>
              {pill}
            </button>
          </div>
        </>
      )}

      {beat === 3 && (
        <>
          {!phone && <BackButton onBack={back} />}
          <h1 className="ob-h1" tabIndex={-1} data-h1="1">{h1}</h1>
          <p className="ob-lead">Your colours and fonts are saved together. You can change any of it later.</p>
          <div className={`ob-fld${saving ? ' is-inert' : ''}`}>
            <label className="ob-lab" htmlFor="onb-name">Project name</label>
            <div className="ob-field is-name">
              <input
                id="onb-name"
                className="ob-hex ob-name"
                type="text"
                name="project-name"
                aria-label="Project name"
                value={name}
                autoComplete="off"
                maxLength={NAME_MAX}
                aria-describedby={isPro ? undefined : 'onb-limit'}
                onChange={(e) => { setSettling(false); setName(e.target.value) }}
                onFocus={(e) => e.target.select()}
                onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); if (!settling) press() } }}
              />
            </div>
          </div>
          <div className="ob-foot">
            {errored && <p className="ob-status is-err" role="alert">Your project didn’t save. Check your connection and try again. Your choices are still here.</p>}
            {status === 'full' && (
              <p className="ob-status is-err" role="alert">
                Your free account is full. <Link to="/plans">See Pro</Link> for as many projects as you like, or skip without saving this one.
              </p>
            )}
            <p className="ob-sr" role="status">{saving ? 'Saving…' : ''}</p>
            <button type="button" className="ob-pill" data-go="1" aria-busy={saving} aria-disabled={settling || undefined} onMouseDown={keepField} onClick={pressButton}>
              {pill}
            </button>
            {!isPro && <p className="ob-limit" id="onb-limit" data-testid="onboarding-free-limit">A free account keeps {FREE_SAVE_LIMITS.projects} projects.</p>}
          </div>
          {narrow && exportsBlock}
        </>
      )}
    </div>
  )

  const previewSide = (
    <div key="preview" className={`ob-right ob-right--b${beat}`}>
      <div className="ob-cap">
        <p aria-live="polite"><span>{caption}</span></p>
        {offerSample && (
          <button type="button" className="ob-use" data-sw={UIL4B_EXAMPLE.id} onClick={() => chooseSample(UIL4B_EXAMPLE.id)}>Use this one</button>
        )}
      </div>
      <div className="ob-sheet">
        {beat === 1 ? (
          <div className={`ob-pal ob-pal--full${repaint ? ' is-repaint' : ''}`} role="list" aria-label="Your brand colours">
            {cols.map((c, i) => column(c, i))}
          </div>
        ) : (
          <div
            className="ob-spec ob-pan"
            key={`spec-${beat}`}
            style={{ backgroundColor: cover ? action : ground, color: cover ? fgFor(action) : ink }}
          >
            <div className="ob-spec-in">
              <p className="ob-spec-h ob-a" style={{ '--d': '160ms', fontFamily: stack(shownPair.heading), fontWeight: shownPair.heading.weight }}>
                {cover ? projectName : (sample ? sample.line : 'Headings look like this')}
              </p>
              {!cover && (
                <p className="ob-spec-b ob-a" style={{ '--d': '220ms', fontFamily: stack(shownPair.body), fontWeight: shownPair.body.weight }}>
                  {sample ? sample.para : 'Body text looks like this, at 16 pixels. Most of your pages will use this size.'}
                </p>
              )}
              <p className="ob-spec-p ob-a" style={{ '--d': '220ms' }}>{specLine}</p>
              <div className="ob-rail" aria-hidden="true">
                {RAIL_SIZES.map((s, i) => {
                  const face = s >= 25 ? shownPair.heading : shownPair.body
                  return (
                    <span key={s} className="ob-rail-i">
                      <b className="ob-a ob-rail-g" style={{ '--d': `${280 + i * 20}ms`, fontFamily: stack(face), fontWeight: face.weight, fontSize: `${s}px` }}>Ag</b>
                      <small className="ob-rail-l">{s}</small>
                    </span>
                  )
                })}
              </div>
            </div>
            <div className="ob-pal ob-pal--side" role="list" aria-label="Your brand colours">
              {cols.map((c, i) => column(c, i))}
            </div>
          </div>
        )}
      </div>
      {!narrow && exportsBlock}
    </div>
  )

  return (
    <div ref={rootRef} className={rootClass} data-beat={beat} onKeyDown={onRootKey}>
      <header className="ob-bar">
        {phone && beat > 1 ? <BackButton onBack={back} /> : <span className="ob-lock"><BrandLockup label="UI L4B" /></span>}
        <div className="ob-cnt">
          <span className="ob-cnt-t">Step {beat} of 3</span>
          <span className="ob-segs" aria-hidden="true">
            <i className="ob-seg is-on" />
            <i className={`ob-seg${beat >= 2 ? ' is-on' : ''}`} />
            <i className={`ob-seg${beat >= 3 ? ' is-on' : ''}`} />
          </span>
        </div>
        {/* One screen of choices, and one way out. Skipping does the same as every other leave: onboarding is done, and the person goes on to their projects (or the checkout they came to pay for). */}
        <a
          className={`ob-skip${saving ? ' is-full' : ''}`}
          href={resumeTarget || FIRST_RUN_DESTINATION}
          data-skip="1"
          onClick={link(skipFirstWin)}
        >
          {skipLabel(resumeTarget)}
        </a>
      </header>

      <main className="ob-main" id="main" tabIndex={-1}>
        {narrow ? [previewSide, formSide] : [formSide, previewSide]}
      </main>
    </div>
  )
}
