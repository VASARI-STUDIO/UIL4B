// The faces the home page's sections draw, served from our own origin
// (public/fonts/home-faces.css and the folders beside it, latin subset, all
// under the SIL Open Font License). A home page view therefore makes no request
// to Google Fonts. The type tools still load other families from Google when a
// visitor picks them (src/utils/googleFonts.js), which is the visitor asking.
export const HOME_FACES_URL = '/fonts/home-faces.css'

let sheet = null

/** Adds the stylesheet once, whoever asks: a second copy makes the browser lay the whole page out again.
 *  Resolves true once its rules are in, false if it never arrives. Each face downloads only when text uses it. */
export function loadHomeFaces() {
  if (typeof document === 'undefined') return Promise.resolve(false)
  sheet ??= new Promise((resolve) => {
    const link = document.createElement('link')
    link.rel = 'stylesheet'
    link.href = HOME_FACES_URL
    link.dataset.homeFaces = ''
    link.onload = () => resolve(true)
    // The next one to ask tries again.
    link.onerror = () => { sheet = null; link.remove(); resolve(false) }
    document.head.appendChild(link)
  })
  return sheet
}
