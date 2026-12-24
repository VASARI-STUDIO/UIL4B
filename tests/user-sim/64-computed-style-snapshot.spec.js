// A COMPUTED-STYLE SNAPSHOT over a fixed set of elements, at 390 and 1440.
//
// ─────────────────────────────────────────────────────────────────────────────
// WHY IT EXISTS
// ─────────────────────────────────────────────────────────────────────────────
// Two stylesheet changes landed together: exact-duplicate rule blocks merged out
// of `src/styles/global.css`, and thirteen per-page selector families lifted out
// of it into page stylesheets that load with their own lazy route chunk. Both
// claim the same thing — THAT NOTHING PAINTED CHANGED — and neither claim is
// checkable by reading CSS. A merged duplicate is only safe if the survivor
// still wins the cascade; a lifted family is only safe if its stylesheet still
// arrives, on that route, before the page is looked at.
//
// The suites this repo already has cover geometry (23-responsive-mid-band,
// 55-header-sweep, 58-target-size-24) and contrast (50-palette-preview-ink,
// 43-state-token-contrast, the audits). None of them would notice a border
// radius, a font weight, a grid template or a shadow moving. This one would.
//
// ─────────────────────────────────────────────────────────────────────────────
// WHAT IT COMPARES, AND WHAT IT DELIBERATELY DOES NOT
// ─────────────────────────────────────────────────────────────────────────────
// 33 computed properties on the first PAINTED element for each of the 40 most
// common class names on each route — 2,000 elements over 25 routes at two
// widths, about 65,000 values. The class list is not computed at run time: it is
// frozen into the baseline file, so the set of elements under test is fixed and
// a route that stops rendering an element FAILS on the missing key rather than
// quietly measuring fewer things.
//
// Two exclusions, both measured rather than assumed:
//
//   · Properties the element sets INLINE. The palette surfaces paint a fresh
//     random palette on every load, so `.plb-col`'s background is a different
//     colour each time and is not the stylesheet's doing.
//   · Colour properties on any element under an inline CUSTOM PROPERTY. A
//     swatch carries `--col` inline and the stylesheet reads it, so `el.style`
//     does not name `background-color` but the value still changes per load.
//
// Without those two, two runs of an UNCHANGED build differed on 8 values out of
// 66,000. With them, two runs differ on 0 of 65,373. That zero is what makes a
// single differing value here worth reading as a regression.
//
// Geometry (`width`, `height`) is out on purpose: it moves with font loading,
// and it is already covered by the sweeps named above.
//
//   · Values the ENGINE resolved rather than an author wrote. `margin-left`,
//     `margin-right` and `grid-template-columns` keep their structure and lose
//     their pixels — see the block above `normalise()` for the measured reason
//     and for what that does and does not still catch. This is the same
//     exclusion `width`/`height` already had; it simply had not been followed
//     as far as it goes.
//
// THE THIRD EXCLUSION WAS FOUND BY RUNNING THIS ON A SECOND MACHINE, WHICH IS
// THE ONLY WAY IT COULD HAVE BEEN. The baseline is generated on the machine
// that checks it, so anything platform-dependent is frozen INTO the fixture and
// agrees with itself forever. The first CI run moved fifteen values on fourteen
// routes; all fifteen were scrollbar width, text measurement or a live-fetched
// font face, and none was a stylesheet. If this file is ever regenerated on a
// new platform, expect the same class of noise and read it before believing it.
//
// ─────────────────────────────────────────────────────────────────────────────
// MUTATION EVIDENCE
// ─────────────────────────────────────────────────────────────────────────────
// A green no-op control was taken first: 26 passed on an untouched build, and
// two independent runs of that build agreed on all 65,373 values.
//
// Then the thing it guards was broken. `--radius-s` was nudged 10px → 11px and
// the spec went red on 12 of the 25 routes; restored byte-exact, green again.
//
// THE FIRST ATTEMPT AT THAT MUTATION WAS A NO-OP, AND IT IS THE REASON THIS
// SPEC IS WORTH ITS RUNTIME. `--radius-s` was nudged in the `:root` block at
// the top of global.css, the build was green, and every route still passed —
// not because the spec is blind but because `[data-rounding="default"]`
// redefines the whole radius scale further down the file at a higher
// specificity, and the app sets that attribute on the root element. The
// `:root` value is dead. Reading the stylesheet says the token changed;
// only a browser says the page did not. That is the entire case for asserting
// on computed values rather than on file contents.
//
// The lift was verified the same way, and both halves of it:
//   · `import '../styles/pages/tint.css'` deleted from TintTool.jsx —
//     /create/tint alone fails, on 63 values at 390. So the page stylesheet is
//     load-bearing and this spec sees it go missing. That is the FOUC risk the
//     backlog item was filed on, made into an assertion.
//   · `.lart{font-size:17px}` → `18px` INSIDE the lifted learn-article.css —
//     /learn/brand-colour alone fails, on 17 values at 1440. So a rule that
//     moved out of global.css still reaches the page it was moved for.
// Both restored byte-exact; 26 passed again after each.
//
// ─────────────────────────────────────────────────────────────────────────────
// REGENERATING
// ─────────────────────────────────────────────────────────────────────────────
//   UPDATE_STYLE_BASELINE=1 npx playwright test 64-computed-style-snapshot --workers=1
// `--workers=1` is not optional: the routes are one test each, so on several
// workers each process would hold a fifth of the routes and write a fixture
// missing the rest. The afterAll below refuses to write a partial file rather
// than shrinking the fixture silently — which is the same failure this spec's
// own positive control exists to catch.
// Only ever after a change that is MEANT to repaint, and read the diff before
// committing it. The generator is this file, so the baseline can never drift
// from the code that checks it.
import fs from 'node:fs'
import path from 'node:path'
import { test, expect } from './base.js'
import { go, openComparison } from './helpers.js'
import { withAvailability } from './price-payload.js'

