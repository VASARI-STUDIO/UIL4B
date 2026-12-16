// The faces the home page's sections draw, served from our own origin
// (public/fonts/home-faces.css and the folders beside it, latin subset, all
// under the SIL Open Font License). A home page view therefore makes no request
// to Google Fonts. The type tools still load other families from Google when a
// visitor picks them (src/utils/googleFonts.js), which is the visitor asking.
export const HOME_FACES_URL = '/fonts/home-faces.css'

/** Adds the stylesheet once. Each face downloads only when text uses it. */
export function loadHomeFaces() {
  if (typeof document === 'undefined' || document.querySelector('link[data-home-faces]')) return
  const link = document.createElement('link')
  link.rel = 'stylesheet'
  link.href = HOME_FACES_URL
  link.dataset.homeFaces = ''
  document.head.appendChild(link)
}
