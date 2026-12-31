// WHICH SHARED FILES TRAVEL TOGETHER IN THE BUILD.
//
// Left alone, the bundler gives every distinct set of pages its own file for the
// code they share, so one page asked for 50 to 85 scripts, most under 2 KB. Every
// request counts against the hosting limit and adds a round of headers. The groups
// below are worked out from who imports what, so a new file joins one by itself.
//
// Four rules keep a group from putting something heavy, or a style, on a page
// that never had it:
//   · Code only one page uses stays in that page's own file.
//   · Shared code that brings a style sheet is left to the bundler, so a sheet only
//     ever loads on the pages that import it, in the order it always did. The
//     pop-ups are the exception: every page loads all of them once it is idle.
//     A file used by exactly the places that share a sheet stays with it: a sheet left
//     with no code beside it loads after the page's own instead of before.
//   · Code that brings a library (Firebase, three, a zip writer) is left to the
//     bundler too, and `shared` takes a file only when many pages use it or when
//     it is small, counting everything it imports.
//   · A shared file's own imports are shared at least as widely as it is, so the
//     groups only ever point one way: page, family, tool-kit, shared, common, entry.
//
// `popups` and `common` are what every page fetches anyway: `common` is the plain
// data the pop-ups and the pages both read, `popups` the sign-in and Pro windows.

const SRC = /[\\/]src[\\/](.+?)(?:\?.*)?$/
const name = (id) => SRC.exec(id)?.[1].replace(/\\/g, '/').replace(/\.jsx?$/, '')

// Fetched on every page once it is idle.
const WINDOWS = new Set(['components/CommandPalette', 'components/ProUpgradeModal', 'components/LoginPopup', 'components/auth/ProLayerHost'])
// The only other places that draw the sign-in and Pro windows' parts.
const WINDOW_PAGES = new Set(['pages/LoginPage', 'components/export/ExportDialog'])

const pages = (...list) => list.map((p) => `pages/${p}`)
const SITE_PAGES = new Set(pages('Pricing', 'SpectrumTools', 'SiteMap', 'HelpCentre', 'SurfaceIndex', 'Roadmap', 'InfoCentre', 'DesignPrinciples', 'LearnArticle', 'Community', 'CommunityPiece', 'CommunityProfile'))
const TOOL_PAGES = new Set(pages('PaletteBuilder', 'ColorStudio', 'TintTool', 'GradientGenerator', 'ContrastChecker', 'FontGallery', 'FontMatcher',
  'TypeScale', 'IconEmojiLibrary', 'IconLibrary', 'EmojiLibrary', 'IconGroups', 'IconStyleSpecimen', 'FileConverter', 'ModelConverter', 'RatioCalculator',
  'AltTextGenerator', 'BrandStarter', 'SeoInspector', 'GradientGallery', 'PaletteGallery', 'ButtonLibrary', 'PromptLibrary'))

// Pages a visitor moves between in one job: their shared helpers are one file.
const home = (r) => r.startsWith('components/home/')
const phone = (r) => r.startsWith('components/home/phone/')
// Narrowest first: a file takes the first family that holds every page using it.
const FAMILIES = {
  'home-kit': (r) => home(r) && !phone(r),
  'home-phone-kit': phone,
  'home-both-kit': home,
  'colour-kit': new Set(pages('PaletteBuilder', 'ColorStudio', 'TintTool', 'GradientGenerator', 'ContrastChecker')),
  'type-kit': new Set(pages('FontGallery', 'FontMatcher', 'TypeScale')),
  'icon-kit': new Set(pages('IconLibrary', 'IconGroups', 'IconStyleSpecimen')),
  'gallery-kit': new Set(pages('GradientGallery', 'PaletteGallery', 'ButtonLibrary', 'PromptLibrary')),
  'community-kit': new Set(pages('Community', 'CommunityPiece', 'CommunityProfile')),
  'site-kit': (r) => home(r) || SITE_PAGES.has(r),
}
// The homepage's lower sections are fetched together once the page is idle, so they are one file and one sheet.
const LOWER_HOME = new Set(['HomeExports', 'HomeShowcase', 'HomePlans'].map((n) => `components/home/${n}`))
// Sign-in's own set-up file and its settings travel with the library they start.
const SIGN_IN = /^utils\/(firebase|authDomain)$/
// `shared` is for code this many pages use, or that weighs under this many characters with its imports.
const MANY_PAGES = 8
const SMALL = 3000
const BORROWED = 15000
const isTool = (r) => TOOL_PAGES.has(r) || /^components\/(tool-previews|palette|font-gallery|library|export|converter)\//.test(r)
const inFamily = (test, root) => (typeof test === 'function' ? test(root) : test.has(root))