const BASELINE_FILE = path.join(process.cwd(), 'tests', 'user-sim', 'fixtures', 'computed-style-baseline.json')
const UPDATING = process.env.UPDATE_STYLE_BASELINE === '1'
// UPDATE_STYLE_ROUTES=/create/font-gallery re-measures only the named routes and
// leaves every other route in the fixture byte for byte as it was. It exists for
// a slice that repaints one page on purpose: regenerating all 24 on one machine
// would also rewrite the other 23 with that machine's platform values.
const ONLY_ROUTES = (process.env.UPDATE_STYLE_ROUTES || '').split(',').map((r) => r.trim()).filter(Boolean)
// Elements a redesigned route gained. They join the measure only while
// regenerating; once they are in the fixture they are compared like any other.
const ADDED_SELECTORS = {
  // The front door's classes, re-derived from the rendered page after the redesign: the nav bar,
  // the hero with its command bar and search, and the footer. Only what is mounted on arrival;
  // the sections below load as the visitor nears them, so they are not frozen here.
  '/': ['.sr-only', '.sp-footer-col', '.sp-footer-col-h', '.brand-logo', '.brand-logo--lockup', '.pnav', '.pnav-inner',
    '.pnav-logo', '.pnav-word', '.brand-logo-wide', '.pnav-actions', '.hh-hero', '.hh-glow', '.hh-copy', '.hh-h1', '.hh-h1-mark',
    '.hh-sub', '.hh-cta', '.hh-go', '.hh-go-disc', '.hh-ghost', '.ui-pill-out', '.hh-search', '.sp-search', '.hcmd', '.hcmd-bar',
    '.hcmd-prompt', '.hcmd-input', '.hcmd-kbd', '.sp-search-ghost', '.sp-search-rot', '.hh-fig', '.hh-slot', '.hh-loop',
    '.lp-root', '.sp-footer', '.sp-footer--home', '.sp-footer-sky', '.sp-footer-horizon', '.sp-footer-core'],
  // The guide shell's contents (rail from 1080, disclosure below), the content
  // column and the end-of-guide rows. Each is painted at only one of the two
  // widths, so the other width simply carries fewer rows.
  '/learn/brand-colour': ['.lart-main', '.lart-toc-h', '.lart-toc-nav', '.lart-toc-m', '.lart-toc-m-name', '.lart-toc-m-count',
    '.lart-chev', '.lart-prose', '.lart-onward-row', '.lart-onward-text', '.lart-onward-kicker', '.lart-onward-title',
    '.lart-onward-go', '.lart-sources'],
  // Below 768px a Create tool's primary is in the dock fixed to the foot of the screen, not
  // the toolbar (`.tl-primary` is not rendered at 390 any more). The dock takes its place
  // in the measure at 390; it is not mounted at 1440.
  // The dashboard's own classes replace the old page's `.uh-*` hooks. Those the signed-out example
  // kit does not mount are skipped by the measure.
  '/projects': ['.db', '.db-wrap', '.db-main', '.db-head', '.db-title', '.db-today', '.db-greetw', '.db-col', '.db-sheet',
    '.db-kit', '.db-plate', '.db-part', '.db-lbl', '.db-meta', '.db-stop', '.db-dstops', '.db-hexes', '.db-hex',
    '.db-ts', '.db-ratio', '.db-files', '.db-code', '.db-fm', '.db-fname', '.db-fsample', '.db-icons', '.db-go', '.db-ghost',
    '.db-link', '.db-open', '.db-opent', '.db-textbtn', '.db-tl', '.db-ring', '.db-bt', '.db-shelf', '.db-plan', '.db-perks',
    '.db-bar', '.db-end', '.db-status', '.db-sr', '.db-sch', '.db-circle', '.db-img', '.db-mono', '.db-group', '.db-minis',
    '.db-mini', '.db-gt', '.db-more', '.db-find', '.db-input', '.db-tick', '.db-also', '.db-anchor'],
  // The V3 community page replaced the old `.cmh-*` hub: head, toolbar, filters and the grid of
  // tiles. Classes for dialogs and empty states are not mounted on arrival and are skipped.
  '/community': ['.cm-page', '.cm-head', '.cm-head-copy', '.cm-h1', '.cm-lead', '.cm-head-actions', '.cm-btn',
    '.cm-btn-ink', '.cm-btn-line', '.cm-btn-tonal', '.cm-toolbar', '.cm-search', '.cm-search-ic', '.cm-input', '.cm-count',
    '.cm-selects', '.cm-select', '.cm-seg', '.cm-grid', '.cm-tile', '.cm-frame', '.cm-frame-link', '.cm-tile-meta',
    '.cm-tile-title', '.cm-discs', '.cm-disc', '.cm-heart', '.cm-more', '.cm-maker-link', '.cm-sample'],
  '/create/palette': ['.tl-dock'],
  // The rebuilt page (PR 1193): lead, Start from and Base step, the stage with its bar and frame, the role
  // rail's blocks and measured chips, and the contrast table. The old ramp, cell and bundle classes are gone.
  '/create/semantic-color': ['.tl-dock', '.stc-page', '.stc-lead', '.stc-controls', '.stc-pill', '.stc-start', '.stc-base', '.stc-label',
    '.stc-main', '.stc-stage', '.stc-stagewrap', '.stc-bar', '.stc-seg', '.stc-seg-btn', '.stc-frames', '.stc-frame', '.stc-fig',
    '.stc-rail', '.stc-rail-top', '.stc-h2', '.stc-linkbtn', '.stc-rb', '.stc-rb-head', '.stc-rb-id', '.stc-rb-name', '.stc-rb-hex',
    '.stc-rb-row', '.stc-rb-toggle', '.stc-status', '.stc-well', '.stc-hex', '.stc-icon-btn', '.stc-hues', '.stc-hue', '.stc-chips-list',
    '.stc-chip', '.stc-chip-name', '.stc-chip-ratio', '.stc-pairs', '.stc-dock',
    // Re-derived from the rendered page after the preview rebuild: the preview frame (`.ps-*`, `.tp-*`),
    // the scene (`.ss-*`), the toolbar (`.tl-*`) and the page nav. State classes (`.is-*`, `.r-*`), the
    // toast and the in-scene toast are left out.
    '.stc', '.stc-menu', '.stc-pill-k', '.stc-pill-v', '.stc-pill-caret', '.stc-base-btn', '.stc-frame-box', '.stc-rolesbtn',
    '.stc-hint', '.stc-well--pick', '.stc-bar-pro',
    '.ps', '.ps--phone', '.ps--tabs', '.ps--inline', '.ps-head', '.ps-sp', '.ps-seg', '.ps-panes', '.ps-pane', '.ps-pane-stage',
    '.ps-canvas', '.ps-bar', '.ps-tabs', '.ps-tab', '.ps-stagewrap', '.ps-tog', '.ps-pick', '.ps-quiet', '.ps-info', '.ps-dock',
    '.ps-dock-act', '.ps-foot', '.ps-legend', '.ps-lg', '.ps-flag', '.ps-label',
    '.tp-frame', '.tp-frame--bare', '.tp-stage', '.tp-fitted', '.tp-viewport',
    '.ss', '.ss--app', '.ss--phone', '.ss-fig', '.ss-fig-in', '.ss-top', '.ss-wm', '.ss-top-l', '.ss-menu', '.ss-body', '.ss-side',
    '.ss-main', '.ss-head', '.ss-h2', '.ss-h', '.ss-h3', '.ss-btn', '.ss-btn--out', '.ss-banner', '.ss-gl', '.ss-link', '.ss-tbl',
    '.ss-tr', '.ss-kit', '.ss-parts', '.ss-st', '.ss-bdg', '.ss-act', '.ss-open', '.ss-infoline', '.ss-exp', '.ss-exp-h', '.ss-exp-row',
    '.tl--docked', '.tl-item', '.tl-item--end', '.tl-btn--square', '.tl-btn--quiet', '.tl-btn--back', '.tl-btn--accent', '.tl-back-sq',
    '.tl-back-pill', '.tl-ico', '.tl-btn-ico', '.tl-more', '.tl-more-btn', '.tl-btn-label--collapse', '.tl-pills', '.tl-pill',
    '.rail-content--live', '.brand-logo', '.brand-logo--lockup', '.brand-logo-wide', '.pnav-find', '.pnav-act', '.pnav-export',
    '.pnav-dests', '.pnav-dest'],
  '/create/gradient': ['.tl-dock'],
  // Tint: the preview on the frame (`.ps-*`, `.tp-*`, the `.tt-pv-*` scene), the stage, the dock pill, then the
  // notes, sources and chart (in the Controls sheet on a phone, so they count at 1440 only). State classes
  // (`--bad`, `--pinned`, the tooltip) follow what is entered and are left out.
  '/create/tint': ['.tl-dock', '.tt-stage', '.tt-phone-frame', '.tt-sheet-pill', '.tt-title', '.tt-where', '.tt-view',
    '.tt-pv-page', '.tt-pv-intro', '.tt-pv-h', '.tt-pv-p', '.tt-pv-actions', '.tt-pv-btn', '.tt-pv-rows', '.tt-pv-row', '.tt-pv-card',
    '.tt-pv-card-h', '.tt-pv-card-m', '.tt-pv-foot', '.tt-pv-foot-h', '.tt-pv-foot-m', '.tt-pv-body', '.tt-pv-more', '.tt-pv-link',
    '.tt-pv-meta', '.tt-pv-dot', '.tt-pv-tag--page', '.tt-pv-tag--corner', '.tt-pv-tag--trail',
    '.ps', '.ps--phone', '.ps--inline', '.ps-head', '.ps-sp', '.ps-seg', '.ps-panes', '.ps-pane', '.ps-pane-stage', '.ps-canvas',
    '.ps-stagewrap', '.ps-pick', '.ps-info', '.ps-dock', '.ps-foot', '.ps-flag', '.ps-label', '.tp-frame', '.tp-frame--bare',
    '.tp-stage', '.tp-fitted', '.tp-viewport',
    '.tt-panel', '.tt-srcs', '.tt-src', '.tt-src-pick', '.tt-hex-input', '.tt-iconbtn', '.tt-picker', '.tt-add', '.tt-import',
    '.tt-notes', '.tt-notes-head', '.tt-notes-label', '.tt-notes-hint', '.tt-notes-list', '.tt-note', '.tt-note-sw', '.tt-note-hex',
    '.tt-note-step', '.tt-chart', '.tt-chart-head', '.tt-chart-label', '.tt-chart-desc', '.tt-cols', '.tt-cell', '.tt-cell-l',
    '.tt-cell-step', '.tt-curve', '.tt-curve-label', '.tt-spacing-label', '.tt-spacing-desc',
    '.tl', '.tl--docked', '.tl-item', '.tl-item--end', '.tl-btn--square', '.tl-btn--quiet', '.tl-btn--back', '.tl-btn--accent',
    '.tl-back-sq', '.tl-back-pill', '.tl-ico', '.tl-btn-ico', '.tl-btn-label', '.tl-more', '.tl-more-btn', '.tl-btn-label--collapse',
    '.tl-export', '.tl-export-btn', '.tl-export-caret', '.tl-body', '.tl-grid', '.tl-main', '.tl-panel', '.tl-sec', '.tl-sec-head',
    '.tl-sec-label', '.rail-content--live', '.brand-logo', '.brand-logo--lockup', '.brand-logo-wide', '.pnav-find', '.pnav-act',
    '.pnav-export', '.pnav-dests', '.pnav-dest'],
  // Contrast: the field row and hint, the preview frame (`.ps-*`, `.tp-*`), the scene (`.cs-*`), the
  // toolbar (`.tl-*`), the tests and fixes panels (`.cc-*`) and the page nav. State classes (`.is-*`),
  // pass/fail tones and the toast are left out because they follow the colours entered.
  '/create/contrast': ['.tl-dock', '.cc', '.cc-field-short', '.cc-field-full', '.cc-field-row', '.cc-hint', '.cc-ratio--strip',
    '.cc-ratio-unit', '.cc-ratio-note', '.cc-frame', '.cc-stage', '.cc-details',
    '.cc-tests-sec', '.cc-tests', '.cc-explain', '.cc-note-link', '.cc-fixes-sec', '.cc-fixes-body', '.cc-lede', '.cc-fixes',
    '.cc-fix-desc', '.cc-fix-line', '.cc-fix-ratio', '.cc-fix-use', '.cc-fix-copy', '.cc-fix-apply',
    '.ps', '.ps--phone', '.ps--tabs', '.ps--inline', '.ps-head', '.ps-sp', '.ps-seg', '.ps-panes', '.ps-pane', '.ps-pane-stage',
    '.ps-canvas', '.ps-bar', '.ps-tabs', '.ps-tab', '.ps-stagewrap', '.ps-tog', '.ps-pick', '.ps-dock', '.ps-foot', '.ps-legend',
    '.ps-lg', '.ps-flag', '.ps-label',
    '.tp-frame', '.tp-frame--bare', '.tp-stage', '.tp-fitted', '.tp-viewport',
    '.cs', '.cs-text', '.cs--phone', '.cs-top', '.cs-wm', '.cs-top-l', '.cs-menu', '.cs-body', '.cs-side', '.cs-col', '.cs-row',
    '.cs-tag', '.cs-cell', '.cs-t', '.cs-t--large', '.cs-t--body', '.cs-t--bold', '.cs-fill', '.cs-gutter', '.cs-note', '.cs-n',
    '.cs-res',
    '.tl', '.tl--docked', '.tl-item', '.tl-item--end', '.tl-btn--square', '.tl-btn--quiet', '.tl-btn--back', '.tl-btn--accent',
    '.tl-back-sq', '.tl-back-pill', '.tl-ico', '.tl-btn-ico', '.tl-btn-label', '.tl-more', '.tl-more-btn', '.tl-btn-label--collapse',
    '.tl-export', '.tl-export-btn', '.tl-export-caret', '.tl-body', '.tl-grid', '.tl-main', '.tl-panel', '.tl-sec', '.tl-sec-head',
    '.tl-sec-label', '.rail-content--live', '.brand-logo', '.brand-logo--lockup', '.brand-logo-wide', '.pnav-find', '.pnav-act',
    '.pnav-export', '.pnav-dests', '.pnav-dest'],
  '/create/alt-text': ['.tl-dock', '.alt-dropzone', '.ai-image-consent', '.alt-brief', '.alt-guide'],
  // Font Gallery: the phone's single filter bar (`.fg-bar2`) and the desktop's second row of
  // category pills, preview field and selects (`.fg-row2`), plus the grid and the title.
  // `.fg-pair-link` is painted from the desktop width only.
  '/create/font-gallery': ['.fg-card-meta',
    '.fg-card-skeleton', '.fg-results', '.fg-count', '.fg-bar2', '.fg-search', '.fg-pair-link',
    '.fg-row2', '.fg-cats', '.fg-preview-field', '.fg-preview-k', '.fg-view', '.fg-view-btn', '.tl-select', '.tl-select-k',
    '.tl-select-v', '.tl-pills', '.tl-pill', '.tl-title', '.fg-grid', '.fg-more-btn'],
  // Font Pair. On a phone the families and suggestions live in sheets that are not mounted until
  // opened, so the phone carries the family rows (`.fpr-frow*`), the dock pills and the output
  // column instead of the panel and the cards. On the desktop width the panel, family cards and
  // suggestion rows are mounted. The stage head (title, presets), the Street specimen and the delivery block
  // are painted at both widths.
  '/create/font-pair': ['.tpv-host', '.ps', '.ps--inline', '.ps-panes', '.ps-pane-stage', '.ps-flag', '.ps-dock', '.ps-rtag', '.fpr-fam', '.fpr-fam-name', '.fpr-delivery', '.fpr-fampair', '.fpr-frow', '.fpr-frow-t', '.fpr-frow-n', '.fpr-frow-w', '.fpr-frow-chev',
    '.fpr-pill', '.fpr-pill-l', '.fpr-pill-n', '.fpr-presets', '.fpr-input--stage', '.fpr-street', '.fpr-street-photo',
    '.fpr-plate', '.fpr-plate--cap', '.fpr-plate--tag', '.fpr-street-page', '.fpr-street-lead', '.fpr-street-h',
    '.fpr-street-voice', '.fpr-street-p', '.fpr-specimen--street', '.fpr-chev', '.tl-code', '.tl-pills', '.tl-pill',
    '.tl-body', '.tl-grid', '.tl-main', '.tl-toolbar',
    '.fpr-sug-group', '.fpr-reason', '.fpr-card-cta', '.svt-trigger-label',
    // Re-derived from the rendered page after the preview rebuild: the preview frame and its tabs
    // (`.ps-*`, `.tp-*`), the scene (`.tv-*`), the tool toolbar (`.tl-*`, `.ttn-*`, `.ttb-*`) and
    // the page nav. Transient state classes (`.active`, `.is-on`) and the toast are left out.
    '.ps--phone', '.ps--tabs', '.ps-head', '.ps-sp', '.ps-seg', '.ps-pane', '.ps-canvas', '.ps-bar', '.ps-tabs', '.ps-tab',
    '.ps-stagewrap', '.ps-foot', '.ps-legend', '.ps-lg', '.ps-label', '.ps-info', '.ps-pick', '.ps-tog', '.ps-quiet',
    '.tp-frame', '.tp-frame--bare', '.tp-stage', '.tp-fitted', '.tp-viewport', '.tv', '.tv-art', '.tv-h1', '.tv-lead', '.tv-bw',
    '.tv-h2', '.tv-b', '.tv-cols', '.tv-h2b', '.tv-h3', '.tv-a', '.tv-try', '.tv-btn',
    '.tl', '.tl-item', '.tl-item--end', '.tl-item--divider', '.tl-divider', '.tl-btn', '.tl-btn--square', '.tl-btn--quiet',
    '.tl-btn--back', '.tl-btn--accent', '.tl-back-sq', '.tl-back-pill', '.tl-ico', '.tl-btn-ico', '.tl-btn-label', '.tl-more',
    '.tl-more-btn', '.tl-primary', '.tl-panel', '.ttb-back', '.ttb-chip', '.ttb-chip-ico', '.ttb-chip-name', '.ttn', '.ttn-link',
    '.ttn-l', '.ttn-lw', '.ttn-ls', '.ttn-v', '.ttn-vw', '.ttn-vs', '.ttn-wt', '.ttn-mono',
    '.rail-shell', '.rail-content', '.rail-content--live', '.fpr-fam-head', '.fpr-fam-foot', '.fpr-shuffle', '.fpr-wmenu',
    '.fpr-lock', '.fpr-text', '.fpr-card-text', '.fpr-copy-primary--disc', '.fpr-copy-disc', '.btn', '.btn-s', '.btn-accent',
    '.pnav', '.pnav-inner', '.pnav-actions', '.pnav-find', '.pnav-act', '.pnav-export'],
  // Type Scale. The phone carries the docked ratio chip and the sheet trigger.
  // The page is the ladder, its width bar and the dock; the Preview button opens a dialog, which is
  // not mounted at rest, so none of the dialog's own classes (`.tsd*`, `.ps*`) are frozen here.
  '/create/type-scale': ['.tsc-view-bar', '.tsc-preview-btn', '.tsc-width-bar', '.tsc-width-seg', '.tl-dock', '.tsc-dock-ratio', '.tsc-dock-ratio-v', '.tsc-dock-save', '.svt-wrap', '.svt-trigger',
    '.tsc-copy-primary', '.tsc-width-btn', '.tsc-view', '.tsc-ladder', '.tsc-row', '.tsc-row-num', '.tsc-row-text'],
  // /sitemap now wears the /tools shell and none of its old class names exist, so the
  // frozen list would keep only the few shell classes. These are the page's own hooks.
  '/sitemap': ['.mk-intro', '.mk-intro-copy', '.mk-h1', '.mk-lead', '.mk-sec', '.mk-h2', '.mk-sub', '.mk-group', '.mk-rail',
    '.mk-gtile', '.mk-gmeta', '.mk-gdesc', '.mk-rows', '.mk-row', '.mk-row--text', '.mk-thumb', '.mk-row-text',
    '.mk-lbl', '.mk-note', '.mk-route', '.mk-route-seg', '.mk-row-go', '.mk-cols', '.mk-col', '.sp-footer',
    '.mk-spacer', '.mk-wrap', '.spectrum', '.mk-sec--last', '.mk-soon', '.sp-footer-inner',
    '.sp-footer-grid', '.sp-footer-brand', '.sp-footer-say', '.sp-footer-cta', '.sp-footer-col', '.sp-footer-col-h'],
  // The V3 surface index (/discover and /learn): doors, today's picks and the section heads replaced
  // the old card grid. Taken from SurfaceIndex.jsx; a class the page does not mount at a width is
  // skipped by the measure, so listing one is safe. Without these, regenerating can only shrink the
  // two routes to whatever the old list still matches.
  // The palette gallery's own classes, taken from PaletteGallery.jsx and the hero, result head and
  // toolbar it mounts. Only what the page paints at a width is measured; the rest is skipped. The
  // header's classes alone no longer reach the route's 20-element floor, so these keep it above it.
  '/discover/palettes': ['.lib-surface', '.dgh-action', '.dgh-aside', '.dgh-desc-short', '.drh-head', '.lbry-count',
    '.lbry-filters', '.lbry-filtersbtn', '.lbry-filtersbtn-label', '.lbry-filtertrig', '.lbry-filtertrig-k', '.lbry-filtertrig-v',
    '.lbry-toolbar-row', '.lbry-toolbar-quick', '.lbry-toolbar-sort', '.lbry-toolbar-filters', '.lbry-toolbar-pinned',
    '.lbry-toolbar-spacer', '.lbry-toolbar-action', '.lib-results-zone', '.lib-results', '.pgl-toolbar', '.pgl-build-link',
    '.pgl-build-label', '.pgl-section', '.pgl-section-head', '.pgl-section-count', '.pgl-section-blurb', '.pgl-after',
    '.pgl-note', '.pgl-cta'],
  '/discover': ['.srf', '.srf-wrap', '.srf-head', '.srf-h1', '.srf-hint', '.srf-sec', '.srf-h2', '.srf-after', '.srf-row1',
    '.srf-row2', '.srf-door', '.srf-plate', '.srf-door-t', '.srf-door-c', '.srf-door-d', '.srf-meta', '.srf-go', '.srf-also',
    '.srf-today', '.srf-tt', '.srf-tl', '.srf-td', '.srf-td-n', '.srf-td-l', '.srf-pal', '.srf-stop', '.srf-tile', '.srf-fonts',
    '.srf-icons', '.srf-names', '.srf-nm'],
  '/learn': ['.srf', '.srf-wrap', '.srf-head', '.srf-h1', '.srf-hint', '.srf-sec', '.srf-h2', '.srf-after'],
  // /learn/help is a job list beside one answer. The old section and answer
  // classes are gone; these are the router's own hooks. The stage is painted
  // from 960px only, so the phone width carries fewer rows.
  '/learn/help': ['.hlp-hero', '.hlp-h1', '.hlp-lede', '.hlp-hint', '.hlr-q', '.hlr-grid', '.hlr-jobs', '.hlr-job', '.hlr-tick',
    '.hlr-stage', '.hlr-ans', '.hlr-h2', '.hlr-lede', '.hlr-demo', '.hlr-seed', '.hlr-seed-pick', '.hlr-seed-hex', '.hlr-strip',
    '.hlr-stop', '.hlr-stop-sw', '.hlr-stop-n', '.hlr-read', '.hlr-leaves', '.hlr-btn', '.hlr-btn--ink', '.hlr-seg', '.hlr-ladder',
    '.hlr-note', '.hlr-search', '.hlr-icons', '.hlr-drop', '.hlr-store', '.hlr-more', '.hlr-allow', '.hlr-bar'],
  // /plans is the pair of plan cards, the comparison and the closing call. These are the classes painted at
  // either width, so the stacked comparison (under 1200) and the table (from 1200) each carry their own.
  '/plans': [
    '.sp-grain', '.pa-wrap', '.pa-head', '.pa-h1', '.pa-lead', '.pa-hpl', '.pa-pair', '.hpl-card', '.hpl-pro',
    '.pa-pro', '.hpl-edge', '.pa-pro-grid', '.pa-pro-top', '.pa-proline', '.pa-planrow', '.hpl-plan', '.pl-switch',
    '.pl-seg', '.pl-on', '.hpl-tagline', '.pa-price', '.pa-amt', '.pa-per', '.pa-slot', '.pa-fig', '.pa-covers',
    '.pa-cover', '.pa-cover--toolbook', '.pa-cover--foundry', '.pa-cover--fieldwork', '.pa-cap', '.pa-act', '.pa-cta', '.hpl-btn', '.hpl-go',
    '.pa-go', '.hpl-go-icon', '.pa-foot', '.hpl-prolist', '.hpl-row-t', '.hpl-row-s', '.hpl-more', '.hpl-free',
    '.hpl-amount', '.hpl-note', '.pa-freenote', '.hpl-freelist', '.hpl-minus', '.hpl-freefoot', '.hpl-ghost',
    '.ui-pill-out', '.pl-panel', '.pl-stack', '.pl-sh', '.pl-srow', '.pl-val', '.pl-val--free', '.pl-vl', '.pl-vv',
    '.pl-n', '.pl-val--pro', '.pl-v', '.pl-ssame', '.pa-faq', '.pa-faq-grid', '.pa-h2', '.pl-item', '.pl-q', '.pl-pm',
    '.pl-pmv', '.pl-endq', '.pa-more', '.pa-more-h', '.pa-more-p', '.hpl-link', '.pa-help', '.hm-close',
    '.hm-close-in', '.hm-close-btns', '.hm-close-ghost', '.hm-close-cta', '.hm-close-icon', '.pl-bar', '.pl-bar-text',
    '.pl-bar-top', '.pl-bar-pro', '.pl-bar-sub', '.pl-bar-go', '.sp-footer', '.sp-footer--home',
    '.sp-footer-sky', '.sp-footer-horizon', '.sp-footer-core', '.sp-footer-inner',
    '.sp-footer-grid', '.sp-footer-brand', '.sp-footer-say', '.sp-footer-links', '.sp-footer-col', '.sp-footer-col-h',
    '.sp-footer-col--legal', '.sp-footer-legal', '.sp-footer-copy', '.sp-footer-place', '.sp-footer-attrib',
    '.sp-footer-attrib-icon', '.sp-footer-mark', '.pl-t', '.pl-ink', '.pl-headpro', '.pl-headlabel', '.pl-pill',
    '.pl-gh', '.pl-ghin', '.pl-r', '.pl-l', '.pl-f', '.pl-p', '.pl-same',
  ],
  // Privacy on the single-column plain page: its own head, sections, table and aside.
  '/privacy': [
    '.pv3', '.lgl', '.lgl-doc', '.lgl-head', '.pv-h1', '.lgl-h', '.lgl-sec', '.lgl-p', '.lgl-list', '.lgl-a',
    '.lgl-aside', '.lgl-updated', '.lgl-table-wrap', '.lgl-table', '.storage-table',
  ],
}

