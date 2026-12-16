import { Suspense, useId, useMemo, useRef } from 'react'
import { lazyRoute as lazy } from '../utils/lazyRoute'
import '../styles/deferred/font-uses.css'
import useSlideIndicator from '../hooks/useSlideIndicator'
import {
  CATEGORY_LABEL, CATEGORY_NOTE, DOSSIER_TABS, facesThinCatalogue, fontFacts, fontLicence, titleCase,
} from '../utils/fontDossier'
import {
  fontsInUseSearchUrl,
} from '../utils/fontScenes'
import { usesFor } from '../data/fontRealWorldUses'
import { useFontLicences } from '../hooks/useFontLicences'
import { REPORT_PROBLEM_EVENT } from '../utils/errorReport'

// The ABOUT and EXAMPLES panels: a tab of real-world examples of the font, to
// help users understand its use cases, and an about tab.
//
// ONE component, used by BOTH font popups (FontBrowseDialog, which FontPicker
// opens for Font Pair and Type Scale, and the Font Gallery's specimen dialog).
// They should share one rather than diverge again. A typeface's facts do not change with which
// dialog you opened it from, and the two dialogs have already drifted once.
//
// ── WHERE THE CONTENT COMES FROM, AND WHY IT IS HONEST ──────────────────────
//
// There is a blocked backlog item, [fonts-in-use-surface], for showing real
// brand work using a typeface. It is blocked on IMAGERY RIGHTS CLEARANCE, and
// nothing here touches that: no photographs, no logos, no screenshots, and no
// claim that any named company uses any of these families. Writing "used by
// Stripe" would be a false statement about a real business, and inventing a
// designer or a release year for a typeface is the same failure aimed at a
// person. So both tabs take a route that needs no permission:
//
//   ABOUT is DERIVED. Every fact is carried straight through from Google's own
//   family metadata (see api/fonts.js) — designer, the date the family was
//   added, weights, italics, variable axes, script coverage, licence. Nothing
//   is inferred and nothing is hand-authored per family, so nothing can rot
//   into a wrong claim about someone's work. A field the catalogue does not
//   supply is OMITTED, never guessed: a thin panel is a fine outcome, an
//   invented one is not.
//
//   `dateAdded` gets the label it actually deserves — "Added to Google Fonts".
//   It is not the year the typeface was designed, and for a revival of a metal
//   face the two are decades apart. Printing it as "Released" would be the
//   quietest lie on the page.
//
//   EXAMPLES are DEMONSTRATED. "Real-world examples" is read as the family set
//   in real-world SITUATIONS THIS PAGE DRAWS ITSELF. That answers what a user
//   actually wants to know ("what is this face FOR?") with zero rights
//   exposure, and it is something this app is unusually well placed to do
//   because it already owns the type and token machinery.
//
// ── THE SCENES ARE CHOSEN FROM THE FAMILY, NOT FIXED ────────────────────────
//
// The first version of this panel held a module-level array of FOUR FIXED
// SCENES and rendered them identically for all 1,946 families — `font.category`
// was not read once. The examples need to be real-world ones that fit each
// family, not the same UI examples for every font.
//
// src/utils/fontScenes.js now picks the scenes from what the family IS, using
// two catalogue fields /api/fonts previously discarded (`classifications` and
// `stroke`) because `category` alone gets it wrong for 351 families. See that
// module for the derivation, the ordering and the degraded path. This file only
// DRAWS what it is handed.
//
// TWO CAPABILITY RULES ARE ENFORCED HERE, because a specimen that lies about
// the font is worse than a generic one:
//
//   NO SYNTHETIC WEIGHTS. Every weight set below is snapped to a cut the family
//   really ships (`sceneWeights`), and the ladder is withheld entirely from a
//   family with fewer than three. This panel also calls `loadFont` for exactly
//   the weights it is about to use, because a weight that was never downloaded
//   is faux-bolded by the browser even when the family does ship it.
//
//   NO ITALICS AT ALL. Not a judgement call — `injectFontLink` requests
//   `wght@…` and no `ital` axis, so NO italic cut is ever downloaded for any
//   family in this app. Setting `font-style:italic` here would render a
//   browser-synthesised oblique 100% of the time, including on the families
//   that genuinely ship twelve italics. The About tab states italic
//   availability as a FACT from the catalogue; the Examples tab does not draw
//   one. Adding real italics means teaching the loader the `ital` axis, which
//   changes the css2 URL shape for every caller in the app.
//
// Mobbin drove the shape of all of it:
//
//   AAVE's brand-typography section is the whole premise. It states a role
//   under each face — "For headlines." / "Used in body text." / "Used for
//   code." — and shows a DIFFERENT SPECIMEN for each: "Proto" for the headline
//   face, "23%" for the body face, "uint" for the mono face. The mono face is
//   shown a Solidity type, not "Handgloves". That is this change in miniature.
//   mobbin.com/sites/sections/194a20c4-7e03-4839-86b3-30981d8db06e
//
//   STRIPE's developer section supplied both mono scenes: a code pane with a
//   line-number GUTTER, and beneath it a terminal whose log lines carry aligned
//   timestamps. The gutter proves the digits share a width and the log proves
//   the columns land without anyone aligning them — two different tests, which
//   is why mono gets two panes rather than one.
//   mobbin.com/sites/sections/286613b2-cec3-4b45-ba6e-77930aa42ef4
//
//   EVENTBRITE's Reconvene Summit hero is the poster: a small letterspaced date
//   line ABOVE a huge title, one supporting line below. That three-part
//   structure is what makes a display face legible as a poster rather than as a
//   big word. mobbin.com/sites/sections/d2ac77c3-af65-4cfb-9f59-227d98a51578
//
//   JASPER's Fonts section annotates every rung of its type ladder with the
//   real size and weight instead of leaving the reader to guess, which is why
//   each rung here is labelled with its own number AND its OpenType name.
//   mobbin.com/sites/sections/30434930-ea74-484a-8eca-88ff9c8014f2
//
//   CLAUDE TYPE, a working foundry, ships "12 Styles / With Italics" as a claim
//   tied to the family's actual style count — the foundry convention behind the
//   capability rules above.
//   mobbin.com/sites/sections/87c2dd71-75a5-4bf1-8d12-86e29d509e35
//
// NO PAIRED SECOND FACE, though `rankPairings` is available and correct. Every
// line in every scene is set in the family under examination. A supporting line
// set in some other family would be the one thing on the panel the reader
// cannot attribute — and setting the poster's sub-line in the SAME face at a
// small size is itself informative, because it shows what the face does small.

