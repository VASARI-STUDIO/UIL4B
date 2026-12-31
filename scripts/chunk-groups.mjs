// WHICH SHARED FILES TRAVEL TOGETHER IN THE BUILD.
//
// Left alone, the bundler gives every distinct set of pages its own file for the
// code they share, so one page asked for 50 to 85 scripts, most under 2 KB. Every
// request counts against the hosting limit and adds a round of headers. The groups
// here are worked out from who imports what, so a new file joins one by itself.
//
// Two shared files merge when the requests that saves are worth more than the code
// it makes a page fetch without needing it (REQUEST and EARLY below). So a page's
// first load stays about the size it was, and a large file few pages use stays alone.
// The files a merge would drag along, because the merged code imports them, count too.
//
// Two files that need each other cannot start in the right order, so a merge that would
// make a loop of files is refused, whatever it saves.
//
// What is never merged that way:
//   · Code only one page uses. It stays in that page's own file.
//   · Shared code that brings a style sheet, so a sheet only ever loads on the pages
//     that import it, in the order it always did. A file used by exactly the places
//     that share a sheet stays with it: a sheet left with no code beside it loads
//     after the page's own instead of before. The windows are the exception: every
//     page loads all of them once it is idle.
//   · Code that brings a library (Firebase, three, a zip writer).

const SRC = /[\\/]src[\\/](.+?)(?:\?.*)?$/
const name = (id) => SRC.exec(id)?.[1].replace(/\\/g, '/').replace(/\.jsx?$/, '')
const isSheet = (id) => /\.css(\?|$)/.test(id)

// Fetched on every page once it is idle.
const WINDOWS = new Set(['components/CommandPalette', 'components/ProUpgradeModal', 'components/LoginPopup', 'components/auth/ProLayerHost'])
// The sign-in page is a frame round the sign-in window's own form, so it travels with it.
const SIGN_IN_PAGE = 'pages/LoginPage'
// The only other places that draw the sign-in and Pro windows' parts.
const WINDOW_PAGES = new Set([SIGN_IN_PAGE, 'components/export/ExportDialog'])
// Smooth scrolling, which every page also fetches once it is idle.
const SCROLLER = /[\\/]node_modules[\\/]lenis[\\/]/
// The search window's own sheet, kept in one file with overlay.css, which it is written to follow.
const SEARCH_SHEET = /[\\/]styles[\\/]deferred[\\/]v3-palette\.css$/
// The homepage's lower sections are fetched together once the page is idle, so they are one file and one sheet.
const LOWER_HOME = new Set(['HomeExports', 'HomeShowcase', 'HomePlans'].map((n) => `components/home/${n}`))

// The homepage is several import()s that all load in one visit; every other one counts as a page of its own.
const visit = (root) => {
  if (root.startsWith('components/home/phone/')) return 'the homepage on a phone'
  return root.startsWith('components/home/') ? 'the homepage' : root
}
// What saving one request is worth, in KB of code sent to a page that does not need it.
const REQUEST = 4
// The windows' code reaches every page anyway, so meeting it sooner costs this share of its size.
const EARLY = 0.5
// About how many pages a visitor can open: the windows' files save a request on each.
const PAGES = 30
// Source characters to KB as sent, near enough to compare one file with another.
const kb = (characters) => characters * 0.24 / 1024

/** The function the build calls with each file and its lookup: a group's name, or null to leave it alone. */
export function chunkGroups() {
  let plan = null
  return (id, ctx) => {
    if (!plan) plan = planGroups(id, (one) => ctx.getModuleInfo(one))
    return plan.get(id) || null
  }
}

/** Every file's group, by id, worked out once from the whole graph `start` belongs to. */
export function planGroups(start, info) {
  const ids = wholeGraph(start, info).sort()
  const rootsOf = new Map()
  const bringsOf = new Map()

  // Every import() target and entry that reaches a file through ordinary imports.
  const roots = (id) => {
    if (rootsOf.has(id)) return rootsOf.get(id)
    const found = new Set()
    for (const at of walk(id, (one) => info(one)?.importers)) {
      const mod = info(at)
      if (mod?.isEntry) found.add('entry')
      else if (mod?.dynamicImporters.length) found.add(name(at) || at)
    }
    rootsOf.set(id, found)
    return found
  }

  // Whether a file brings a style sheet or a library that the entry has not already loaded.
  const brings = (id) => {
    if (!bringsOf.has(id)) {
      const all = walk(id, (one) => (info(one)?.importedIds || []).filter((down) => !roots(down).has('entry')))
      bringsOf.set(id, { style: all.some(isSheet), library: all.some((one) => /node_modules/.test(one) && !isSheet(one)) })
    }
    return bringsOf.get(id)
  }

  const placesOf = (id) => [...roots(id)].sort().join('|')
  // The sets of places that share a sheet, on a page with another sheet to be in order with.
  const sheetPlaces = new Set()
  for (const page of ids) {
    const sheets = (info(page)?.importedIds || []).filter(isSheet)
    if (sheets.length > 1) sheets.forEach((sheet) => sheetPlaces.add(placesOf(sheet)))
  }

  const plan = new Map()
  const loose = new Map()
  // Shared files the bundler groups itself, by the places that use them. Only watched for loops.
  const alone = new Map()
  for (const id of ids) {
    if (SCROLLER.test(id)) { plan.set(id, 'popups'); continue }
    if (!name(id)) continue
    if (name(id) === SIGN_IN_PAGE) { plan.set(id, 'popups'); continue }
    if (SEARCH_SHEET.test(id)) { plan.set(id, 'covers'); continue }
    const all = roots(id)
    if (all.size < 1 || all.has('entry')) continue
    const windows = [...all].filter((r) => WINDOWS.has(r))
    const others = [...all].filter((r) => !WINDOWS.has(r))
    const { style, library } = brings(id)
    if (windows.length) {
      // The search window keeps files of its own: a miss while fetching it ahead is told by their name (searchLoader.js).
      const search = all.has('components/CommandPalette')
      if (search && all.size === 1) continue
      if (!search && others.every((r) => WINDOW_PAGES.has(r))) { plan.set(id, 'popups'); continue }
      if (style) { plan.set(id, 'covers'); continue }
    } else if (others.every((r) => LOWER_HOME.has(r))) { plan.set(id, 'HomeExports'); continue }
    if (all.size < 2 || isSheet(id)) continue
    const group = () => ({ files: [], kb: 0, everywhere: windows.length > 0, pages: new Set(others.map(visit)) })
    const add = (to, file) => { to.files.push(file); to.kb += kb(codeLength(info(file))) }
    // What something loads on demand keeps a file of its own, so nothing else can bring it in early.
    // A file the windows use is on every page already.
    if (!windows.length && info(id).dynamicImporters.length) { alone.set(id, group()); add(alone.get(id), id); continue }
    const key = placesOf(id)
    if (style || library || (!windows.length && sheetPlaces.has(key))) {
      if (!alone.has(key)) alone.set(key, group())
      add(alone.get(key), id)
      continue
    }

    if (!loose.has(key)) loose.set(key, group())
    add(loose.get(key), id)
  }

  const taken = new Set()
  for (const group of mergeWhilePays([...loose.values()], [...alone.values()], (id) => info(id)?.importedIds || [])) {
    const largest = group.files.reduce((a, b) => (codeLength(info(b)) > codeLength(info(a)) ? b : a))
    // Two groups with one name would be one file, so a name already taken gets a number.
    const base = `shared-${name(largest).split('/').pop()}`
    let label = base
    for (let n = 2; taken.has(label); n++) label = `${base}${n}`
    taken.add(label)
    for (const id of group.files) plan.set(id, label)
  }
  return plan
}