const baseline = JSON.parse(fs.readFileSync(BASELINE_FILE, 'utf8'))
const { props: PROPS, widths: WIDTHS, routes: ROUTES } = baseline

// Each element is stored as an ARRAY of values in `props` order rather than as
// an object, because the object form repeated all 33 property names 2,000 times
// and made the fixture bigger than global.css itself. `null` means the property
// was excluded for that element (set inline, or colour under an inline custom
// property) and is not compared.
const asObject = (arr) => {
  const o = {}
  PROPS.forEach((p, i) => { if (arr[i] !== null) o[p] = arr[i] })
  return o
}
const asArray = (obj) => PROPS.map((p) => (p in obj ? obj[p] : null))

// ── positive control on the FIXTURE itself ──────────────────────────────────
// A snapshot over zero elements passes every assertion in this file. These
// floors are what stop that being a green run. They are floors, not equalities,
// so adding a route or an element never fails them.
const routeNames = Object.keys(ROUTES)
const elementCount = routeNames.reduce(
  (n, r) => n + WIDTHS.reduce((m, w) => m + Object.keys(ROUTES[r][w] || {}).length, 0), 0,
)
test('the baseline under test is not empty', async () => {
  expect(PROPS.length).toBeGreaterThanOrEqual(30)
  expect(WIDTHS).toEqual([390, 1440])
  /* 24 AND 1800, DOWN FROM 25 AND 1900 — and the reason is a route LEAVING
   * rather than the fixture shrinking, which is the thing these floors exist
   * to catch.
   *
   * `/create/color` was in the baseline and is not a page: the colour landing
   * was deleted and the route redirects to `/create/palette`, which is measured
   * in its own right two rows below. Snapshotting a redirect measured the
   * destination a second time under the wrong name, and `go()`'s readiness wait
   * does not resolve for it at all — regenerating that entry fails outright.
   *
   * THE FRONT DOOR WENT THE OTHER WAY AND THAT IS THE WARNING WORTH KEEPING.
   * `/` held 76 elements as Home.jsx and dropped to TWO after the redesign,
   * because this file freezes its class list on purpose and
   * UPDATE_STYLE_BASELINE can therefore only ever SHRINK it — re-measuring
   * Home's classes against Spectrum left the single survivor, `.sr-only`. The
   * fixture still looked healthy, and the page every visitor lands on had no
   * computed-style coverage at all. Its selector list was re-derived from the
   * rendered page and is 40 again at both widths.
   *
   * So: if this floor ever needs lowering again, find out WHICH route lost
   * elements first. A shrinking route is the defect; a removed route is a
   * decision. */
  expect(routeNames.length).toBeGreaterThanOrEqual(24)
  expect(elementCount).toBeGreaterThanOrEqual(1800)
  // Every route carries a full set at both widths.
  for (const r of routeNames) {
    for (const w of WIDTHS) {
      expect(Object.keys(ROUTES[r][String(w)] || {}).length, `${r} @${w}`).toBeGreaterThanOrEqual(20)
    }
  }
})

