import { Fragment, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import PillNav from '../components/PillNav'
import SpectrumFooter from '../components/spectrum/SpectrumFooter'
import HomeFinalCall from '../components/home/HomeFinalCall'
import { FreeList, ProFigures, ProList } from '../components/home/PlanLists'
import { PLAN_ICON_PATHS, bandHue } from '../components/home/planListArt'
import { FreeFigure, PlanFigure } from '../components/plans/PlanParts'
import { useAuth } from '../contexts/AuthContext'
import { useProLayer } from '../contexts/ProLayerContext'
import { AI_LIMITS, FREE_SAVE_LIMITS, useSubscription } from '../contexts/SubscriptionContext'
import { billingOpenError, useBackFromBilling, useHostBillingNotice } from '../utils/hostedBillingNotice'
import useMediaQuery from '../hooks/useMediaQuery'
import { usePriceRetry, usePrices, useProPrice } from '../hooks/usePrices'
import { digitRuns } from '../utils/digitRuns'
import { formatMoney } from '../config/planLadder'
import { COLOUR_SYSTEMS } from '../config/colourSystems'
import { comingLine } from '../config/exportFormats'
import { TOOL_COUNT, numberWord } from '../components/spectrum/spectrumFacts'
// The offers, cadences and billed lines live in one module that every surface
// describing Free and Pro reads: Settings, Checkout and the upgrade modal too.
import {
  BILLED_EVERY, BILLING_OPTIONS, DEFAULT_BILLING, FREE_ACCOUNT_LINE, MADE_WITH_LINE, PRO_ROWS, PRO_VALUE,
  canCheckout, perMonth, priceState, priceStateCopy, resolveOffers, subscriptionCadence,
  THEME_FACTS,
} from '../config/planFacts'
// The pair of cards reuses the homepage's sheet; the page's own sheet follows it,
// every selector under `.pricing`. Imported here so it rides this lazy route's
// chunk. The Spectrum ground and the footer are styled by spectrum.css, which `/`
// already loads in the entry.
import { PAGE_HEADINGS } from '../data/pageHeadings'
import '../styles/pages/home-tokens.css'
import '../styles/pages/home-plans.css'
import '../styles/pages/pricing.css'

// ═════════════════════════════════════════════════════════════════════════════
// PRICING — /plans.
//
// Reading order: headline and lead, the pair (Free, and Pro with its billing
// switch, price, terms and button), the comparison table (its head sticks and
// carries the Pro price and button once the pair's button has scrolled away),
// the questions, the closing call and the footer.
//
// ── NOTHING ON THIS PAGE IS A TYPED NUMBER ──────────────────────────────────
// Every figure is imported from the module that also DRIVES it, so the page
// cannot drift from the product without a test going red.
//   AI_LIMITS / FREE_SAVE_LIMITS → src/config/plans.js (api/_lib/plans.js mirror)
//   COLOUR_SYSTEMS               → what the palette engine gates on
//   PRO_VALUE                     → src/config/planFacts.js, which quotes the library, icon and export gates
//   export formats               → src/config/exportFormats.js, which renders the buttons
//   offers, trials, savings      → src/config/planFacts.js over the one ladder
//   prices                       → /api/get-prices via usePrices(); nothing typed
// ═════════════════════════════════════════════════════════════════════════════

const AI = AI_LIMITS

// A plain line with no price claim, so it stays true whatever the live price or currency is.
const HEADLINE = PAGE_HEADINGS['/plans']

// Someone already on Pro is not told to upgrade.
const PRO_HEADLINE = 'You’re on Pro. Every kit and tool is yours.'
const HERO_LEAD = `Pro gives you all ${THEME_FACTS.countWord} kits, ${AI.pro.daily} AI generations a day, all ${numberWord(COLOUR_SYSTEMS.length)} colour systems, unlimited projects and exports without the ${MADE_WITH_LINE}.`
// Under 1200px Free sits below Pro, off the first screen, so the intro names it and links down to it.
const STACKED_LEAD = `, with all ${numberWord(TOOL_COUNT)} tools. Pro adds all ${THEME_FACTS.countWord} kits, ${AI.pro.daily} AI generations a day, all ${numberWord(COLOUR_SYSTEMS.length)} colour systems and unlimited projects.`

const CANCEL_LINE = 'Cancel Pro any time. Keep every export you made.'
const STRIPE_LINE = 'Secure checkout by Stripe.'

const SAME_ON_BOTH = `All ${numberWord(TOOL_COUNT)} tools. Every code copy, plus images of your palettes, tints and status colours, as often as you like. The same AI model. Files stay in your browser. ${comingLine()}`.trim()

// The offer with a free trial and the one without, from the ladder.
const TRIAL_OFFER = BILLING_OPTIONS.find((o) => o.trialDays)
const PLAIN_OFFER = BILLING_OPTIONS.find((o) => !o.trialDays)

// The questions, in the order a buyer asks them.
const FAQS = [
  {
    q: 'When am I charged?',
    a: `${TRIAL_OFFER.label} starts with a ${TRIAL_OFFER.trialDays}-day free trial, so nothing is charged today; the first payment is taken when the trial ends. ${PLAIN_OFFER.label} has no trial, so the first payment is taken today. Pro then renews each month or year until you cancel.`,
  },
  {
    q: 'How do I cancel?',
    // The last three sentences are Terms 6A word for word; plans-copy.test.js keeps them in step.
    a: 'Open Settings, then Plan and billing, and choose Cancel plan. Stripe’s billing page opens to confirm it. Pro stays on until the end of the period you’ve paid for, and Settings shows the date it ends. Wherever you live, you can withdraw from a Pro subscription within 14 days of the day we first charge you, without giving a reason. In the app, open Settings, then Plan and billing, choose Withdraw from Pro and confirm. Your subscription ends and Pro stops straight away.',
  },
  {
    q: 'Can I get a refund?',
    a: 'Cancelling stops the next payment. It doesn’t refund the period you’re in, and you keep Pro until that period ends. Within 14 days of your first payment you can instead withdraw from Pro in Settings and get a full refund, but Pro ends straight away. Cancel during the free trial and you’re never charged. If you think a charge is wrong, ask support.',
  },
  {
    q: 'Do prices include tax?',
    a: 'Yes. Prices include tax where it applies, so the price you see is the price you pay. Checkout shows the exact amount before you pay. For a tax invoice, ask support.',
  },
  {
    q: 'What happens to my work if Pro ends?',
    a: `Every file you exported is yours: it’s on your computer. Your account stays, and Free’s limits apply from then on: ${FREE_SAVE_LIMITS.projects} saved projects with ${FREE_SAVE_LIMITS.customIcons} icons in each, ${AI.free.daily} AI generations a day, and the “Made with UI L4B” line on new exports.`,
  },
  {
    q: 'Do my files get uploaded?',
    a: 'Most image and video work runs in the browser. The AI features are the exception: they send what you type or upload to an AI provider. The Alt Text Generator sends your image, for example.',
  },
  {
    q: 'What counts as one generation?',
    a: 'One image described by the Alt Text generator, or one prompt produced by an AI tool. Browsing, editing palettes, building type scales, exporting a brand kit and everything else in the toolkit are unmetered, because they run in your browser.',
  },
]

// Each comparison group borrows the icon and hue of the Pro list row it matches.
const GROUP_ROW = { AI: 'ai', Colour: 'colour-systems', Libraries: 'library', Icons: 'icon-packs', 'Your work': 'saves', Exports: 'white-label' }
function groupArt(group) {
  const index = PRO_ROWS.findIndex((row) => row.id === GROUP_ROW[group])
  if (index < 0) return null
  return { d: PLAN_ICON_PATHS[PRO_ROWS[index].icon], color: bandHue('pro', index, PRO_ROWS.length) }
}

// Every number in a Free value is set a little heavier, so the eye can run down a column.
function Figures({ text }) {
  return (
    <span>
      {digitRuns(text).map((run, i) => (run.num ? <span key={i} className="pl-n">{run.text}</span> : run.text))}
    </span>
  )
}

// One comparison cell, printed by the table and by the stacked list under 1200.
function FreeValue({ row }) {
  // "Included in <kit>": the free kit's export, ticked like Pro's.
  if (row.free !== null && row.free.startsWith('Included')) {
    return (
      <span className="pl-v">
        <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12l5 5L20 7" /></svg>
        <span>{row.free}</span>
      </span>
    )
  }
  if (row.free !== null) return <Figures text={row.free} />
  return (
    <span className="pl-v">
      <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" strokeWidth="2" strokeLinecap="round"><path d="M6 12h12" /></svg>
      <span className="sr-only">Not included</span>
    </span>
  )
}
function ProValue({ row }) {
  // What Pro gives is the heaviest thing in the row: its figures, and "Unlimited" and "All 8" whole.
  if (row.pro !== 'Included') return <span><ProFigures text={row.pro} /></span>
  return (
    <span className="pl-v">
      <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12l5 5L20 7" /></svg>
      <span>Included</span>
    </span>
  )
}

const unitOf = (offer) => (offer.months === 12 ? 'year' : 'month')
const ctaLabel = (offer) => (offer.trialDays ? `Start ${offer.trialDays}-day free trial` : 'Get Pro')

const SEG_KEYS = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }

// Under "Pro ends on ..." in the Pro card: the button that undoes it. It makes the same
// call as BillingBanner's, and mounting this is what tells the banner to stand down.
function EndingNotice({ alertKey, line, openPortal, children }) {
  useHostBillingNotice(alertKey)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  useBackFromBilling(useCallback(() => setBusy(false), []))
  const errorRef = useRef(null)
  // On a phone the message lands behind the tab bar, so bring it into view.
  useEffect(() => { if (error) errorRef.current?.scrollIntoView({ block: 'nearest' }) }, [error])
  const keep = async () => {
    if (busy) return
    setBusy(true)
    setError('')
    try {
      await openPortal()
    } catch (err) {
      setBusy(false)
      setError(billingOpenError(err))
    }
  }
  return (
    <div className="pa-ending">
      <div className="pa-ending-go">
        <button type="button" className="hpl-btn hpl-go pa-go pa-go--plain" onClick={keep} aria-disabled={busy || undefined}>
          <span>{busy ? 'Opening…' : 'Keep Pro'}</span>
        </button>
        {children}
      </div>
      {error && <p className="pa-ending-err" role="alert" ref={errorRef}>{error}</p>}
      <div className="pa-foot pa-foot--date"><p>{line}</p></div>
    </div>
  )
}

export default function Pricing() {
  const { user, loading: authLoading } = useAuth()
  const { isPro, loading: subLoading, subscription, billingAlert, openPortal } = useSubscription()
  const location = useLocation()
  // Seeded from `?billing=`, validated against the options the switch can
  // show, so a stale `?billing=quarterly` falls back rather than putting the
  // page into a state its own switch cannot represent.
  // `?plan=<checkoutPlan>` is what the upgrade dialog sends, so the cadence
  // picked there arrives selected here.
  const [billing, setBilling] = useState(() => {
    const params = new URLSearchParams(location.search)
    const asked = params.get('billing')
    if (BILLING_OPTIONS.some((o) => o.id === asked)) return asked
    const byPlan = BILLING_OPTIONS.find((o) => o.checkoutPlan === params.get('plan'))
    return byPlan ? byPlan.id : DEFAULT_BILLING
  })
  // The price swap animates only after the person has used the switch, so
  // first paint is still.
  const [switched, setSwitched] = useState(false)
  // Arriving from an unpaid checkout (`?left=checkout`): say so once. The flag is
  // read at mount and then taken off the URL, so a reload does not repeat it.
  const navigate = useNavigate()
  const [leftCheckout] = useState(() => new URLSearchParams(location.search).get('left') === 'checkout')
  useEffect(() => {
    if (!leftCheckout) return
    const params = new URLSearchParams(window.location.search)
    params.delete('left')
    const search = params.toString()
    navigate({ pathname: window.location.pathname, search: search ? `?${search}` : '', hash: window.location.hash }, { replace: true })
  }, [leftCheckout, navigate])
  // The table head prints the Pro price and button once the pair's button has
  // scrolled up under the nav.
  const [stuck, setStuck] = useState(false)
  const [open, setOpen] = useState({})
  // Under 768 the Pro list shows its first rows; this opens the rest.
  const [allRows, setAllRows] = useState(false)
  // The line-by-line comparison repeats the two cards in more detail, so it is closed at rest.
  // A link to /plans#compare has asked for it, so it arrives open, there or from this page.
  const [compareOpen, setCompareOpen] = useState(() => location.hash === '#compare')
  // The location itself is compared, not its key: a hash typed into the address bar has no key of
  // its own. A change of query alone (a dialog opening) leaves the comparison as it was.
  const [compareFor, setCompareFor] = useState(location)
  if (compareFor !== location) {
    setCompareFor(location)
    if (location.hash === '#compare' && (compareFor.hash !== '#compare' || compareFor.search === location.search)) setCompareOpen(true)
  }
  // Closed, it stays reachable by find-in-page where the browser has `until-found`. React drops
  // that value of `hidden`, so it is set on the element; elsewhere it is a plain `hidden`.
  const compareRef = useRef(null)
  useLayoutEffect(() => {
    const body = compareRef.current
    if (compareOpen) body.removeAttribute('hidden')
    else body.setAttribute('hidden', 'onbeforematch' in document.body ? 'until-found' : '')
  }, [compareOpen])
  useEffect(() => {
    const body = compareRef.current
    const onMatch = () => flushSync(() => setCompareOpen(true))
    body.addEventListener('beforematch', onMatch)
    return () => body.removeEventListener('beforematch', onMatch)
  }, [])
  // Under 1200 a docked bar carries the Pro action whenever the page's own
  // action is off screen.
  const [barOn, setBarOn] = useState(false)
  const rootRef = useRef(null)
  const freeGoRef = useRef(null)
  const actRef = useRef(null)
  const ctaRef = useRef(null)
  const segRefs = useRef({})
  // Set when a recovery action replaces the Pro button, so focus follows the swap.
  const keepCtaFocus = useRef(false)

  // The live prices. useProPrice() knows whether the price service answered;
  // usePrices() is the same cache read raw, which resolveOffers needs.
  const price = useProPrice()
  const { prices } = usePrices()
  const { retrying, retry } = usePriceRetry()
  const currency = price.currency
  const { offers } = resolveOffers({ prices, currency, loaded: price.loaded })
  // A Pro account prints the cadence it is on, not the one the switch would offer.
  // When the record cannot say (a founder account, or a month with no stored
  // count), no price is printed for it.
  const accountOffer = isPro ? offers.find((o) => o.id === subscriptionCadence(subscription)) : undefined
  const offer = accountOffer || offers.find((o) => o.id === billing) || offers[0]
  // ONE STATE decides every price word and whether any button may reach
  // checkout: only 'live' does (planFacts.js priceState).
  const state = priceState({ price, offers, selectedId: offer.id, retrying })
  const live = canCheckout(state)
  const outage = state === 'unreachable' || state === 'no-currency' || state === 'cadence-missing'
  // When another cadence still has a price the service did answer, and only the
  // selected cadence is unavailable; the note says which.
  const otherOffer = offers.find((o) => o.id !== offer.id && o.amountLabel)
  const stateCtx = { surface: 'plans', currencyLabel: price.currencyLabel, selectedLabel: offer.label, otherLabel: otherOffer?.label || offers.find((o) => o.id !== offer.id)?.label }
  const stateCopy = priceStateCopy(state, stateCtx)
  // A visitor in another currency reads "US$4", never a bare "$" that could be their own.
  const money = (amount) => formatMoney(amount, currency, { qualify: true })
  const freeAmount = money(0)

  // THE PRO CTA IS THE REAL CHECKOUT WIRING. Every paid button links to
  // /checkout for the chosen cadence. A plain click opens the sign-up layer over
  // this page: signed out it starts at the account step, signed in at the plan
  // step, and it hands off to checkout from there. A modified click (new tab or
  // window) keeps the plain link, and /checkout still asks for an account.
  const proLayer = useProLayer()
  const proTo = `/checkout?plan=${offer.checkoutPlan}`
  const proBusy = subLoading || !price.loaded
  const openPro = (event) => {
    if (proBusy) { event.preventDefault(); return }
    if (authLoading) return
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    proLayer.openLayer({ billing: offer.id })
  }
  const label = ctaLabel(offer)

  const chooseBilling = (id) => {
    setBilling(id)
    setSwitched(true)
  }

  // The switch is one tab stop; the arrow keys move the choice and its focus.
  const onSegKey = (event, index) => {
    const step = SEG_KEYS[event.key]
    if (!step) return
    event.preventDefault()
    const next = offers[(index + step + offers.length) % offers.length]
    chooseBilling(next.id)
    segRefs.current[next.id]?.focus()
  }

  // One observer on the pair's action row: once it has gone up under the nav,
  // the table head takes over the Pro price and button.
  useEffect(() => {
    const el = actRef.current
    if (!el || typeof IntersectionObserver === 'undefined') return undefined
    const observer = new IntersectionObserver(([entry]) => {
      setStuck(!entry.isIntersecting && entry.boundingClientRect.bottom < 64)
    }, { rootMargin: '-64px 0px 0px 0px' })
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  // The recovery actions replace the Pro button with another element (the buy
  // link, or the loading link), which drops focus to the page. Put it back on
  // the new Pro button, and stop once the prices have settled. If focus has
  // gone somewhere else on purpose, leave it there.
  useEffect(() => {
    if (!keepCtaFocus.current) return
    const active = document.activeElement
    if (active && active !== document.body && active !== ctaRef.current) {
      keepCtaFocus.current = false
      return
    }
    ctaRef.current?.focus({ preventScroll: true })
    if (price.loaded) keepCtaFocus.current = false
  }, [price.loaded, state, offer.id])

  // What a Pro account is on: a trial, a plan set to end, or neither. Read off the
  // same fields Settings prints, and only a date still to come is said.
  const [openedAt] = useState(() => Date.now())
  // A date most of a year off carries its year, or it could be read as the one just gone; its month is short to keep it on one line.
  const dayMonth = (ms) => new Date(ms).toLocaleDateString(undefined, ms - openedAt > 300 * 86_400_000
    ? { day: 'numeric', month: 'short', year: 'numeric' }
    : { day: 'numeric', month: 'long' })
  const trialEnd = Number.isFinite(subscription?.trialEndsAt) ? subscription.trialEndsAt : null
  const onTrial = isPro && subscription?.status === 'trialing' && (trialEnd === null || trialEnd > openedAt)
  const ending = isPro && !!subscription?.cancelAtPeriodEnd
  const endsOn = ending && subscription.currentPeriodEnd > openedAt ? dayMonth(subscription.currentPeriodEnd) : ''

  // The scheduled end is said in the card with its own Keep Pro (EndingNotice), so the floating
  // notice does not cover the card it is about.
  const endAlert = ending && endsOn && billingAlert?.kind === 'cancel-scheduled' ? billingAlert : null

  // The date stands where a price would: no amount is known, and the date is the news.
  const dateSay = endsOn ? ['Pro ends on', endsOn] : !ending && onTrial && trialEnd ? ['Free until', dayMonth(trialEnd)] : null
  // The plan is named from the account's own record, never from the switch or a list price: the record
  // holds no amount, so today's price could differ from what this account pays.
  const planName = accountOffer ? `${accountOffer.label} plan` : 'Pro plan'

  // The words the price slot prints, by state.
  const bestOffer = offers.find((o) => o.id === DEFAULT_BILLING)
  const noTrialOffer = offers.find((o) => !o.trialDays)
  const liveAmount = live ? money(perMonth(offer.total, offer.months)) : ''
  const liveTotal = live ? money(offer.total) : ''
  let detail1 = ''
  let detail2 = ''
  let foot1
  let foot2 = ''
  if (isPro) {
    if (endsOn) foot1 = `${accountOffer ? `${planName}. ` : ''}Your saved projects stay.`
    else if (ending) foot1 = 'Pro ends when this billing period does. Your saved projects stay.'
    else if (dateSay) foot1 = `Your ${accountOffer ? planName.toLowerCase() : planName} is charged after the trial. Cancel any time before it ends.`
    else if (subscription) foot1 = 'Your receipts are in Settings.'
  } else if (live) {
    detail1 = offer.trialDays
      ? `Free for ${offer.trialDays} days, then ${liveTotal} a ${unitOf(offer)}.`
      : `${liveTotal} today, then ${liveTotal} each month.`
    if (offer.trialDays) {
      if (noTrialOffer?.total != null) detail2 = <><span className="pa-keep">Or {money(noTrialOffer.total)} month to month,</span> <span className="pa-keep">charged today.</span></>
    } else if (bestOffer?.total != null && bestOffer.id !== offer.id) {
      detail2 = `Or ${money(perMonth(bestOffer.total, bestOffer.months))} a month, billed ${BILLED_EVERY[bestOffer.id]}.`
    }
    foot1 = CANCEL_LINE
    foot2 = STRIPE_LINE
  } else {
    detail1 = stateCopy.line1
    detail2 = stateCopy.line2
    foot1 = stateCopy.under
  }
  const priceSize = live || state === 'loading' || state === 'retrying' ? 'pa-amt' : 'pa-amt pa-amt--word'
  // Every price state holds the live slot's height, so the Pro button does not move when the price lands.
  const fx = switched ? ' pl-fx' : ''
  const fxKey = switched ? billing : 'first'

  // The Pro action, by state. Only 'live' links to checkout; every other state
  // is a button that cannot reach it. No-currency has no Pro action at all.
  const waiting = state === 'loading' || state === 'retrying'
  let proCta = null
  if (isPro) {
    proCta = (
      <Link ref={ctaRef} className="hpl-btn hpl-ghost ui-pill-out" to="/settings" state={{ section: 'support' }}>
        <span>Manage plan</span>
      </Link>
    )
  } else if (state === 'cadence-missing') {
    // This cadence has no price in the visitor's currency, so retrying would
    // fail again; the useful action is the cadence that can be bought.
    proCta = (
      <button
        type="button"
        ref={ctaRef}
        className="hpl-btn hpl-go pa-go pa-go--plain"
        aria-describedby="pricing-noprice"
        onClick={() => { keepCtaFocus.current = true; chooseBilling(otherOffer.id) }}
      >
        {stateCopy.button}
      </button>
    )
  } else if (live) {
    proCta = (
      <Link
        ref={ctaRef}
        className="hpl-btn hpl-go pa-go pa-go--plain"
        to={proTo}
        aria-disabled={proBusy ? 'true' : undefined}
        onClick={openPro}
      >
        <span key={fxKey} className={fx.trim() || undefined}>{label}</span>
      </Link>
    )
  } else if (state !== 'no-currency') {
    // Loading, retrying, unreachable: no link to checkout. One button in every
    // one of those states, so it keeps focus through a Retry, and it holds the
    // Pro button's place while the price is checked.
    proCta = (
      <button
        type="button"
        ref={ctaRef}
        className="hpl-btn hpl-go pa-go pa-go--plain"
        aria-describedby={outage ? 'pricing-noprice' : undefined}
        aria-disabled={waiting ? 'true' : undefined}
        aria-busy={state === 'retrying' ? 'true' : undefined}
        onClick={() => { if (waiting) return; keepCtaFocus.current = true; retry() }}
      >
        {waiting ? (stateCopy.button || label) : stateCopy.button}
      </button>
    )
  }
  const hasAction = proCta !== null
  // Side by side (1200 and up) Free is the left panel, so it comes first in the
  // markup and Tab runs left to right. Stacked, Pro sits above Free and its
  // action comes first. useMediaQuery picks one tree: CSS `order` would leave the
  // tab order behind the picture.
  const wide = useMediaQuery('(min-width: 1200px)')
  const proFirst = hasAction && !wide
  // With the height for it, the switch sits on the price it changes; otherwise it shares the plan's row.
  const switchByPrice = useMediaQuery('(min-width: 1200px) and (min-height: 800px)')

  // The docked bar's one action, by state: Pro's pill when the live price is
  // up, the recovery button when the price is down or missing, Free's toolkit
  // link when Pro has no action. Never on a Pro account.
  let barKind = null
  if (!isPro && !subLoading) {
    if (live) barKind = 'price'
    // 'retrying' keeps the bar a Retry was pressed in, so the press has an answer on screen.
    else if (state === 'unreachable' || state === 'cadence-missing' || state === 'retrying') barKind = 'action'
    else if (state === 'no-currency') barKind = 'toolkit'
  }

  // One observer for the bar. Its root is the screen less the bar's 64px, so a
  // button sitting under the bar counts as off screen. The bar shows while the
  // page's own action is off screen, and hides while the closing call or the
  // footer is on screen, so one ink pill is in view at a time.
  useEffect(() => {
    const root = rootRef.current
    if (!root || typeof IntersectionObserver === 'undefined') return undefined
    const main = hasAction ? ctaRef.current : freeGoRef.current
    const ends = [root.querySelector('.hm-close'), root.querySelector('footer')]
    const seen = new Map()
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => seen.set(entry.target, entry.isIntersecting))
      setBarOn(seen.get(main) === false && !ends.some((el) => seen.get(el) === true))
    }, { rootMargin: '0px 0px -64px 0px' })
    ;[main, ...ends].forEach((el) => { if (el) observer.observe(el) })
    return () => observer.disconnect()
  }, [hasAction, state, isPro])

  // The closing Pro button is the same action as the panel's, so it has the same words. A Pro
  // account has nothing to buy and a missing price means no offer.
  const closePro = isPro || outage ? null : !live ? (
    // Checking the price: the button holds its place and links nowhere.
    <button type="button" className="hm-close-cta" aria-disabled="true"><span>{label}</span></button>
  ) : (
    <Link
      className="hm-close-cta"
      to={proTo}
      aria-disabled={proBusy ? 'true' : undefined}
      onClick={openPro}
    >
      <span>{label}</span>
    </Link>
  )

  // Beside the closing button: what is charged, and when.
  let closeLead = `Free is ${freeAmount}, with no time limit.`
  if (closePro && live) {
    closeLead = offer.trialDays
      ? `Free is ${freeAmount}. Pro is free for ${offer.trialDays} days, then ${liveTotal} a ${unitOf(offer)}. Cancel any time.`
      : `Free is ${freeAmount}. Pro is ${liveTotal} today, then ${liveTotal} each month. Cancel any time.`
  }

  // Free's card is placed in the markup by `proFirst`: Pro first when it has an
  // action and the cards are stacked (its switch and button are the first thing a
  // keyboard reaches, and it is first on the phone and tablet), Free first
  // otherwise. Side by side, the grid seats Free left in either order.
  const freeCard = (
    <div key="free" id="free" tabIndex={-1} className="hpl-card hpl-free">
      <div className="pa-freehead">
        <div className="pa-planrow">
          <h2 className="hpl-plan">Free</h2>
          {user && !isPro && !subLoading && <span className="pa-tag pa-tag--free">Your plan</span>}
        </div>
        <p className="hpl-amount">{freeAmount}</p>
        <p className="hpl-note pa-freenote">You don’t need a card, and there’s no time limit.</p>
        <FreeFigure />
        <div className="hpl-freefoot">
          {/* The toolkit opens without a sign-up gate and lands on the workspace. */}
          <Link ref={freeGoRef} className="hpl-btn hpl-ghost ui-pill-out" to="/projects">Open the toolkit</Link>
          {!user && <p>{FREE_ACCOUNT_LINE}</p>}
        </div>
      </div>
      <FreeList />
    </div>
  )

  const showSwitch = !isPro && state !== 'no-currency'
  const billingSwitch = showSwitch && (
    <div className="pl-switch" role="radiogroup" aria-label="Billing">
      {offers.map((o, index) => (
        <button
          key={o.id}
          type="button"
          role="radio"
          ref={(node) => { segRefs.current[o.id] = node }}
          className={`pl-seg${billing === o.id ? ' pl-on' : ''}`}
          aria-checked={billing === o.id}
          tabIndex={billing === o.id ? 0 : -1}
          onClick={() => chooseBilling(o.id)}
          onKeyDown={(event) => onSegKey(event, index)}
        >
          {/* Until the live price gives a saving its room is held, so the switch never changes width. */}
          <span className="pl-seglab" data-hold={o.months > 1 && !(o.saving > 0) ? `${o.label} · Save 00%` : undefined}>
            <span>{o.saving > 0 ? <>{o.label} · <span className="pl-save">Save {o.saving}%</span></> : o.label}</span>
          </span>
        </button>
      ))}
    </div>
  )
  const showPill = live && !isPro
  // The docked bar and the stuck table head: what is charged, and when.
  const chargeWhen = offer.trialDays ? `After ${offer.trialDays} days free.` : 'Charged today.'
  // Under 1200 the docked bar carries the price, so the head only names the plan.
  const headPrice = stuck && showPill && wide
  const stickyPro = headPrice
    ? <><span>Pro · <strong className="hpl-num">{liveTotal}</strong> a {unitOf(offer)}</span> <span className="pl-headsub">{chargeWhen} Cancel any time.</span></>
    : 'Pro'
  const pillOn = stuck && showPill

  // The same card, built once so the pair can seat it before or after Free (see `proFirst`).
  const proCard = (
    <div key="pro" className="hpl-card hpl-pro pa-pro">
      <div className={`pa-pro-grid${isPro ? ' pa-pro-grid--mine' : ''}`}>
        <div className="pa-pro-top">
          <div className="pa-proline">
            <div className="pa-planrow">
              <h2 className="hpl-plan">Pro</h2>
              {isPro && <span className="pa-tag pa-tag--pro">{onTrial ? 'Free trial' : 'Your plan'}</span>}
            </div>
            {!switchByPrice && billingSwitch}
          </div>
          <p className="hpl-tagline">Full access and all {THEME_FACTS.countWord} kits.</p>
          {switchByPrice && billingSwitch}
          {/* A Pro account has nothing to buy: it reads the plan it is on, or the date that plan ends. */}
          {isPro ? (
            <p className="pa-price"><span className="pa-amt pa-amt--word pa-amt--date"><span>{dateSay ? <>{dateSay[0]} <span className="pa-sentence">{dateSay[1]}</span></> : planName}</span></span></p>
          ) : (
            <p key={fxKey} className={`pa-price${fx}`} aria-live="polite">
              <span className={priceSize}>{live ? liveAmount : stateCopy.word}</span>
              {live && <span className="pa-per">{offer.months > 1 ? `a month, billed ${BILLED_EVERY[offer.id]}` : 'a month'}</span>}
            </p>
          )}
        </div>
        {!isPro && (
          <div key={`slot-${fxKey}`} className={`pa-slot${fx}`} id={outage ? 'pricing-noprice' : undefined}>
            <p>{detail1}</p>
            <p>{detail2}</p>
          </div>
        )}
        <PlanFigure />
        <div className={`pa-act${hasAction ? '' : ' pa-act--none'}`} ref={actRef}>
          {endAlert ? (
            <EndingNotice key={endAlert.key} alertKey={endAlert.key} line={foot1} openPortal={openPortal}>{proCta}</EndingNotice>
          ) : <>
          {hasAction && <div className="pa-cta">{proCta}</div>}
          <div key={`foot-${fxKey}`} className={`pa-foot${onTrial || ending ? ' pa-foot--date' : ''}${fx}`}>
            {/* A sentence that does not fit moves down whole. */}
            <p>{(foot1 ? foot1.split(/(?<=\.)\s+/) : []).map((s, i) => <Fragment key={s}>{i > 0 && ' '}<span className="pa-sentence">{s.trim()}</span></Fragment>)}</p>
            <p>{foot2}</p>
          </div>
          </>}
        </div>
      </div>
      <ProList collapsed={!allRows} />
      <button
        type="button"
        className="hpl-more"
        aria-expanded={allRows}
        aria-controls="pp-prolist"
        onClick={() => setAllRows((value) => !value)}
      >
        {allRows ? 'Show fewer' : `Show all ${PRO_ROWS.length} Pro features`}
        <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M6 9l6 6 6-6" />
        </svg>
      </button>
    </div>
  )

  return (
    <div className="spectrum pricing" ref={rootRef} inert={proLayer.open || undefined}>
      {/* The marketing nav, exactly as `/` mounts it. */}
      <PillNav variant="spectrum" />
      <div className="sp-grain" aria-hidden="true" />

      <main id="main" tabIndex={-1}>
        <header className="pa-wrap pa-head">
          <h1 className="pa-h1" id="pricing-h1">{isPro ? PRO_HEADLINE : HEADLINE}</h1>
          {isPro || wide
            ? <p className="pa-lead">{isPro ? HERO_LEAD.replace('Pro gives you', 'You have') : HERO_LEAD}</p>
            : <p className="pa-lead"><a className="pa-tofree" href="#free">Free is {freeAmount}</a>{STACKED_LEAD}</p>}
          {leftCheckout && <p className="pa-left-note" role="status"><svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>No charge. {offer.label} is still selected.</p>}
        </header>

        <div className="pa-wrap">
          <div className="hpl pa-hpl">
            <div className={`pa-pair${hasAction ? '' : ' pa-pair--ff'}`}>
              {proFirst ? [proCard, freeCard] : [freeCard, proCard]}
            </div>
          </div>

          <section className="pl-panel" id="compare" aria-labelledby="pl-tbl-h">
            <h2 id="pl-tbl-h" className="pl-cmph">
              <button
                type="button"
                className="pl-q pl-cmp"
                aria-expanded={compareOpen}
                aria-controls="pl-cmp-body"
                onClick={() => setCompareOpen((value) => !value)}
              >
                <span>See what you get with Pro</span>
                <svg className="pl-pm" aria-hidden="true" width="18" height="18" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
                  <path d="M2.5 8h11" />
                  <path className="pl-pmv" d="M8 2.5v11" />
                </svg>
              </button>
            </h2>
            <div id="pl-cmp-body" ref={compareRef}>
            <table className="pl-t">
              <caption className="sr-only">Free and Pro compared</caption>
              <thead>
                <tr>
                  <th scope="col">What you get</th>
                  <th scope="col" className="pl-ink">Free</th>
                  <th scope="col" className="pl-ink">
                    <div className="pl-headpro">
                      <span key={`head-${fxKey}`} className={`pl-headlabel${headPrice ? ' pl-headlabel--price' : ''}${fx}`}>{stickyPro}</span>
                      {/* Only a live price may link to checkout; every other state, and a Pro account, has no pill in the markup. */}
                      {showPill && (
                        <Link
                          className={`pl-pill${pillOn ? ' is-on' : ''}`}
                          to={proTo}
                          onClick={openPro}
                          aria-hidden={pillOn ? undefined : 'true'}
                          tabIndex={pillOn ? 0 : -1}
                        >
                          {label}
                        </Link>
                      )}
                    </div>
                  </th>
                </tr>
              </thead>
              {PRO_VALUE.map((group) => {
                const art = groupArt(group.group)
                return (
                  <tbody key={group.group}>
                    <tr>
                      <th scope="rowgroup" colSpan={3} className="pl-gh">
                        <span className="pl-ghin">
                          {art && (
                            <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke={art.color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                              <path d={art.d} />
                            </svg>
                          )}
                          {group.group}
                        </span>
                      </th>
                    </tr>
                    {group.rows.map((row) => (
                      <tr className="pl-r" key={row.label}>
                        <th scope="row" className="pl-l">{row.label}</th>
                        <td className="pl-f"><FreeValue row={row} /></td>
                        <td className="pl-p"><ProValue row={row} /></td>
                      </tr>
                    ))}
                  </tbody>
                )
              })}
              <tbody className="pl-same">
                <tr>
                  <th scope="row">Same on both plans</th>
                  <td colSpan={2}><p>{SAME_ON_BOTH}</p></td>
                </tr>
              </tbody>
            </table>
            {/* Under 1200 the table gives way to one stack per group: the label, then Free and Pro on their own lines. */}
            <div className="pl-stack">
              {PRO_VALUE.map((group, gi) => {
                const art = groupArt(group.group)
                return (
                  <section key={group.group} aria-labelledby={`pl-sg-${gi}`}>
                    <h3 id={`pl-sg-${gi}`} className="pl-sh">
                      {art && (
                        <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={art.color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                          <path d={art.d} />
                        </svg>
                      )}
                      {group.group}
                    </h3>
                    <dl>
                      {group.rows.map((row) => (
                        <div className="pl-srow" key={row.label}>
                          <dt>{row.label}</dt>
                          <dd className="pl-val pl-val--free">
                            <span className="pl-vl">Free</span>
                            <span className="pl-vv"><FreeValue row={row} /></span>
                          </dd>
                          <dd className="pl-val pl-val--pro">
                            <span className="pl-vl">Pro</span>
                            <span className="pl-vv"><ProValue row={row} /></span>
                          </dd>
                        </div>
                      ))}
                    </dl>
                  </section>
                )
              })}
              <section className="pl-ssame" aria-labelledby="pl-same-h">
                <h3 id="pl-same-h">Same on both plans</h3>
                <p>{SAME_ON_BOTH}</p>
              </section>
            </div>
            </div>
          </section>
        </div>

        <section className="pa-wrap pa-faq" aria-labelledby="pl-faq-h">
          <div className="pa-faq-grid">
            <h2 id="pl-faq-h" className="pa-h2">Common questions</h2>
            <div>
              {FAQS.map((f, i) => {
                const expanded = !!open[i]
                return (
                  <div className={`pl-item${i === FAQS.length - 1 ? ' pl-endq' : ''}`} key={f.q}>
                    <h3>
                      <button
                        type="button"
                        className="pl-q"
                        id={`pl-q-${i}`}
                        aria-expanded={expanded}
                        aria-controls={`pl-a-${i}`}
                        onClick={() => setOpen((prev) => ({ ...prev, [i]: !prev[i] }))}
                      >
                        <span>{f.q}</span>
                        <svg className="pl-pm" aria-hidden="true" width="18" height="18" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
                          <path d="M2.5 8h11" />
                          <path className="pl-pmv" d="M8 2.5v11" />
                        </svg>
                      </button>
                    </h3>
                    <div id={`pl-a-${i}`} role="region" aria-labelledby={`pl-q-${i}`} hidden={!expanded} className="pl-ans"><p>{f.a}</p></div>
                  </div>
                )
              })}
              {/* "ask support" is the feedback form, the one place a question reaches the team. */}
              <div className="pa-more">
                <p className="pa-more-h">Something else?</p>
                <p className="pa-more-p">
                  If yours isn’t here, <Link className="hpl-link pa-help" to="/feedback">ask support</Link> and we’ll add it to this list.
                </p>
              </div>
            </div>
          </div>
        </section>

        <HomeFinalCall
          toolkitTo="/projects"
          heading={`Start with all ${numberWord(TOOL_COUNT)} tools.`}
          lead={closeLead}
          actions={(
            <>
              <Link className="hm-close-ghost ui-pill-out" to="/projects">Open the toolkit</Link>
              {closePro}
            </>
          )}
        />
      </main>

      {barKind && (
        <aside className="pl-bar" data-on={barOn ? 'true' : 'false'} aria-label={barKind === 'toolkit' ? 'Toolkit' : 'Pro plan'}>
          {barKind === 'price' && (
            <>
              <div key={`bar-${fxKey}`} className={`pl-bar-text${fx}`}>
                <p className="pl-bar-top"><span className="pl-bar-pro">Pro · </span><strong className="hpl-num">{liveTotal}</strong> a {unitOf(offer)}</p>
                <p className="pl-bar-sub"><span>{chargeWhen}</span> <span>Cancel any time.</span></p>
              </div>
              <Link className="pl-bar-go" to={proTo} onClick={openPro} tabIndex={barOn ? 0 : -1}>
                <span key={`bar-label-${fxKey}`} className={fx.trim() || undefined}>{label}</span>
              </Link>
            </>
          )}
          {barKind === 'action' && (
            <>
            <p className="pl-bar-text pl-bar-say">{stateCopy.bar || stateCopy.line1}</p>
            <button
              type="button"
              className="pl-bar-go"
              onClick={proCta.props.onClick}
              aria-busy={state === 'retrying' ? 'true' : undefined}
              tabIndex={barOn ? 0 : -1}
            >
              {/* At very large text the sentence beside it is dropped, so the button says what it reloads. */}
              {stateCopy.alone ? <><span className="pl-bar-full">{stateCopy.button}</span><span className="pl-bar-alone">{stateCopy.alone}</span></> : stateCopy.button}
            </button>
            </>
          )}
          {barKind === 'toolkit' && (
            <Link className="hm-close-ghost ui-pill-out pl-bar-ghost" to="/projects" tabIndex={barOn ? 0 : -1}>Open the toolkit</Link>
          )}
        </aside>
      )}

      <SpectrumFooter toolkitTo="/projects" home />
    </div>
  )
}