/**
 * The tab strip, shared by both font popups for the same reason the panels are:
 * two dialogs that show the same three tabs must not each grow their own
 * keyboard handling. Arrow keys wrap, focus follows selection, and the roving
 * tabindex keeps the strip a single tab stop — the APG tabs contract, written
 * once.
 *
 * `idBase` namespaces the ids so both dialogs can be in the DOM without
 * colliding, and so each panel can point back at its own tab.
 */
export function FontDossierTabs({ value, onChange, idBase, label }) {
  // The selected tab's underline slides between tabs (useSlideIndicator; type.css).
  const stripRef = useRef(null)
  useSlideIndicator(stripRef, value)
  const move = (event) => {
    const keys = { ArrowRight: 1, ArrowLeft: -1 }
    const step = keys[event.key]
    if (!step) return
    event.preventDefault()
    const i = DOSSIER_TABS.findIndex(t => t.id === value)
    const next = DOSSIER_TABS[(i + step + DOSSIER_TABS.length) % DOSSIER_TABS.length]
    onChange(next.id)
    requestAnimationFrame(() => document.getElementById(`${idBase}-tab-${next.id}`)?.focus())
  }

  return (
    <div className="fdx-tabs" role="tablist" aria-label={label} ref={stripRef}>
      {DOSSIER_TABS.map(t => (
        <button
          key={t.id}
          type="button"
          role="tab"
          id={`${idBase}-tab-${t.id}`}
          aria-selected={value === t.id}
          aria-controls={`${idBase}-panel-${t.id}`}
          tabIndex={value === t.id ? 0 : -1}
          className={value === t.id ? 'fdx-tab fdx-tab--on' : 'fdx-tab'}
          onClick={() => onChange(t.id)}
          onKeyDown={move}
        >
          {t.label}
        </button>
      ))}
    </div>
  )
}

// Props for a panel's root: a tabpanel wired to its tab, or (inline) nothing.
function panelProps(inline, id, labelledBy) {
  if (inline) return { id }
  return { id, role: 'tabpanel', 'aria-labelledby': labelledBy, tabIndex: 0 }
}

