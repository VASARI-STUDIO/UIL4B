import { useEffect, useMemo, useRef, useState } from 'react'
import { prefersReducedMotion } from '../spectrum/reducedMotion'
import KitLock from './KitLock'
import ShowcaseViewer from './ShowcaseViewer'
import { freeToPro, isProOnly, kitPageSrc, pageLabel, shotPage, viewerPagesFor } from './homeKits'
import { useKitPlan } from './kitPlan'
import '../../styles/pages/home-kits.css'

// Card 2's book: one studio kit's guidelines, page by page, with a Pro/Free switch.
// A Pro-only page is locked on the thumbnails once the switch is on Free; the big page never locks:
// switching to Free moves to the nearest Free page, and a locked thumbnail says so under the page.

/** The Pro/Free switch. Both switches on the page read the one shared plan. */
export function PlanSwitch({ large = false, label = 'Plan' }) {
  const [plan, setPlan] = useKitPlan()
  return (
    <span className={large ? 'kb-sw kb-sw--lg' : 'kb-sw'} role="group" aria-label={label} data-plan={plan}>
      <span className="kb-sw-thumb" aria-hidden="true" />
      {['pro', 'free'].map((p) => (
        <button key={p} type="button" className="kb-sw-b" aria-pressed={plan === p} onClick={() => setPlan(p)}>
          {p === 'pro' ? 'Pro' : 'Free'}
        </button>
      ))}
    </span>
  )
}

/** The file bar under the book: the file's name and size on the chosen plan, and the switch. */
export function KitBar({ kit }) {
  const [plan] = useKitPlan()
  const free = plan === 'free'
  const longest = `${kit.id}-visual-guidelines-free.pdf`.length
  return (
    <div className="hx-bar kb-bar" style={{ '--kb-fn': `${longest}ch` }}>
      <span className="hx-file">
        <svg aria-hidden="true" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="rgba(239,238,234,.6)" strokeWidth="1.8" strokeLinejoin="round">
          <path d="M6 3h8l4 4v14H6zM14 3v4h4" />
        </svg>
        <span className="hx-mono hx-fname">{`${kit.id}-visual-guidelines${free ? '-free' : ''}.pdf`}</span>
        <span className="hx-mono hx-dim hx-fsize">{free ? kit.free.length : kit.pro.length} pages</span>
      </span>
      <PlanSwitch />
    </div>
  )
}

