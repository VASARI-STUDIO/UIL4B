// Which lazy page file each URL needs, in one place.
//
// TWO READERS, ONE TABLE.
//   · src/main.jsx awaits `routeLoaders(pathname)` before React first renders,
//     so the prerendered shell stays on screen until the page can paint. Before
//     this, React replaced the shell with a spinner at ~3.5 s and the page chunk
//     only started downloading then.
//   · scripts/prerender.mjs reads `routePageFiles(route)` and writes a
//     <link rel="modulepreload"> for each page's chunk (and its CSS) into that
//     route's shell, so the chunk downloads beside the entry, not after it.
//
// The loaders are the SAME `import()` specifiers App.jsx and CreateTool.jsx use,
// so Vite resolves them to the same chunks: nothing is bundled twice, and the
// promise main.jsx awaits is the one React's lazy() reads straight afterwards.
// A route missing from here is not broken: it renders at once, as it did.
//
// The page source file is read back out of each loader's own text (see
// `pageFileOf`), so there is no second spelling of any path to keep in step.

const page = {
  Checkout: () => import('../pages/Checkout'),
  Community: () => import('../pages/Community'),
  CommunityPiece: () => import('../pages/CommunityPiece'),
  Compare: () => import('../pages/Compare'),
  Credits: () => import('../pages/Credits'),
  DesignPrinciples: () => import('../pages/DesignPrinciples'),
  Feedback: () => import('../pages/Feedback'),
  GradientGallery: () => import('../pages/GradientGallery'),
  HelpCentre: () => import('../pages/HelpCentre'),
  InfoCentre: () => import('../pages/InfoCentre'),
  LearnArticle: () => import('../pages/LearnArticle'),
  PaletteGallery: () => import('../pages/PaletteGallery'),
  Pricing: () => import('../pages/Pricing'),
  Privacy: () => import('../pages/Privacy'),
  Projects: () => import('../pages/Projects'),
  SeoInspector: () => import('../pages/SeoInspector'),
  Settings: () => import('../pages/Settings'),
  SpectrumMobile: () => import('../pages/SpectrumMobile'),
  SpectrumTools: () => import('../pages/SpectrumTools'),
  SurfaceIndex: () => import('../pages/SurfaceIndex'),
  Terms: () => import('../pages/Terms'),
  ButtonLibrary: () => import('../pages/ButtonLibrary'),
  // The Create tools. CreateTool itself is in the entry; these are the lazy
  // component each /create/... route mounts (LIVE_TOOLS in pages/CreateTool.jsx).
  PaletteBuilder: () => import('../pages/PaletteBuilder'),
  ColorStudio: () => import('../pages/ColorStudio'),
  GradientGenerator: () => import('../pages/GradientGenerator'),
  TintTool: () => import('../pages/TintTool'),
  ContrastChecker: () => import('../pages/ContrastChecker'),
  IconEmojiLibrary: () => import('../pages/IconEmojiLibrary'),
  FileConverter: () => import('../pages/FileConverter'),
  RatioCalculator: () => import('../pages/RatioCalculator'),
  ModelConverter: () => import('../pages/ModelConverter'),
  FontGallery: () => import('../pages/FontGallery'),
  FontMatcher: () => import('../pages/FontMatcher'),
  TypeScale: () => import('../pages/TypeScale'),
  AltTextGenerator: () => import('../pages/AltTextGenerator'),
  BrandStarter: () => import('../pages/BrandStarter'),
}

const EXACT = {
  '/checkout': page.Checkout,
  '/community': page.Community,
  '/credits': page.Credits,
  '/discover': page.SurfaceIndex,
  '/discover/buttons': page.ButtonLibrary,
  '/discover/gradients': page.GradientGallery,
  '/discover/palettes': page.PaletteGallery,
  '/feedback': page.Feedback,
  '/info': page.InfoCentre,
  '/learn': page.SurfaceIndex,
  '/learn/help': page.HelpCentre,
  '/learn/principles': page.DesignPrinciples,
  '/mobile': page.SpectrumMobile,
  '/plans': page.Pricing,
  '/privacy': page.Privacy,
  '/projects': page.Projects,
  '/seo': page.SeoInspector,
  '/settings': page.Settings,
  '/terms': page.Terms,
  '/tools': page.SpectrumTools,
  '/create/palette': page.PaletteBuilder,
  '/create/semantic-color': page.ColorStudio,
  '/create/gradient': page.GradientGenerator,
  '/create/tint': page.TintTool,
  '/create/contrast': page.ContrastChecker,
  '/create/icons': page.IconEmojiLibrary,
  '/create/icons/groups': page.IconEmojiLibrary,
  '/create/emoji': page.IconEmojiLibrary,
  '/create/file-converter': page.FileConverter,
  '/create/aspect-ratio': page.RatioCalculator,
  '/create/3d-converter': page.ModelConverter,
  '/create/font-gallery': page.FontGallery,
  '/create/font-pair': page.FontMatcher,
  '/create/type-scale': page.TypeScale,
  '/create/alt-text': page.AltTextGenerator,
  '/create/auto-builder': page.BrandStarter,
}

const norm = (p) => {
  const s = String(p || '/').split('?')[0].split('#')[0].toLowerCase()
  return s.length > 1 ? s.replace(/\/+$/, '') : s
}

/** The loader for a path, or undefined for a route that is not listed. */
function loaderFor(pathname) {
  const p = norm(pathname)
  if (EXACT[p]) return EXACT[p]
  // /learn/<guide>: every other single-segment Learn path is LearnArticle.
  if (/^\/learn\/[^/]+$/.test(p)) return page.LearnArticle
  if (/^\/compare\/[^/]+$/.test(p)) return page.Compare
  if (/^\/community\/[^/]+$/.test(p)) return page.CommunityPiece
  return undefined
}

/** `import()` thunks for the lazy page a path needs. Empty for an unlisted path. */
export function routeLoaders(pathname) {
  const load = loaderFor(pathname)
  return load ? [load] : []
}

/** The page's source file under src/pages (e.g. `src/pages/Privacy.jsx`), for the
 *  prerender step to look up in the Vite manifest. Read from the loader's text. */
export function routePageFiles(pathname) {
  return routeLoaders(pathname).map((load) => {
    const m = /import\(\s*['"]\.\.\/pages\/([A-Za-z0-9_]+)['"]\s*\)/.exec(String(load))
    if (!m) throw new Error(`routeChunks: cannot read the page file out of ${String(load)}`)
    return `src/pages/${m[1]}.jsx`
  })
}

/**
 * Wait for a route's page chunk, but never longer than `timeoutMs`, and never
 * fail: a chunk that will not download is the page's own error path (lazyRoute),
 * not a reason to keep the shell up forever.
 */
export function awaitRouteChunks(pathname, timeoutMs = 2000) {
  const loads = routeLoaders(pathname)
  if (!loads.length) return Promise.resolve()
  const done = Promise.all(loads.map((load) => load().catch(() => {})))
  const timeout = new Promise((resolve) => setTimeout(resolve, timeoutMs))
  return Promise.race([done, timeout])
}
