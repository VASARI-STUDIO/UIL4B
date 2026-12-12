// THE APP'S CSS, all of it.
//
// `src/styles/global.css` stopped being the whole stylesheet on 2026-09-08:
// thirteen single-page selector families were lifted into
// `src/styles/pages/*.css`, each imported by the lazy page module that owns it
// so it ships as that route's chunk stylesheet instead of on every route.
//
// A test that reads global.css alone still COMPILES and still PASSES after a
// lift like that — it just stops looking at the rules it was written about.
// `design-tokens` scans for custom properties that are used but never defined,
// and `alt-text-quality` asserts that `.alt-card-text` carries no `min-height`;
// both would have gone quietly vacuous rather than red, which is the exact
// failure mode this suite keeps paying for. Two of them DID go red, on
// `.adm-tabs` and `.alt-card-text` — that is the only reason the narrowing was
// noticed at all.
//
// So: read `ALL_CSS` for anything about what the app's rules SAY, and
// `GLOBAL_CSS` only when the assertion is genuinely about which FILE a rule
// lives in. Page stylesheets are discovered from the directory rather than
// listed, so the next lift needs no edit here.
import fs from 'node:fs'
import path from 'node:path'

const STYLES = path.join(process.cwd(), 'src', 'styles')
const PAGES = path.join(STYLES, 'pages')
const DEFERRED = path.join(STYLES, 'deferred')

export const GLOBAL_CSS = fs.readFileSync(path.join(STYLES, 'global.css'), 'utf8')

// The V3 shared sheets (app shell, menus, overlays) sit beside global.css and
// load straight after it from src/main.jsx, so they are on every page and win the
// cascade over global.css. They are discovered by their `v3-` prefix so a fourth
// one needs no edit here. A test that reads ALL_CSS without them goes quietly
// vacuous about the header, every menu and every dialog.
export const V3_STYLESHEETS = fs.readdirSync(STYLES).filter((f) => /^(v3-.*|menu-stage)\.css$/.test(f)).sort()

export const PAGE_STYLESHEETS = fs.existsSync(PAGES)
  ? fs.readdirSync(PAGES).filter((f) => f.endsWith('.css')).sort()
  : []

// The same narrowing happened again, larger, on 2026-09-13: the rest of
// global.css was split by tool family into src/styles/deferred/*.css, each
// imported by the lazy chunks that can reach it. Every test that reads ALL_CSS
// has to see those too, or it goes quietly vacuous about two thirds of the
// app's rules, which is the failure this file was written after.
export const DEFERRED_STYLESHEETS = fs.existsSync(DEFERRED)
  ? fs.readdirSync(DEFERRED).filter((f) => f.endsWith('.css')).sort()
  : []

/**
 * Every stylesheet the app ships, in cascade order, each with the path a
 * message can name. Use this instead of ALL_CSS when a failure has to say
 * WHICH file and WHICH line, which a concatenation cannot.
 */
export const ALL_STYLESHEETS = [
  { file: 'src/styles/global.css', css: GLOBAL_CSS },
  ...V3_STYLESHEETS.map((f) => ({ file: `src/styles/${f}`, css: fs.readFileSync(path.join(STYLES, f), 'utf8') })),
  ...DEFERRED_STYLESHEETS.map((f) => ({ file: `src/styles/deferred/${f}`, css: fs.readFileSync(path.join(DEFERRED, f), 'utf8') })),
  ...PAGE_STYLESHEETS.map((f) => ({ file: `src/styles/pages/${f}`, css: fs.readFileSync(path.join(PAGES, f), 'utf8') })),
]

/** global.css, then the V3 shared sheets, the deferred family sheets, then every page stylesheet. */
export const ALL_CSS = [
  GLOBAL_CSS,
  ...V3_STYLESHEETS.map((f) => fs.readFileSync(path.join(STYLES, f), 'utf8')),
  ...DEFERRED_STYLESHEETS.map((f) => fs.readFileSync(path.join(DEFERRED, f), 'utf8')),
  ...PAGE_STYLESHEETS.map((f) => fs.readFileSync(path.join(PAGES, f), 'utf8')),
].join('\n')
