import { useEffect } from 'react'
import PillNav from '../components/PillNav'
import SpectrumFooter from '../components/spectrum/SpectrumFooter'
import HomeHero from '../components/home/HomeHero'
import { AutoplayOwner } from '../components/home/AutoplayOwner'
import HomeFinalCall from '../components/home/HomeFinalCall'
import HomeProof from '../components/home/HomeProof'
import DeferredSection from '../components/home/DeferredSection'
import { useBelowFoldReady } from '../components/home/useBelowFoldReady'
import { lazyRoute as lazy } from '../utils/lazyRoute'
import {
  PHONE, loadBookmarks, loadTry, loadExports, loadShowcase, loadPlans,
  loadPhoneBookmarks, loadPhoneTools, loadPhoneExports, loadPhoneKits, loadPhonePlans, prefetchBelowFold,
} from '../components/home/belowFoldSections'
import { useMediaOn } from '../components/tools-map/toolIndexHooks'
import { usePageAnchors } from '../components/spectrum/usePageAnchors'
// THE FRONT DOOR'S SHEET, SO IT IS RENDER-BLOCKING ON PURPOSE: this page is
// `/`, the first paint, which must not wait on a chunk. The budget test
// (tests/unit/home-asset-budget.test.js) holds its size.
import '../styles/pages/spectrum.css'
import '../styles/pages/home-tokens.css'
import '../styles/pages/home-hero.css'

// The sales page: hero, bookmarks, try the tools, exports, examples, proof,
// plans and the final call, then the footer. Every section is a landmark target
// with an id (#top #bookmarks #try #exports #examples #proof #plans #start) and
// an h2 that takes focus when a link jumps to it.
//
// Pricing detail lives at /plans; the Pro calls to action and "View plans" go
// there. "Open the toolkit" goes straight to /projects for everyone, signed out
// included. Sign-up happens only when a visitor saves or exports.
//
// Landmarks: one <header> (the nav), one <main id="main"> from the hero to the
// final call, one <footer>.

// The sections below the fold, each in a chunk with its own stylesheet, so the
// entry chunk and the render-blocking sheet carry the hero, the proof band and
// the final call only. DeferredSection says when they start.
// The page fetches the same chunks when it is idle (belowFoldSections.js), so
// they are usually in the cache before a section is asked to mount. Each
// stand-in's height at every width is in deferredSection.css.
const HomeBookmarks = lazy(loadBookmarks)
const HomeTry = lazy(loadTry)
const HomeExports = lazy(loadExports)
const HomeShowcase = lazy(loadShowcase)
const HomePlans = lazy(loadPlans)
// Under 768 the bookmarks, tools, exports, kits and plans are sections of their own (components/home/phone),
// under the same ids and headings, so every link into the page still lands.
const PhoneBookmarks = lazy(loadPhoneBookmarks)
const PhoneTools = lazy(loadPhoneTools)
const PhoneExports = lazy(loadPhoneExports)
const PhoneKits = lazy(loadPhoneKits)
const PhonePlans = lazy(loadPhonePlans)

export default function Spectrum() {
  usePageAnchors()
  const below = useBelowFoldReady()
  const phone = useMediaOn(PHONE)
  const [Bookmarks, bookmarks] = phone ? [PhoneBookmarks, loadPhoneBookmarks] : [HomeBookmarks, loadBookmarks]
  const [Tools, tools] = phone ? [PhoneTools, loadPhoneTools] : [HomeTry, loadTry]
  const [Exports, exportsLoad] = phone ? [PhoneExports, loadPhoneExports] : [HomeExports, loadExports]
  const [Examples, examples] = phone ? [PhoneKits, loadPhoneKits] : [HomeShowcase, loadShowcase]
  const [Plans, plans] = phone ? [PhonePlans, loadPhonePlans] : [HomePlans, loadPlans]
  useEffect(() => prefetchBelowFold(), [])

  return (
    <div className="spectrum spectrum-home">
      <header className="sp-banner">
        <PillNav variant="spectrum" />
      </header>

      <AutoplayOwner>
      <main id="main" tabIndex={-1}>

        <HomeHero />

        {/* ── Bookmarks ───────────────────────────────────────────────────── */}
        <DeferredSection ready={below} holdId="bookmarks" size="bookmarks" load={bookmarks}><Bookmarks /></DeferredSection>

        {/* ── Try the tools (slot) ────────────────────────────────────────── */}
        <section id="try" aria-labelledby="try-h">
          <DeferredSection ready={below} size="try" load={tools}><Tools /></DeferredSection>
        </section>

        {/* ── Exports: renders its own <section id="exports"> ─────────────── */}
        <DeferredSection ready={below} holdId="exports" size="exports" load={exportsLoad}><Exports /></DeferredSection>

        {/* ── Examples (slot) ─────────────────────────────────────────────── */}
        <section id="examples" aria-labelledby="examples-h" data-slot="examples">
          <DeferredSection ready={below} size="examples" load={examples}><Examples /></DeferredSection>
        </section>

        {/* ── Proof: not drawn on a phone, where its links are the footer's Community row ── */}
        <HomeProof />

        {/* ── Plans (slot) ────────────────────────────────────────────────── */}
        <DeferredSection ready={below} holdId="plans" size="plans" load={plans}><Plans /></DeferredSection>

        {/* ── Final call: last child of main. The light behind it is drawn on
            the footer's box, so this section paints nothing of its own. ───── */}
        <HomeFinalCall toolkitTo="/projects" lead={null} />
      </main>
      </AutoplayOwner>

      <SpectrumFooter toolkitTo="/projects" home fold={phone} />
    </div>
  )
}
