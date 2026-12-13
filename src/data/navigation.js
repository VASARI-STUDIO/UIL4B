// The header's destinations, in the order every page draws them, and the one
// function that says which of them owns the current route.
//
// Both the wide header and its compact (768 to 1099) form read this list, so a
// label, an order or a route cannot differ between pages. Menus (`menu: true`)
// are the mega menus in toolTree.js, keyed by `id`. The visible label for the
// tools area is "Tools"; its id stays `create`, as do the /create/* routes.

export const NAV_DESTINATIONS = [
  { id: 'create', label: 'Tools', to: '/tools', menu: true },
  { id: 'discover', label: 'Discover', to: '/discover', menu: true },
  { id: 'learn', label: 'Learn', to: '/learn', menu: true },
  { id: 'plans', label: 'Plans', to: '/plans', menu: false },
]

// The right-hand cluster's own destination.
export const DASHBOARD_DESTINATION = { id: 'dashboard', label: 'Dashboard', to: '/projects' }

// The phone bottom bar's links, in its order (a Menu button follows them). The
// component and the prerendered shell both read this one list.
export const PHONE_TABS = [
  NAV_DESTINATIONS.find((d) => d.id === 'create'),
  NAV_DESTINATIONS.find((d) => d.id === 'discover'),
  DASHBOARD_DESTINATION,
]

// Below this width the last of the left items fold into "More".
export const NAV_FOLDED_IDS = ['learn', 'plans']

function clean(pathname) {
  const p = (pathname || '/').toLowerCase().replace(/\/+$/, '')
  return p || '/'
}

const under = (p, base) => p === base || p.startsWith(`${base}/`)

// Which destination owns a route, and whether the route is that destination's
// own page (`aria-current="page"`) or one of its descendants
// (`aria-current="location"`). Home, legal pages, onboarding and unknown routes
// own nothing: Dashboard is never lit just because a person is signed in.
// `settings` belongs to the account control, not to a link.
export function resolveNavOwner(pathname) {
  const p = clean(pathname)
  const own = (id, to) => ({ id, current: p === to ? 'page' : 'location' })
  if (p === '/tools' || p === '/create') return { id: 'create', current: 'page' }
  if (under(p, '/create')) return own('create', '/create')
  if (under(p, '/discover')) return own('discover', '/discover')
  if (under(p, '/community')) return own('discover', '/community')
  if (under(p, '/learn')) return own('learn', '/learn')
  if (p === '/info') return { id: 'learn', current: 'page' }
  if (under(p, '/plans') || under(p, '/pricing')) return own('plans', '/plans')
  if (under(p, '/checkout')) return { id: 'plans', current: 'location' }
  if (under(p, '/projects') || under(p, '/dashboard')) return own('dashboard', '/projects')
  if (under(p, '/settings')) return own('account', '/settings')
  return null
}