export default function KitBook({ kit }) {
  const [plan] = useKitPlan()
  const free = plan === 'free'
  const total = kit.pro.length
  const freePages = useMemo(() => [...freeToPro(kit)].sort((x, y) => x - y), [kit])
  const all = useMemo(() => Array.from({ length: total }, (_, i) => i + 1), [total])
  const [at, setAt] = useState(() => shotPage(kit))
  const [note, setNote] = useState('')
  const [say, setSay] = useState('')
  const [range, setRange] = useState('')
  const [open, setOpen] = useState(null)
  const [seenPlan, setSeenPlan] = useState(plan)
  const [failed, setFailed] = useState(false)
  const stripRef = useRef(null)
  const [dir, setDir] = useState(1)

  const proOnly = (n) => isProOnly(kit, n)
  const nearestFree = (n) => freePages.reduce((best, p) => (Math.abs(p - n) < Math.abs(best - n) ? p : best), freePages[0])
  const step = (n, d) => (!free ? n + d : d > 0 ? (freePages.find((p) => p > n) ?? n) : ([...freePages].reverse().find((p) => p < n) ?? n))
  const labelFor = (n) => `Page ${n} of ${total}, ${pageLabel(kit, n).toLowerCase()}${free && proOnly(n) ? ', Pro' : ''}`
  const largeSrc = (n) => kitPageSrc(kit, n, 'l', free && !proOnly(n))

  // The plan changed: on a Pro-only page, move to the nearest Free page and say so under the page.
  if (seenPlan !== plan) {
    setSeenPlan(plan)
    setNote('')
    let moved = ''
    if (free && proOnly(at)) {
      const to = nearestFree(at)
      moved = ` Page ${at} is in Pro, so the page now shown is ${to}.`
      setNote(`Page ${at} is in Pro. Showing page ${to}.`)
      setDir(0)
      setAt(to)
    }
    setSay((free ? `Free: ${kit.free.length} of ${total} pages. Locked pages are Pro.` : `Pro: all ${total} pages.`) + moved)
  }

  // The large page: the next picture is decoded before it replaces the one in view, which fades out underneath.
  const src = largeSrc(at)
  const [layers, setLayers] = useState(() => ({ top: { src, k: 0 }, under: null }))
  useEffect(() => {
    if (src === layers.top.src) return undefined
    let dead = false
    const img = new Image()
    img.src = src
    const put = () => {
      if (dead) return
      setFailed(false)
      setLayers((l) => ({ top: { src, k: l.top.k + 1, dir }, under: l.top }))
    }
    img.onerror = () => { if (!dead) setFailed(true) }
    ;(img.decode ? img.decode() : Promise.resolve()).then(put, () => {})
    return () => { dead = true }
  }, [src, dir, layers.top.src])
  useEffect(() => {
    if (!layers.under) return undefined
    const t = window.setTimeout(() => setLayers((l) => ({ ...l, under: null })), prefersReducedMotion() ? 140 : 240)
    return () => window.clearTimeout(t)
  }, [layers.under])

  // The strip scrolls in whole thumbnails: its left edge is always the start of one, never a cut one.
  // The tail padding makes the last scroll position a whole-thumbnail position too.
  const geo = () => {
    const strip = stripRef.current
    const a = strip.children[0]
    const b = strip.children[1]
    const pitch = b.offsetLeft - a.offsetLeft
    const padx = a.getBoundingClientRect().left - strip.getBoundingClientRect().left + strip.scrollLeft
    const gap = pitch - a.offsetWidth
    const cwc = strip.clientWidth - 2 * padx
    return { pitch, gap, cwc, vw: Math.max(1, Math.floor((cwc + gap) / pitch)) }
  }
  const rangeLabel = () => {
    const { pitch, vw } = geo()
    const first = Math.max(1, Math.min(total - vw + 1, Math.round(stripRef.current.scrollLeft / pitch) + 1))
    setRange(`${first} to ${Math.min(total, first + vw - 1)} of ${total}`)
  }
  useEffect(() => {
    const strip = stripRef.current
    if (!strip || typeof ResizeObserver === 'undefined') return undefined
    const fit = () => {
      const { pitch, gap, cwc, vw } = geo()
      strip.style.setProperty('--tail', `${cwc + gap - vw * pitch}px`)
      rangeLabel()
    }
    const observer = new ResizeObserver(fit)
    observer.observe(strip)
    return () => observer.disconnect()
    // geo and rangeLabel only read the strip; a new page count is what changes the fit.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [total])
  const first = useRef(true)
  useEffect(() => {
    const { pitch, vw } = geo()
    const k = Math.max(0, Math.min(total - vw, Math.round(at - 1 - (vw - 1) / 2)))
    stripRef.current.scrollTo({ left: k * pitch, behavior: first.current || prefersReducedMotion() ? 'auto' : 'smooth' })
    first.current = false
  }, [at, total])

  const go = (n, d, focusThumb) => {
    n = Math.max(1, Math.min(total, n))
    if (n === at) return
    if (free && proOnly(n)) {
      setNote(`Page ${n} is in Pro.`)
      setSay(`Page ${n} is in Pro.`)
      return
    }
    setNote('')
    setDir(d === undefined ? (n > at ? 1 : -1) : d)
    setAt(n)
    if (focusThumb) stripRef.current.querySelector(`[data-n="${n}"]`)?.focus({ preventScroll: true })
  }
  const openAt = (n) => {
    if (free && proOnly(n)) { setSay(`Page ${n} is in Pro.`); return }
    const pages = freePages
    setOpen({
      title: `${kit.name} visual guidelines, ${free ? 'Free' : 'Pro'}`,
      tier: free ? 'free' : 'pro',
      brand: `${kit.name}, ${kit.business.charAt(0).toLowerCase()}${kit.business.slice(1)}`,
      items: viewerPagesFor(kit, free),
      start: free ? pages.indexOf(n) : n - 1,
    })
  }
  const onStripKey = (e) => {
    const to = { ArrowLeft: step(at, -1), ArrowRight: step(at, 1), Home: free ? freePages[0] : 1, End: free ? freePages[freePages.length - 1] : total }[e.key]
    if (to === undefined) return
    e.preventDefault()
    go(to, undefined, true)
  }
  const onPageKey = (e) => {
    const to = { ArrowLeft: step(at, -1), ArrowRight: step(at, 1) }[e.key]
    if (to === undefined) return
    e.preventDefault()
    go(to)
  }

  const { top, under } = layers
  return (
    <div className="kb-view" role="group" aria-label={`${kit.name}'s brand guidelines, page by page`}>
      <button
        type="button"
        className="kb-page"
        aria-haspopup="dialog"
        aria-label={`Enlarge ${labelFor(at).toLowerCase()}`}
        data-err={failed ? '1' : undefined}
        onClick={() => openAt(at)}
        onKeyDown={onPageKey}
      >
        {under && <img key={`u${under.k}`} className="kb-pimg" src={under.src} alt="" />}
        <img
          key={`t${top.k}`}
          className={top.k ? 'kb-pimg is-in' : 'kb-pimg'}
          style={{ '--dir': top.dir ?? 0 }}
          src={top.src}
          alt={`${kit.name} visual guidelines, page ${at}, ${pageLabel(kit, at).toLowerCase()}`}
          width="1280"
          height="720"
          loading={top.k ? undefined : 'lazy'}
          decoding="async"
        />
      </button>
      <div className="kb-line">
        <span className="kb-pname">{pageLabel(kit, at)}</span>
        <span className="kb-pnum">Page <span className="hx-mono">{at}</span> of <span className="hx-mono">{total}</span></span>
      </div>
      <p className="kb-sub">
        <span className="kb-note">{note}</span>
        <span className="kb-range" aria-hidden="true">{range}</span>
      </p>
      <div className="kb-strip" ref={stripRef} role="group" aria-label="All pages" data-plan={plan} onScroll={() => stripRef.current && rangeLabel()} onKeyDown={onStripKey}>
        {all.map((n) => (
          <button
            key={n}
            type="button"
            className="kb-th"
            data-n={n}
            data-pro={proOnly(n)}
            aria-current={n === at}
            aria-label={labelFor(n)}
            tabIndex={n === at ? 0 : -1}
            onClick={() => go(n, undefined, false)}
          >
            <img src={kitPageSrc(kit, n, 's')} alt="" width="120" height="68" loading="lazy" decoding="async" />
            <KitLock />
          </button>
        ))}
      </div>
      <p className="kb-cap">{`${kit.name}, ${kit.business.charAt(0).toLowerCase()}${kit.business.slice(1)}. Switch to Free to see which pages lock.`}</p>
      <p className="sr-only" role="status" aria-live="polite">{say}</p>
      {open && <ShowcaseViewer kit={open} onClose={() => setOpen(null)} />}
    </div>
  )
}