/** The function the build calls with each file and its lookup: a group's name, or null to leave it alone. */
export function chunkGroups() {
  const rootsOf = new Map()
  const loads = new Map()
  const sheets = new Map()

  // Every import() target and entry that reaches a file through ordinary imports.
  const roots = (id, info) => {
    if (rootsOf.has(id)) return rootsOf.get(id)
    const found = new Set()
    const seen = new Set([id])
    const queue = [id]
    while (queue.length) {
      const at = queue.pop()
      const mod = info(at)
      if (!mod) continue
      if (mod.isEntry || mod.dynamicImporters.length) found.add(mod.isEntry ? 'entry' : name(at) || at)
      for (const up of mod.importers) if (!seen.has(up)) { seen.add(up); queue.push(up) }
    }
    rootsOf.set(id, found)
    return found
  }

  // What a file brings with it beyond the entry: a style sheet, a library, and how much code.
  const load = (id, info) => {
    if (loads.has(id)) return loads.get(id)
    const found = { style: false, library: false, size: 0 }
    const seen = new Set([id])
    const queue = [id]
    while (queue.length) {
      const at = queue.pop()
      const mod = info(at)
      if (/\.css(\?|$)/.test(at)) { found.style = true; continue }
      if (/node_modules/.test(at)) found.library = true
      found.size += (mod?.code || '').replace(/\/\*[\s\S]*?\*\/|^\s*\/\/.*$/gm, '').length
      for (const down of mod?.importedIds || []) {
        if (!seen.has(down) && !roots(down, info).has('entry')) { seen.add(down); queue.push(down) }
      }
    }
    loads.set(id, found)
    return found
  }

  // The style sheets a page's own file imports, each with the places that use it.
  const sheetsOf = (page, info) => {
    if (!sheets.has(page)) sheets.set(page, (info(page)?.importedIds || []).filter((one) => /\.css(\?|$)/.test(one)).map((one) => roots(one, info)))
    return sheets.get(page)
  }
  // Whether a sheet is shared by exactly the places that share this file.
  const hasSheet = (id, all, info) => {
    const up = [...(info(id)?.importers || [])]
    return up.some((page) => sheetsOf(page, info).some((used) => used.size === all.size && [...used].every((r) => all.has(r))))
  }

  return (id, ctx) => {
    if (!name(id) || SIGN_IN.test(name(id))) return null
    const info = (one) => ctx.getModuleInfo(one)
    const all = roots(id, info)
    if (all.has('entry')) return null
    const windows = [...all].filter((r) => WINDOWS.has(r))
    const others = [...all].filter((r) => !WINDOWS.has(r))
    const { style, library, size } = load(id, info)
    if (windows.length) {
      const own = others.every((r) => WINDOW_PAGES.has(r))
      // The search window keeps files of its own: a miss while fetching it ahead is told by their name (searchLoader.js).
      if (own && all.size === 1 && all.has('components/CommandPalette')) return null
      if (own && !all.has('components/CommandPalette')) return 'popups'
      return style ? 'covers' : 'common'
    }
    if ([...all].every((r) => LOWER_HOME.has(r))) return 'HomeExports'
    if (all.size < 2 || style || library || hasSheet(id, all, info)) return null
    for (const [group, test] of Object.entries(FAMILIES)) if (others.every((r) => inFamily(test, r))) return group
    // The homepage's working tools borrow these from the tools themselves.
    if (all.size < MANY_PAGES * 2 && size > SMALL && others.some(home) && size < BORROWED) return 'home-tools'
    if (all.size < MANY_PAGES && size > SMALL) return null
    return others.every(isTool) ? 'tool-kit' : 'shared'
  }
}
