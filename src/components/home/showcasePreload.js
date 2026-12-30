// Warms one showcase page: resolves true once its file is in the browser's cache,
// false if it failed to load.
//
// The visible image is then served from cache. `image` is `{ webp }`, as showcaseImage() returns, with
// `srcSet` and `sizes` when there is more than one file to choose from.

// The set holds each element until it settles, so a load in flight is never collected.
const pending = new Set()

export function preloadPage(image) {
  return new Promise((resolve) => {
    const img = new Image()
    pending.add(img)
    img.onload = () => {
      pending.delete(img)
      resolve(true)
    }
    img.onerror = () => {
      pending.delete(img)
      resolve(false)
    }
    // The same choice of file as the page's own image, so the one that is warmed is the one that is shown.
    if (image.srcSet) {
      img.sizes = image.sizes
      img.srcset = image.srcSet
    }
    img.src = image.webp
  })
}
