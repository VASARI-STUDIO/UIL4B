// Loaded through Vite's SSR loader by scripts/guide-html.mjs, never shipped.
//
// Renders the public pages that are mostly words (plans, legal, help, the
// libraries, community) as a signed-out visitor sees them, so their shells can
// carry the page's own text. Nothing is retyped: each is the component App.jsx
// mounts for that route.
import { renderToStaticMarkup } from 'react-dom/server'
import { Route, Routes, StaticRouter } from 'react-router-dom'
import { I18nProvider } from '../src/contexts/I18nContext.jsx'
import ButtonLibrary from '../src/pages/ButtonLibrary.jsx'
import Community from '../src/pages/Community.jsx'
import CommunityPiece from '../src/pages/CommunityPiece.jsx'
import CommunityProfile from '../src/pages/CommunityProfile.jsx'
import Credits from '../src/pages/Credits.jsx'
import DesignPrinciples from '../src/pages/DesignPrinciples.jsx'
import Feedback from '../src/pages/Feedback.jsx'
import GradientGallery from '../src/pages/GradientGallery.jsx'
import HelpCentre from '../src/pages/HelpCentre.jsx'
import InfoCentre from '../src/pages/InfoCentre.jsx'
import PaletteGallery from '../src/pages/PaletteGallery.jsx'
import Pricing from '../src/pages/Pricing.jsx'
import Privacy from '../src/pages/Privacy.jsx'
import SpectrumMobile from '../src/pages/SpectrumMobile.jsx'
import SurfaceIndex from '../src/pages/SurfaceIndex.jsx'
import Terms from '../src/pages/Terms.jsx'

const noop = () => {}
const PAGES = {
  '/community': <Community toast={noop} />,
  '/community/:id': <CommunityPiece toast={noop} />,
  '/u/:handle': <CommunityProfile toast={noop} />,
  '/credits': <Credits />,
  '/discover': <SurfaceIndex surface="discover" />,
  '/discover/buttons': <ButtonLibrary onCopy={noop} />,
  '/discover/gradients': <GradientGallery toast={noop} />,
  '/discover/palettes': <PaletteGallery toast={noop} />,
  '/feedback': <Feedback toast={noop} />,
  '/info': <InfoCentre />,
  '/learn/help': <HelpCentre />,
  '/learn/principles': <DesignPrinciples />,
  '/mobile': <SpectrumMobile />,
  '/plans': <Pricing />,
  '/privacy': <Privacy />,
  '/terms': <Terms />,
}

/** The pattern in PAGES that serves `route`, or undefined. */
export const pagePatternFor = (route) => (PAGES[route]
  ? route
  : ['/community/:id', '/u/:handle'].find((p) => route.startsWith(p.slice(0, p.indexOf(':')))))

/** The static HTML of the page at `route`, one of the routes pagePatternFor knows. */
export function renderPage(route) {
  const pattern = pagePatternFor(route)
  return renderToStaticMarkup(
    <StaticRouter location={route}>
      <I18nProvider>
        <Routes><Route path={pattern} element={PAGES[pattern]} /></Routes>
      </I18nProvider>
    </StaticRouter>,
  )
}