/**
 * Measure the fixed element set once. Returns { selector: { prop: value } },
 * with a key MISSING when the selector matched no painted element — which the
 * comparison then reports as a disappearance rather than skipping.
 */
const measureOnce = (page, selectors) => page.evaluate(({ selectors, props }) => {
  /* THREE PROPERTIES REPORT A LAYOUT RESULT, NOT AN AUTHORED VALUE, AND THE
   * PIXELS IN THEM ARE NOT PORTABLE BETWEEN MACHINES.
   *
   * The header above already drops `width` and `height` for being "the one
   * family of values that moves with font loading". It is not one family. The
   * first run of this suite on the Linux CI runner moved fifteen values across
   * fourteen routes, and every one of them was a used value the engine had
   * computed rather than a declaration anyone wrote:
   *
   *   .lart-head     margin-left  142.406px -> 150px      `margin: 0 auto`, and
   *   .lart-crumb    margin-right 142.422px -> 150px      the difference IS the
   *                                                       scrollbar: Windows
   *                                                       reserves ~15px, the
   *                                                       headless Linux build
   *                                                       reserves none, so the
   *                                                       centring splits 285px
   *                                                       here and 300px there.
   *   .hlp-start-go  margin-left  388.234px -> 423.281px  `margin-left: auto`
   *                                                       in a flex row — the
   *                                                       value is the leftover
   *                                                       space, so it moves by
   *                                                       whatever the siblings'
   *                                                       text measures.
   *   .lart-layout   grid-template-columns  200px 631.172px -> 200px 616px
   *   .fg-command-text  75.6094px 223.391px -> 70.8125px 228.188px
   *                                                       `1fr` and `auto`
   *                                                       tracks resolved.
   *
   * So the numbers are dropped and the STRUCTURE is kept. A track appearing or
   * disappearing, a `1fr` becoming `auto`, a margin becoming or ceasing to be
   * `auto` — all still fail. What no longer fails is a horizontal margin moving
   * from one length to another; `padding-left`, `padding-right` and `gap` carry
   * authored horizontal spacing and are untouched, as are `margin-top` and
   * `margin-bottom`, which resolve from `auto` on only the elements listed in
   * AUTO_VERTICAL_MARGIN below.
   *
   * Do NOT widen this to the vertical properties or to anything in the colour,
   * type, radius or shadow families. Those were stable across both platforms on
   * the same run — 65,358 of 65,373 values agreed — which is what makes a single
   * differing value in them worth reading as a regression. */
  const LAYOUT_RESOLVED = new Set(['margin-left', 'margin-right', 'grid-template-columns'])
  /* Chromium 158 (Playwright 1.65) serialises the computed `flex-start` and
   * `flex-end` of align-items and justify-content as `flow-start` and
   * `flow-end`. Same keyword, new spelling, and the baseline was frozen with the
   * old one, so the new spelling is folded back rather than the baseline
   * regenerated (which would fail on every older Chromium instead). */
  const KEYWORD_ALIAS = { 'flow-start': 'flex-start', 'flow-end': 'flex-end' }
  const normalise = (prop, value) => (
    LAYOUT_RESOLVED.has(prop) ? value.replace(/-?\d*\.?\d+px/g, '<len>') : (KEYWORD_ALIAS[value] || value)
  )
  const out = {}
  for (const s of selectors) {
    // The first PAINTED match, not the first match. Inactive views stay mounted
    // on several of these routes, so a plain querySelector returns a 0x0 hidden
    // node and measures the wrong element's styles.
    let el = null
    for (const cand of document.querySelectorAll(s)) {
      const r = cand.getBoundingClientRect()
      if (r.width > 0 || r.height > 0) { el = cand; break }
    }
    if (!el) continue
    const cs = getComputedStyle(el)
    const inline = new Set()
    for (const p of el.style) {
      inline.add(p)
      if (p === 'background') inline.add('background-color')
      if (p === 'padding') for (const q of ['top', 'right', 'bottom', 'left']) inline.add('padding-' + q)
      if (p === 'margin') for (const q of ['top', 'right', 'bottom', 'left']) inline.add('margin-' + q)
    }
    // Inline custom properties that carry a time, an index or a digit count and feed no colour
    // (the home hero's stagger origin, the bench rail's tab index, the proof figures' width).
    // Counting them as tints would drop every colour value under the home hero from the comparison.
    // The sliding pill (useSlideIndicator) writes --si-x/-y/-w/-h/-r, a measured box, on every pill group:
    // geometry, not a colour, so the --si- family is not a tint either.
    const NOT_A_TINT = new Set(['--sp-arrive-at', '--sp-i', '--sp-digits'])
    let tinted = false
    for (let n = el; n && n !== document.documentElement; n = n.parentElement) {
      for (const p of n.style) if (p.startsWith('--') && !p.startsWith('--si-') && !NOT_A_TINT.has(p)) { tinted = true; break }
      if (tinted) break
    }
    // `font-family` joins the colour list, and for exactly the reason the list
    // exists. `.fg-card-preview` is `font-family: var(--fg-ff)` and FontGallery
    // sets `--fg-ff` inline per card, so the measured value is WHICHEVER FACE
    // the catalogue happened to serve — Geist on this machine, Roboto on the
    // Linux runner. That is the page's content changing, not its stylesheet.
    if (tinted) for (const p of ['color', 'background-color', 'border-top-color', 'box-shadow', 'font-family']) inline.add(p)
    const rec = {}
    for (const p of props) if (!inline.has(p)) rec[p] = normalise(p, cs.getPropertyValue(p))
    out[s] = rec
  }
  return out
}, { selectors, props: PROPS })