/** What merging two groups is worth: requests saved, less code sent where it is not needed. */
export function worth(a, b) {
  const both = [...a.pages].filter((p) => b.pages.has(p)).length
  const onlyA = a.pages.size - both
  const onlyB = b.pages.size - both
  if (a.everywhere && b.everywhere) return PAGES * REQUEST - (onlyA * b.kb + onlyB * a.kb) * EARLY
  if (b.everywhere) return worth(b, a)
  // Merged into a file every page fetches, b goes to every page.
  if (a.everywhere) return both * REQUEST + onlyB * (REQUEST - a.kb * EARLY) - (PAGES - both - onlyB) * b.kb
  return both * REQUEST - onlyA * b.kb - onlyB * a.kb
}

function mergeWhilePays(groups, fixed, importsOf) {
  const homeOf = new Map()
  ;[...groups, ...fixed].forEach((group) => group.files.forEach((id) => homeOf.set(id, group)))
  const needs = (group) => new Set(group.files.flatMap(importsOf).map((id) => homeOf.get(id)).filter((to) => to && to !== group))
  // Whether `from` reaches `to` by way of some other group: merged, the two would need that group and it would need them.
  const roundabout = (from, to) => walk(from, (at) => [...needs(at)].filter((next) => at !== from || next !== to)).includes(to)

  const reach = (group) => walk(group, needs).filter((to) => to !== group)
  // What the pages new to `to` would fetch along with it: every file it needs that they do not have.
  const drags = (from, to, reached) => reached.reduce((sum, far) => {
    if (far === from) return sum
    const extra = [...from.pages].filter((page) => !to.pages.has(page) && !far.pages.has(page)).length
    const others = from.everywhere && !to.everywhere && !far.everywhere ? PAGES - new Set([...from.pages, ...far.pages]).size : 0
    return sum + (far.everywhere ? extra * far.kb * EARLY : (extra + Math.max(0, others)) * (far.kb + REQUEST))
  }, 0)

  for (;;) {
    const reached = new Map(groups.map((group) => [group, reach(group)]))
    const pairs = []
    for (let i = 0; i < groups.length; i++) {
      for (let j = i + 1; j < groups.length; j++) {
        const [a, b] = [groups[i], groups[j]]
        let gain = worth(a, b)
        if (gain > 0) gain -= drags(a, b, reached.get(b)) + drags(b, a, reached.get(a))
        if (gain > 0) pairs.push([gain, a, b])
      }
    }
    const best = pairs.sort((a, b) => b[0] - a[0]).find(([, a, b]) => !roundabout(a, b) && !roundabout(b, a))
    if (!best) return groups
    const [, a, b] = best
    a.files.push(...b.files)
    b.files.forEach((id) => homeOf.set(id, a))
    a.kb += b.kb
    a.everywhere ||= b.everywhere
    b.pages.forEach((page) => a.pages.add(page))
    groups.splice(groups.indexOf(b), 1)
    // Whatever the merged file needs, its pages now fetch too.
    for (const far of reach(a)) {
      a.pages.forEach((page) => far.pages.add(page))
      far.everywhere ||= a.everywhere
    }
  }
}

const codeLength = (mod) => (mod?.code || '').replace(/\/\*[\s\S]*?\*\/|^\s*\/\/.*$/gm, '').length

function walk(start, next) {
  const seen = new Set([start])
  for (const at of seen) for (const one of next(at) || []) seen.add(one)
  return [...seen]
}

const wholeGraph = (start, info) => walk(start, (one) => {
  const mod = info(one)
  return mod ? [...mod.importers, ...mod.dynamicImporters, ...mod.importedIds, ...mod.dynamicallyImportedIds] : []
})
