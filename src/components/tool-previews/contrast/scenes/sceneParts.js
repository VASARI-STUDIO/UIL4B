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

/** Which legend job each design-spec role is measured as. */
const ROLE_JOB = {
  body: 'body', label: 'body', help: 'body', error: 'body', 'button-label': 'body', figures: 'body', 'alert-text': 'body',
  large: 'large',
  'ui-border': 'ui', focus: 'ui', 'alert-icon': 'ui',
}

/** The attributes for one part: its role, and its job's key. */
export const part = (role) => {
  const job = ROLE_JOB[role]
  return { 'data-role': job === role ? role : `${role} ${job}` }
}

/** The families a page uses, as "weight size family" strings for document.fonts.load. */
export const SCENE_FONTS = [
  '500 16px "Ctd Literata"', '600 16px "Ctd Literata"', '400 16px "Ctd Instrument Sans"', '600 16px "Ctd Instrument Sans"',
  '400 16px "Ctd Gloock"', '400 16px "Ctd Hanken Grotesk"', '700 16px "Ctd Hanken Grotesk"',
  '400 16px "Ctd Young Serif"', '400 16px "Ctd Schibsted Grotesk"', '700 16px "Ctd Schibsted Grotesk"',
]

/** Starts every family loading; settles once each is in or has failed. */
export const loadSceneFonts = () => Promise.all(SCENE_FONTS.map((f) => Promise.resolve(document.fonts?.load(f)).catch(() => {})))

/** The plain Text and Form pages: their legend jobs (dialogChecks.js) are the roles themselves. */
export const plainPart = (roles) => ({ 'data-role': roles })