/**
 * Settle on THE MEASUREMENT ITSELF: read until three consecutive reads are
 * identical. A stopwatch would be a guess about the animation layer, and two
 * equal reads is a coin flip when a value passes through a repeat; this waits
 * for the thing being asserted on to stop moving.
 */
async function settledSnapshot(page, selectors) {
  let prev = JSON.stringify(await measureOnce(page, selectors))
  let stable = 0
  let snap = null
  for (let i = 0; i < 60 && stable < 3; i++) {
    await page.waitForTimeout(120)
    const now = await measureOnce(page, selectors)
    const s = JSON.stringify(now)
    if (s === prev) { stable++; snap = now } else { stable = 0; prev = s }
  }
  if (!snap) throw new Error('computed styles never settled — nothing here can be compared')
  return snap
}

/* /plans IS MEASURED WITH A LIVE PRICE, NOT WITH NO ANSWER AT ALL.
 *
 * The suite's preview has no serverless functions, so /api/get-prices never
 * answers. /plans refuses to quote a price it was not given (it says
 * "Unavailable" and offers "Retry live pricing" instead of a Pro checkout
 * button), so with no answer the page paints the fail-closed state and the
 * Pro button (`.pr-cta--pro`) is not there to measure. What a buyer is offered
 * is the paid layout, so that is the one this snapshot guards: the route is
 * answered with production's own shape, as the plans specs do. The fail-closed
 * state itself is pinned by 114-pricing-fail-closed. */
