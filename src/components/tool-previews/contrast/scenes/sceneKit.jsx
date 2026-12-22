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
// With Show parts on, an element whose job the pair fails carries `data-fail="on"`, and each
// `data-group` that holds one carries `data-gfail="on"` and gets ONE outline (see the stylesheet).
// Groups never nest, and no text label is painted on the page: the footer chips say what fails.
import { useEffect, useRef } from 'react'
import { JOBS, fails } from '../dialogChecks.js'
import { ratioLabel } from '../checks.js'

/** One page's root: the pair as two custom properties, the verdict as the one image label. */
export function Page({ scene, name, what, fg, bg, ratio, theme, narrow, chrome, accent, children }) {
  const ref = useRef(null)
  // A group is outlined when any part inside it (or the group itself) is marked as failing.
  useEffect(() => {
    ref.current?.querySelectorAll('[data-group]').forEach((g) => {
      if (g.hasAttribute('data-fail') || g.querySelector('[data-fail]')) g.setAttribute('data-gfail', 'on')
      else g.removeAttribute('data-gfail')
    })
  })
  const bad = Object.values(JOBS).filter((j) => fails(j, ratio)).map((j) => j.name.toLowerCase())
  const verdict = bad.length ? `${bad.join(' and ')} fail at ${ratioLabel(ratio)}.` : `Every part passes at ${ratioLabel(ratio)}.`
  const style = { '--pair-fg': fg, '--pair-bg': bg, '--accent': accent, '--ctd-c-err': chrome.err, '--ctd-c-ok': chrome.ok }
  return (
    <div
      ref={ref}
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
