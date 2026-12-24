import { useId, useState } from 'react'
import ShowcaseViewer from './ShowcaseViewer'
import { FEATURED_KIT, KITS, inUsePage, kitPageSrc, pageLabel, sheetColumns, shotPage, viewerPagesFor } from './homeKits'
import { useMediaOn } from '../tools-map/toolIndexHooks'
import '../../styles/pages/home-kits.css'

// The showcase's kit sections: the Studio kits row (every live kit, each with its own page, not following the
// page picker) and the contact sheet (every page of the featured kit).

const lowerFirst = (text) => `${text.charAt(0).toLowerCase()}${text.slice(1)}`
const ZOOM = (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M14 4h6v6M10 20H4v-6M20 4l-7 7M4 20l7-7" />
  </svg>
)

// Phones show the first PHONE_TILES pages until "Show all" is pressed (the cap itself is in home-kits.css).
const PHONE_TILES = 8

const viewerFor = (kit, start) => ({
  title: `${kit.name} visual guidelines`,
  tier: 'pro',
  brand: `${kit.name}, ${lowerFirst(kit.business)}`,
  items: viewerPagesFor(kit),
  start,
})

export function KitRow() {
  const labelId = useId()
  const phone = useMediaOn('(max-width: 767px)')
  const [open, setOpen] = useState(null)
  return (
    <div className="hsc-group" data-kit-row="">
      <p className="hsc-rowlabel" id={labelId}>Studio kits <span className="hsc-rownote">Each kit shows its own page.</span></p>
      <ul className="hsc-row hsc-row--kits" role="list" aria-labelledby={labelId} data-hsc-rail="">
        {KITS.map((kit, i) => {
          const n = phone ? inUsePage(kit) : shotPage(kit)
          const alt = `${kit.kitName} kit, made with UI L4B's own brand`
          return (
            <li key={kit.id} style={{ '--ar': 16 / 9, '--reveal-delay': `${i * 32}ms` }}>
              <figure className="hsc-fig">
                <button type="button" className="hsc-open" aria-haspopup="dialog" aria-label={`Enlarge ${alt}`} onClick={() => setOpen(viewerFor(kit, n - 1))}>
                  <span className="hsc-page">
                    <img src={kitPageSrc(kit, n, phone ? 'l' : 'm')} alt={`${kit.name} visual guidelines, page ${n}, ${pageLabel(kit, n).toLowerCase()}`} width="480" height="270" loading="lazy" decoding="async" data-pin-nopin="true" />
                  </span>
                  <span className="hsc-zoom" aria-hidden="true">{ZOOM}</span>
                </button>
                <figcaption className="hsc-cap">
                  <span className="hsc-cap1"><span className="hsc-name">{kit.kitName}</span></span>
                  <span className="hsc-cap2">{`Made with UI L4B's own brand`}</span>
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
  const [open, setOpen] = useState(null)
  const [all, setAll] = useState(false)
  const total = kit.pages.length
  const pages = Array.from({ length: total }, (_, i) => i + 1)
  return (
    <div className="hsc-group kb-sheet">
      <div className="kb-sheet-top">
        <p className="kb-sheet-h" id={headId}>Every page of one kit.</p>
        <p className="kb-sheet-sub">{`${kit.kitName} kit, made with UI L4B's own brand. All ${total} pages.`}</p>
      </div>
      <ul className={all ? 'kb-grid' : 'kb-grid is-capped'} role="list" aria-labelledby={headId} style={{ '--kb-cols': sheetColumns(total) }}>
        {pages.map((n) => {
          const label = `Page ${n} of ${total}, ${pageLabel(kit, n).toLowerCase()}`
          return (
            <li key={n} data-n={n}>
              <button
                type="button"
                className="kb-tile"
                aria-haspopup="dialog"
                aria-label={`Enlarge ${lowerFirst(label)}`}
                onClick={() => setOpen(viewerFor(kit, n - 1))}
              >
                <img src={kitPageSrc(kit, n, 'm')} alt="" width="480" height="270" loading="lazy" decoding="async" />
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