const STUBBED_PRICES = {
  '/plans': { source: { monthly: 'live', yearly: 'live' }, monthly: { usd: 7 }, yearly: { usd: 48 } },
}

/* THE HOME HERO'S FIGURE IS opacity 0 UNTIL ITS LOOP HAS DRAWN.
 *
 * `.hh-fig:not([data-ready])` is clear; HomeHero stamps `data-ready` once the loop has drawn
 * (or its stand-in has stood in), and only then does the entrance run: 300ms of hh-panel-in, or
 * 200ms of hh-panel-fade under reduced motion, both after an 80ms delay and both `fill: both`, so
 * the figure still reads 0 through the delay. Three equal reads of that 0 would settle the measure
 * before the figure has entered. Waiting for the stamp and for "every animation finished" is not
 * enough on its own: `[].every()` is true, so a slow runner that has not listed the animation yet
 * (or has not started its clock) passed straight through and the snapshot caught `opacity: 0`.
 * So the wait is on the thing the snapshot measures: the figure's computed opacity has to be 1,
 * which neither the delay nor a half-run entrance can fake. Both entrances end at 1, so the wait
 * returns with or without reduced motion. Routes without the figure return at once. */
async function heroEntranceDone(page) {
  if (!(await page.locator('.hh-fig').count())) return
  await expect(page.locator('.hh-fig[data-ready]'), 'the home hero figure never became ready').toBeAttached({ timeout: 30_000 })
  await page.waitForFunction(
    () => {
      const fig = document.querySelector('.hh-fig')
      return fig.hasAttribute('data-ready')
        && getComputedStyle(fig).opacity === '1'
        && fig.getAnimations().every((a) => a.playState === 'finished')
    },
    undefined,
    { timeout: 20_000 },
  )
}

