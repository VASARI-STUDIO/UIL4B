// The phone sales page is its own chunk: a wide screen never asks for it. The
// loaded component is kept here, so a page that waited for the chunk before
// mounting (main.jsx) draws it on its first render.

let loaded = null

export const loadedPhoneHome = () => loaded

export const loadPhoneHome = () => import('./PhoneHome').then((module) => {
  // A failed download that started a reload resolves to nothing.
  loaded = module?.default || null
  return loaded
})
