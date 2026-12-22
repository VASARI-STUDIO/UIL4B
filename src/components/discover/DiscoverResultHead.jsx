// The results row that sits between a Discover Library toolbar and its grid.
// Shared by every gallery so the "what am I looking at / how many of them"
// rhythm is identical across the surface. Styles: `drh-` in global.css.
//
// `count` is announced (aria-live="polite") because it is the only feedback a
// filter or search gives when the grid itself is below the fold.
//
// `total` is optional: pass the size of the whole library when the viewer is
// shown only part of it, and the line reads "101 palettes · 3 shown" instead of
// a bare "3 palettes" that disagrees with the rest of the page.
//
// `nounPlural` is for a noun that does not pluralise with an "s" ("brand systems
// in these filters"); it defaults to `${noun}s`.
//
// Leave `count` out and the line is not drawn at all, for a moment when no
// number would be the right one (a Pro library still on its way).
//
// `link` (`{ label, onFollow }`) is a text link at the right end of the count
// line. It takes the line's own height, so it may arrive late and move nothing.

// `quiet` keeps the heading for screen readers and landmark navigation but
// draws only the count line: under a page title and a toolbar, a second large
// heading is a third layer of labelling (audit PLB-L4, GLB-D4).
export default function DiscoverResultHead({ eyebrow, title, count, noun, nounPlural, id, total, quiet = false, link }) {
  const plural = nounPlural || `${noun}s`
  const partial = Number.isFinite(total) && total > count
  return (
    <div className={`drh-head${quiet ? ' drh-head--quiet' : ''}`}>
      <div>
        {eyebrow && !quiet && <span>{eyebrow}</span>}
        <h2 id={id} className={quiet ? 'sr-only' : undefined}>{title}</h2>
      </div>
      {count != null && (
        // One line at every width, where the head itself stacks on a phone.
        <div style={{ display: 'flex', flexDirection: 'row', flex: '1 0 auto', alignSelf: 'stretch', justifyContent: 'space-between', alignItems: 'flex-end', gap: 16 }}>
          <p aria-live="polite" tabIndex={-1}>
            {partial
              ? `${total} ${total === 1 ? noun : plural} · ${count} shown`
              : `${count} ${count === 1 ? noun : plural}`}
          </p>
          {link && (
            <p>
              <a
                href={link.href}
                style={{ color: 'inherit', textDecoration: 'underline', padding: '12px 0' }}
                onClick={(event) => { event.preventDefault(); link.onFollow() }}
              >
                {link.label}
              </a>
            </p>
          )}
        </div>
      )}
    </div>
  )
}