async function openSettled(browser, route, width, selectors) {
  // A fresh context per width. Resizing an open page re-runs the media queries
  // but keeps whatever state the first width left behind, and this suite has
  // paid for that before.
  const context = await browser.newContext({ viewport: { width, height: 900 } })
  try {
    const page = await context.newPage()
    if (STUBBED_PRICES[route]) {
      await page.route('**/api/get-prices', (r) => r.fulfill({
        status: 200, contentType: 'application/json', body: JSON.stringify(withAvailability(STUBBED_PRICES[route])),
      }))
    }
    // `go()` rather than page.goto: it carries the readiness wait that tells a
    // rendered route apart from the lazy-chunk fallback, which measures as a
    // full page (421 characters of chrome) and would be snapshotted as one.
    await go(page, route)
    // /plans keeps its comparison closed at rest; it is opened so its rows stay measured.
    // Back at the top after the press, so the docked bar and the stuck head are measured at rest.
    if (route === '/plans') {
      await openComparison(page)
      await page.mouse.move(0, 0)
      await page.evaluate(() => { document.activeElement?.blur(); window.scrollTo(0, 0) })
    }
    await page.evaluate(() => document.fonts && document.fonts.ready).catch(() => {})
    // `fonts.ready` resolves before the Type Scale and Font Pair pages have asked for their
    // catalogue faces (it reads "loaded" ~270ms in, the request goes out ~240ms and lands ~800ms),
    // so a snapshot taken on three equal reads can settle on the fallback face (15px/500) or on
    // the loaded one (31.1px/800) depending only on how long the measure itself took. Waiting for
    // the network to go quiet pins the loaded state.
    await page.waitForLoadState('networkidle').catch(() => {})
    await heroEntranceDone(page)
    return await settledSnapshot(page, selectors)
  } finally {
    await context.close()
  }
}