// The licence block that ends the About panel: the licence's full name, one
// line on what it allows, and a full-width row to the licence text. Nothing is
// drawn until the licence table has loaded, so a slow table reads as silence
// and never as "unknown"; once it has, a family missing from it gets the
// Google Fonts fallback instead of a claim.
function FontLicenceBlock({ font }) {
  const licences = useFontLicences()
  const headingId = useId()
  const licence = fontLicence(font, licences)
  if (!licence) return null

  return (
    <section className="fdx-licence" aria-labelledby={headingId}>
      <h4 id={headingId}>{licence.heading}</h4>
      <p>{licence.summary}</p>
      <a className="fdx-licence-link" href={licence.href} target="_blank" rel="noopener noreferrer">
        <span>
          {licence.linkLabel.replace(/\s*↗$/, '')}
          <span aria-hidden="true"> ↗</span>
          <span className="sr-only"> (opens in a new tab)</span>
        </span>
      </a>
    </section>
  )
}

// `inline` is the Font Gallery pop-up, where the four tabs became sections of
// one scroll: the panel is then plain content under a real heading, not a
// tabpanel with a tab to answer to.
export function FontAboutPanel({ font, id, labelledBy, inline = false }) {
  const rows = useMemo(() => fontFacts(font), [font])
  if (!font) return null

  const note = CATEGORY_NOTE[font.category]
  const category = CATEGORY_LABEL[font.category] || titleCase(font.category)
  // Told, not hidden: a catalogue that came back thin (the bundled fallback, or
  // an older cached copy) genuinely has no designer or date, and the panel says
  // so rather than leaving a reader wondering which fields are missing and why.
  const thin = facesThinCatalogue(font)

  return (
    <div className="fdx-panel" {...panelProps(inline, id, labelledBy)}>
      <dl className="fdx-facts">
        {rows.map(row => (
          <div className="fdx-fact" key={row.k}>
            <dt>{row.k}</dt>
            <dd>{row.v}</dd>
          </div>
        ))}
      </dl>

      {note && (
        <section className="fdx-note">
          <h4>What a {category.toLowerCase()} face is for</h4>
          <p>{note}</p>
        </section>
      )}

      <p className="fdx-source">
        {thin
          ? 'The catalogue currently loaded is the short bundled list, which carries no designer or date. Reload the full catalogue to see them.'
          : 'Every fact above comes from this family’s entry in the Google Fonts catalogue.'}
      </p>

      <FontLicenceBlock font={font} />
    </div>
  )
}

// The Examples panel: the family set in UI L4B's own Learn article and Brand kits screen (and a
// Code scene for a monospace face), on the shared preview frame. The frame loads on demand.
const FontInUsePreview = lazy(() => import('./font-gallery/FontInUsePreview'))

export function FontExamplesPanel({ font, id, labelledBy, inline = false, layout }) {
  if (!font) return null
  return (
    <div className="fdx-panel" {...panelProps(inline, id, labelledBy)}>
      <p className="fdx-source fdx-source--lead">
        {font.family} as both heading and body, in UI L4B&rsquo;s own screens. Sample screens, not
        anyone&rsquo;s brand work.
      </p>
      <div className="fg-use">
        <Suspense fallback={<div className="tpv-host fg-use-host fg-use-fallback" aria-hidden="true" />}>
          <FontInUsePreview font={font} layout={layout} />
        </Suspense>
      </div>
    </div>
  )
}

// Opens the app's feedback dialog about this family's list. The link still goes
// to /feedback when nothing answers the event, so it works without the dialog.
function reportUse(event, family) {
  const report = new CustomEvent(REPORT_PROBLEM_EVENT, {
    cancelable: true,
    detail: {
      typeId: 'feedback',
      subject: `Fonts in use: ${family}`,
      message: 'Which entry is wrong or unwanted, and why?\n\n',
    },
  })
  if (!window.dispatchEvent(report)) event.preventDefault()
}

