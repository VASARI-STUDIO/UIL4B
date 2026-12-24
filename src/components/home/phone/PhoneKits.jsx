import { Suspense, useState } from 'react'
import { lazyRoute as lazy } from '../../../utils/lazyRoute'
import { KIT_MENU, samplePageUrl } from '../../../config/exportKitMenu'
import { FREE_KIT } from '../../../data/exportThemes'
import ChunkBoundary from '../ChunkBoundary'
import '../../../styles/pages/home-phone.css'

const PhoneKitViewer = lazy(() => import('./PhoneKitViewer'))

// THE KITS ON A PHONE: one large photo of a kit out in the street, then the four kits to swipe.
// A tap on a kit opens every page of it.

const BUS = [480, 800, 1104]
const busSet = (ext) => BUS.map((w) => `/home-exports/busstop-kit-${w}.${ext} ${w}w`).join(', ')
const tierOf = (kit) => (kit.id === FREE_KIT ? 'Free' : 'Pro')

export default function PhoneKits() {
  const [open, setOpen] = useState(null)
  return (
    <div className="pho pho-kits">
      <h2 id="examples-h" className="pho-h" tabIndex={-1}>Then take it out into the world.</h2>
      <p className="pho-sub">Pick a kit and get your brand guidelines, ready to hand over.</p>
      <picture>
        <source type="image/avif" srcSet={busSet('avif')} sizes="100vw" />
        <img className="pho-bus" src="/home-exports/busstop-kit-800.webp" srcSet={busSet('webp')} sizes="100vw" width="1104" height="1380" loading="lazy" decoding="async" alt="A bus stop poster in L4B Blue with the UI L4B logo, reading Build the kit once" />
      </picture>
      <p className="pho-cap">A poster made with UI L4B’s own brand kit.</p>
      <ul className="pho-strip" role="list" aria-label="Brand kits" data-overflow-ok="">
        {KIT_MENU.map((kit) => (
          <li key={kit.id}>
            <button type="button" aria-haspopup="dialog" onClick={() => setOpen(kit)}>
              <img src={samplePageUrl(kit, '16x9', 1)} width="1280" height="720" loading="lazy" decoding="async" alt="" />
              <span><span className="sr-only">See every page of </span>{kit.name} <small>{tierOf(kit)}</small></span>
            </button>
          </li>
        ))}
      </ul>
      {open && (
        <ChunkBoundary fallback={null}>
          <Suspense fallback={null}><PhoneKitViewer kit={open} tier={tierOf(open)} onClose={() => setOpen(null)} /></Suspense>
        </ChunkBoundary>
      )}
    </div>
  )
}