/* VERTICAL `auto` MARGINS, NAMED ONE BY ONE.
 *
 * `.fpr-card-foot` is `margin-top: auto` in a flex column: it pins the footer to
 * the bottom of its card, and the computed value is whatever height the card's
 * text left over. The Linux runner measured 20.7969px where the baseline holds
 * 0px, on an unchanged stylesheet. That is text measurement, the same class as
 * `.hlp-start-go` above, so this one property on this one element is not
 * compared. Every other property of the element still is, and the list is
 * per-selector on purpose: widening it to every `margin-top` would blind the
 * snapshot to authored vertical spacing everywhere.
 *
 * `.plb-col-tools` is the same case: from 768px up the Palette Builder swatch's
 * tool stack is `margin-bottom: auto` in the swatch's flex column, which pins
 * it to the top and leaves the name and contrast badge anchored at the bottom.
 * The computed value (270.312px here) is the height the column's text left
 * over, not a number anyone wrote. Its `position`, `display`, `gap` and the
 * swatch's own padding are still compared.
 *
 * `.hpl-freefoot` on /plans is the same case again: the Free card's bottom row
 * is `margin-top: auto` in the card's flex column, and the card is as tall as
 * the Pro card beside it, so the computed value is the height the two cards'
 * text left over (204.125px in the baseline, 204.875px on an unchanged
 * stylesheet since). Below 768px the row's margin is an authored 24px, so
 * AUTO_FROM keeps that width compared. `.pa-price` is `margin-top: auto` from
 * 1200, where the height left in the Pro head goes above the price. */
const AUTO_VERTICAL_MARGIN = { '.fpr-card-foot': ['margin-top'], '.plb-col-tools': ['margin-bottom'], '.hpl-freefoot': ['margin-top'], '.pa-price': ['margin-top'] }
/** The narrowest width at which a margin above is `auto`; narrower widths are still compared. */
const AUTO_FROM = { '.hpl-freefoot': 768, '.pa-price': 1200 }

const updated = {}

for (const route of routeNames) {
  if (UPDATING && ONLY_ROUTES.length && !ONLY_ROUTES.includes(route)) continue
  test(`computed styles are unchanged on ${route}`, async ({ browser }) => {
    test.setTimeout(120_000)
    const perWidth = {}
    for (const width of WIDTHS) {
      const stored = ROUTES[route][String(width)]
      const expected = Object.fromEntries(Object.entries(stored).map(([s, v]) => [s, asObject(v)]))
      const selectors = [...new Set([...Object.keys(expected), ...(UPDATING ? ADDED_SELECTORS[route] || [] : [])])]
      expect(selectors.length, `${route} @${width} has no elements to measure`).toBeGreaterThan(0)

      const actual = await openSettled(browser, route, width, selectors)
      perWidth[width] = actual
      if (UPDATING) { perWidth[width] = Object.fromEntries(Object.entries(actual).map(([s, v]) => [s, asArray(v)])); continue }

      const gone = selectors.filter((s) => !actual[s])
      expect(gone, `${route} @${width}: element(s) the baseline paints are no longer rendered`).toEqual([])

      const moved = []
      for (const s of selectors) {
        for (const p of Object.keys(expected[s])) {
          if (AUTO_VERTICAL_MARGIN[s]?.includes(p) && width >= (AUTO_FROM[s] ?? 0)) continue
          if (actual[s][p] !== expected[s][p]) moved.push(`${s} { ${p}: ${expected[s][p]} -> ${actual[s][p]} }`)
        }
      }
      expect(moved, `${route} @${width}: ${moved.length} computed value(s) moved`).toEqual([])

      // Positive control for THIS route: the comparison above examined a real
      // number of values. Without it, an empty `expected` would pass silently.
      const compared = selectors.reduce((n, s) => n + Object.keys(expected[s]).length, 0)
      expect(compared, `${route} @${width} compared nothing`).toBeGreaterThan(200)
    }
    if (UPDATING) updated[route] = perWidth
  })
}

test.afterAll(async () => {
  if (!UPDATING) return
  const wanted = ONLY_ROUTES.length ? ONLY_ROUTES.length : routeNames.length
  if (Object.keys(updated).length !== wanted) {
    // A partial rewrite would silently shrink the fixture, which is the failure
    // mode this file's own positive control exists to catch.
    console.log(
      `baseline NOT written: this worker measured ${Object.keys(updated).length}/${wanted} routes. `
      + 'Re-run the regeneration with --workers=1.',
    )
    return
  }
  // Hand-rolled so each element is ONE line: a fixture nobody can read a diff
  // of is a fixture that gets regenerated instead of reviewed. JSON.stringify
  // with an indent puts all 33 values on 33 lines and made the file bigger than
  // global.css; this keeps the line-per-element diff and a third of the bytes.
  const lines = ['{', ` "props": ${JSON.stringify(PROPS)},`, ` "widths": ${JSON.stringify(WIDTHS)},`, ' "routes": {']
  routeNames.forEach((route, ri) => {
    lines.push(`  ${JSON.stringify(route)}: {`)
    WIDTHS.forEach((w, wi) => {
      lines.push(`   "${w}": {`)
      // A route that was not re-measured keeps the fixture's own rows.
      const rows = Object.entries((updated[route] || ROUTES[route])[w])
      rows.forEach(([sel, vals], i) => {
        lines.push(`    ${JSON.stringify(sel)}: ${JSON.stringify(vals)}${i === rows.length - 1 ? '' : ','}`)
      })
      lines.push(`   }${wi === WIDTHS.length - 1 ? '' : ','}`)
    })
    lines.push(`  }${ri === routeNames.length - 1 ? '' : ','}`)
  })
  lines.push(' }', '}', '')
  fs.writeFileSync(BASELINE_FILE, lines.join('\n'))
  console.log(`baseline rewritten: ${wanted} of ${routeNames.length} routes measured`)
})
