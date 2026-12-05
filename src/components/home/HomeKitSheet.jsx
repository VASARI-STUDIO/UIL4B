import { useId, useState } from 'react'
import ShowcaseViewer from './ShowcaseViewer'
import { PlanSwitch } from './HomeKitBook'
import KitLock from './KitLock'
import { FEATURED_KIT, KITS, isProOnly, kitPageSrc, pageLabel, sheetColumns, shotPage, viewerPagesFor } from './homeKits'
import { useKitPlan } from './kitPlan'
import '../../styles/pages/home-kits.css'

// The showcase's kit sections: the Studio kits row (every live kit, each with its own page, not following the
// page picker) and the contact sheet (every page of the featured kit, with the Pro/Free switch).

const lowerFirst = (text) => `${text.charAt(0).toLowerCase()}${text.slice(1)}`
const ZOOM = (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M14 4h6v6M10 20H4v-6M20 4l-7 7M4 20l7-7" />
  </svg>
)

// Phones show the first PHONE_TILES pages until "Show all" is pressed (the cap itself is in home-kits.css).
const PHONE_TILES = 8

const viewerFor = (kit, free, start) => ({
  title: `${kit.name} visual guidelines, ${free ? 'Free' : 'Pro'}`,
  tier: free ? 'free' : 'pro',
  brand: `${kit.name}, ${lowerFirst(kit.business)}`,
  items: viewerPagesFor(kit, free),
  start,
})

export function KitRow() {
  const labelId = useId()
  const [open, setOpen] = useState(null)
  return (
    <div className="hsc-group" data-kit-row="">
      <p className="hsc-rowlabel" id={labelId}>Studio kits <span className="hsc-rownote">Each kit shows its own page.</span></p>
      <ul className="hsc-row hsc-row--kits" role="list" aria-labelledby={labelId} data-hsc-rail="">
        {KITS.map((kit, i) => {
          const n = shotPage(kit)
          const alt = `${kit.kitName} kit, sample brand ${kit.name}`
          return (
            <li key={kit.id} style={{ '--ar': 16 / 9, '--reveal-delay': `${i * 32}ms` }}>
              <figure className="hsc-fig">
                <button type="button" className="hsc-open" aria-haspopup="dialog" aria-label={`Enlarge ${alt}`} onClick={() => setOpen(viewerFor(kit, false, n - 1))}>
                  <span className="hsc-page">
                    <img src={kitPageSrc(kit, n, 'm')} alt={`${kit.name} visual guidelines, page ${n}, ${pageLabel(kit, n).toLowerCase()}`} width="480" height="270" loading="lazy" decoding="async" data-pin-nopin="true" />
                  </span>
                  <span className="hsc-zoom" aria-hidden="true">{ZOOM}</span>
                </button>
                <figcaption className="hsc-cap">
                  <span className="hsc-cap1"><span className="hsc-name">{kit.kitName}</span></span>
                  <span className="hsc-cap2">{`Sample brand: ${kit.name}, ${lowerFirst(kit.business)}`}</span>
                </figcaption>
              </figure>
            </li>
          )
        })}
      </ul>
      {open && <ShowcaseViewer kit={open} onClose={() => setOpen(null)} />}
    </div>
  )
}

export function KitSheet({ kit = FEATURED_KIT }) {
  const headId = useId()
  const [plan] = useKitPlan()
  const [open, setOpen] = useState(null)
  const [all, setAll] = useState(false)
  const free = plan === 'free'
  const total = kit.pro.length
  const pages = Array.from({ length: total }, (_, i) => i + 1)
  const openAt = (n) => {
    if (free && isProOnly(kit, n)) return
    setOpen(viewerFor(kit, free, free ? viewerPagesFor(kit, true).findIndex((p) => p.src === kitPageSrc(kit, n, 'l', true)) : n - 1))
  }
  return (
    <div className="hsc-group kb-sheet" data-plan={plan}>
      <div className="kb-sheet-top">
        <div>
          <p className="kb-sheet-h" id={headId}>Every page of one kit, on each plan.</p>
          <p className="kb-sheet-sub">{`${kit.kitName} kit, shown with the sample brand ${kit.name}. ${total} pages on Pro, ${kit.free.length} on Free.`}</p>
        </div>
        <div className="kb-sw-wrap"><PlanSwitch large label="Plan, contact sheet" /></div>
      </div>
      <ul className={all ? 'kb-grid' : 'kb-grid is-capped'} role="list" aria-labelledby={headId} data-plan={plan} style={{ '--kb-cols': sheetColumns(total) }}>
        {pages.map((n) => {
          const locked = free && isProOnly(kit, n)
          const label = `Page ${n} of ${total}, ${pageLabel(kit, n).toLowerCase()}`
          return (
            <li key={n} data-n={n}>
              <button
                type="button"
                className="kb-tile"
                data-pro={isProOnly(kit, n)}
                aria-haspopup="dialog"
                aria-label={locked ? `${label}. Locked.` : `Enlarge ${lowerFirst(label)}`}
                aria-disabled={locked}
                onClick={() => openAt(n)}
              >
                <img src={kitPageSrc(kit, n, 'm')} alt="" width="480" height="270" loading="lazy" decoding="async" />
                <KitLock />
              </button>
            </li>
          )
        })}
      </ul>
      {total > PHONE_TILES && (
        <button type="button" className="kb-more" aria-expanded={all} onClick={() => setAll((v) => !v)}>
          {all ? `Show the first ${PHONE_TILES}` : `Show all ${total} pages`}
        </button>
      )}
      {open && <ShowcaseViewer kit={open} onClose={() => setOpen(null)} />}
    </div>
  )
}
