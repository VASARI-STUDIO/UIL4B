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
import { JOBS, fails } from '../dialogChecks.js'

/** Which legend job each design-spec role is measured as. */
const ROLE_JOB = {
  body: 'body', label: 'body', help: 'body', error: 'body', 'button-label': 'body', figures: 'body', 'alert-text': 'body',
  large: 'large',
  'ui-border': 'ui', focus: 'ui', 'alert-icon': 'ui',
}

/** The attributes for one part: its role (and its job's key), and whether Show parts marks it as failing. */
export const part = (role, ratio, check) => {
  const job = ROLE_JOB[role]
  return {
    'data-role': job === role ? role : `${role} ${job}`,
    'data-fail': check && fails(JOBS[job], ratio) ? 'on' : undefined,
  }
}

/** The families a page uses, as "weight size family" strings for document.fonts.load. */
export const SCENE_FONTS = [
  '500 16px "Ctd Literata"', '600 16px "Ctd Literata"', '400 16px "Ctd Instrument Sans"', '600 16px "Ctd Instrument Sans"',
  '400 16px "Ctd Gloock"', '400 16px "Ctd Hanken Grotesk"', '700 16px "Ctd Hanken Grotesk"',
  '400 16px "Ctd Young Serif"', '400 16px "Ctd Schibsted Grotesk"', '700 16px "Ctd Schibsted Grotesk"',
]


/**
 * The attributes for one part of the plain Text and Form pages. Their legend jobs (dialogChecks.js
 * TEXT_JOBS and FORM_JOBS) are the roles themselves, so `roles` is the data-role string. `jobs` names
 * the jobs the part is measured as, which can differ from its roles (a 24px heading is traced under
 * "text" but only has to reach 3:1).
 */
export const plainPart = (roles, jobs, ratio, check) => ({
  'data-role': roles,
  'data-fail': check && jobs.some((j) => fails(j, ratio)) ? 'on' : undefined,
})
