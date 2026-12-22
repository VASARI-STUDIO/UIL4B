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

// First-response words where the route table has none that fit: the headings the
// pages open with. A reset link is not known to be spent before the app loads, so
// its shell does not say so. The running app still sets its own tab title.
const OWN = {
  '/checkout/return': { title: 'Confirming your checkout | UI L4B' },
  '/onboarding': { title: 'Start with your brand colour | UI L4B' },
  '/reset-password': {
    title: 'Reset password | UI L4B',
    description: 'Reset links work once and expire after a short time. Ask for a new one and we’ll email it to you.',
  },
}

export const privateShellMeta = (route) => ({
  title: PAGE_TITLES[route],
  description: PAGE_DESCRIPTIONS[route] || DEFAULT_DESCRIPTION,
  ...OWN[route],
})