// ── THE "IN USE" TAB ────────────────────────────────────────────────────────
//
// Documented real-world uses of the family, each shown as a link to the page
// that documents it (a Fonts In Use entry, or the brand's own typography page).
// No third-party images are hosted or drawn here. data/fontRealWorldUses holds
// the entries and refuses one that cannot name its documenting page; an entry
// that carries an image is drawn with the image only when its alt text, author
// and licence come with it.
//
// WHAT THE EMPTY STATE MUST NOT SAY. A family with no entries is one careless
// line from reading as "nobody uses this typeface", which would be a false claim
// about someone's work. So the empty state is about OUR LIST: we have not added
// an entry for it. That is stated outright rather than implied.
//
// Links open in a new tab and say so in their accessible name. The whole row is
// the link, so the touch target is the row and not just the title text.
export function FontInUsePanel({ font, id, labelledBy, inline = false }) {
  const uses = useMemo(() => usesFor(font?.family), [font])
  if (!font) return null

  const search = fontsInUseSearchUrl(font.family)
  // The same copy speaks of a tab in the browser dialog and of a section in the
  // Gallery pop-up, where Examples sits above this rather than beside it.
  const here = inline ? 'This section' : 'This tab'
  const examples = inline ? 'The Examples section above' : 'The Examples tab beside this one'

  return (
    <div className="fdx-panel" {...panelProps(inline, id, labelledBy)}>
      {uses.length > 0 ? (
        <>
          <p className="fdx-source fdx-source--lead">
            {uses.length} documented {uses.length === 1 ? 'use' : 'uses'} of {font.family}. Each
            one links to the page that documents it.
          </p>
          <ul className="fdx-uses">
            {uses.map(use => (
              <li className="fdx-use" key={use.url}>
                <a
                  className="fdx-use-link"
                  href={use.url}
                  target="_blank"
                  rel="noopener"
                >
                  <span className="fdx-use-title">
                    {use.title}
                    {use.year ? <span className="fdx-use-year"> {use.year}</span> : null}
                    <span aria-hidden="true"> ↗</span>
                  </span>
                  <span className="fdx-use-where">{use.where}</span>
                  <span className="fdx-use-credit">Source: {use.credit}</span>
                  <span className="sr-only"> (opens in a new tab)</span>
                </a>
                {/* A picture is drawn only with all of its provenance: the
                    data module refuses an image without alt text, author and
                    licence, so none of these can be missing here. */}
                {use.image ? (
                  <figure className="fdx-use-fig">
                    <img className="fdx-use-img" src={use.image} alt={use.alt} loading="lazy" />
                    <figcaption className="fdx-use-figcap">
                      {use.author} · {use.licence}
                    </figcaption>
                  </figure>
                ) : null}
              </li>
            ))}
          </ul>
          <p className="fdx-uses-note">
            Uses are listed from Fonts In Use and from brands’ own typography pages. We link to
            them and host none of their images.{' '}
            <a
              className="fdx-uses-report"
              href="/feedback"
              onClick={event => reportUse(event, font.family)}
            >
              Report a wrong or unwanted entry
            </a>
          </p>
        </>
      ) : (
        <div className="fdx-empty">
          {/* THE HEADING IS ABOUT THE LIBRARY, NOT THE TYPEFACE. "No uses of
              {family}" would be a claim about how the world uses somebody's
              work, made from a table this product has never filled in. */}
          <h4 className="fdx-empty-head">We have not added any documented uses of {font.family} yet</h4>
          <p className="fdx-empty-body">
            {here} links to documented real-world uses of this family — brands and projects —
            each credited to the page that documents it. We have not added one for {font.family} so far.
          </p>
          <p className="fdx-empty-body">
            {/* Said plainly, because the alternative is that a reader concludes
                it from an empty panel and is wrong. */}
            That is a gap in our list, not a statement about the typeface. Plenty of
            families with nothing {here === 'This section' ? 'in this section' : 'on this tab'} are in wide use.
          </p>
          <p className="fdx-empty-body fdx-empty-body--last">
            {examples} is the other half of the question, and it is full: it
            sets {font.family} in situations this page draws itself, chosen from what kind of face
            it is.
          </p>
          {/* Same wording and the same caveat as the Examples tab, for the same
              reason — a fontsinuse.com miss returns HTTP 200 with "No Uses
              found" AND 47 unrelated popular uses underneath, so the miss case
              is a page that still looks full. It can only ever be offered as a
              search. */}
          <p className="fdx-fiu-note">
            Until then, real-world usage lives off-site and we do not host it —{' '}
            <a
              className="fdx-fiu"
              href={search}
              target="_blank"
              rel="noopener noreferrer nofollow"
            >
              search fontsinuse.com for {font.family}<span aria-hidden="true"> ↗</span>
              <span className="sr-only"> (opens in a new tab)</span>
            </a>
            . It is a search, so a newer or less-used family may return nothing.
          </p>
        </div>
      )}
    </div>
  )
}
