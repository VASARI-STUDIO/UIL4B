// What the three dialog pages share. Each page is one made-up business painted in ONE ink: every word
// is the pair's foreground on the pair's background (or the two swapped on a filled button), so the
// pair is the only text colour on the page. Brand colour appears only in a mark and one non-text rule.
//
// A page is a picture: no focusable elements. `data-role` names the job an element does, in the
// vocabulary of the design spec (body, large, label, help, error, ui-border, focus, button-label,
// figures, alert-text, alert-icon). The legend has three jobs (body text, large text, UI parts), so a
// role also carries its job's key as a second token: `data-role="label body"`. Pinning a legend chip
// traces every element whose roles include that key.
//
// Show parts outlines them the same way, and no text label is painted on the page: the footer names the kind.
import { JOBS, fails } from '../dialogChecks.js'
import { ratioLabel } from '../checks.js'

/** One page's root: the pair as two custom properties, the verdict as the one image label. */
export function Page({ scene, name, what, fg, bg, ratio, theme, narrow, accent, children }) {
  const bad = Object.values(JOBS).filter((j) => fails(j, ratio)).map((j) => j.name.toLowerCase())
  const verdict = bad.length ? `${bad.join(' and ')} fail at ${ratioLabel(ratio)}.` : `Every part passes at ${ratioLabel(ratio)}.`
  const style = { '--pair-fg': fg, '--pair-bg': bg, '--accent': accent }
  return (
    <div
      className={`ctd-pg ctd-pg--${scene}${narrow ? ' is-narrow' : ''}`}
      style={style}
      role="img"
      aria-label={`${name}, ${what} in your colours, ${theme} theme. ${verdict}`}
    >
      {children}
    </div>
  )
}

/** A stand-in photo: one constant per scene holds the src, so a real photo is a one-line swap later. */
export function Photo({ photo, sizes, alt = '' }) {
  return (
    <img
      src={photo.src}
      srcSet={`${photo.thumb} 320w, ${photo.src} 1536w`}
      sizes={sizes}
      width={1536}
      height={1024}
      alt={alt}
      aria-hidden={alt ? undefined : 'true'}
      decoding="async"
    />
  )
}
