// The private pages that get a shell of their own.
//
// They used to be served the 404 shell, so a shared or saved link to any of
// them read "Page not found" before the app loaded. Each shell here carries the
// page's own title and description (the same ones the running app sets) and the
// noindex robots value routeMeta.js gives it, so they stay out of search.
// vercel.json rewrites each route to its file (scripts/sync-vercel-rewrites.mjs).
import { DEFAULT_DESCRIPTION, PAGE_DESCRIPTIONS, PAGE_TITLES } from '../src/data/routeMetaGated.js'

export const PRIVATE_SHELL_ROUTES = Object.freeze([
  '/checkout', '/checkout/return', '/login', '/onboarding', '/projects', '/reset-password', '/settings',
])

/** `/checkout/return` and `/onboarding` have no title of their own; the app shows the site's. */
export const privateShellMeta = (route) => ({
  title: PAGE_TITLES[route] || 'Design Toolkit | UI L4B',
  description: PAGE_DESCRIPTIONS[route] || DEFAULT_DESCRIPTION,
})
