// THE PHONE BAR IN THE SERVED SHELL. The real bar (src/components/nav/PhoneTabBar.jsx)
// is drawn by JavaScript, which on a slow phone arrives seconds after the header
// shell paints. So every prerendered route carries a static, inert copy of it:
// the same element, classes, tabs and order, with the route's active tab already
// set. PhoneTabBar adopts this `#boot-tabs` node and React replaces its contents
// in one commit, so the bar neither appears late nor flashes when it takes over.
//
// The tab list comes from src/data/navigation.js (PHONE_TABS), the same list the
// component renders. The glyph markup is the component's, written out here
// because this script cannot import JSX; tests/unit/phone-bar-shell.test.js
// should keep the two in step.
//
// The sheet's `has-tabbar` flag is set by an inline line on phones only, so the
// page reserves the bar's height from the first paint and nothing shifts when
// the component takes over. A `?view=full` page draws no nav and no bar, so the
// same line takes the flag and the static bar back off there.
import { PHONE_TABS, resolveNavOwner } from '../src/data/navigation.js'

const svg = (inner) => `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`

const GLYPHS = {
  create: svg('<path d="M12 3a9 9 0 1 0 0 18c1.1 0 1.8-.9 1.8-1.9 0-.5-.2-.9-.5-1.3-.3-.3-.5-.8-.5-1.2 0-1 .8-1.8 1.8-1.8H17a4 4 0 0 0 4-4C21 6.6 17 3 12 3Z"/><circle cx="7.6" cy="11.4" r="1" fill="currentColor" stroke="none"/><circle cx="9.6" cy="7.4" r="1" fill="currentColor" stroke="none"/><circle cx="14.4" cy="7.4" r="1" fill="currentColor" stroke="none"/>'),
  discover: svg('<circle cx="12" cy="12" r="9"/><path d="m15.6 8.4-2.2 5-5 2.2 2.2-5 5-2.2Z"/>'),
  dashboard: svg('<path d="M3.5 8v10a1.5 1.5 0 0 0 1.5 1.5h12.5"/><path d="M7 15.5V5.5A1.5 1.5 0 0 1 8.5 4h3.3l2 2.2H19a1.5 1.5 0 0 1 1.5 1.5V15.5A1.5 1.5 0 0 1 19 17H8.5A1.5 1.5 0 0 1 7 15.5Z"/>'),
  menu: svg('<circle cx="12" cy="8.5" r="3.5"/><path d="M5 20c.8-3.6 3.5-5.5 7-5.5s6.2 1.9 7 5.5"/>'),
}

// Routes that draw no PillNav (src/App.jsx returns early for them), so they get
// no bar and no `has-tabbar` flag. App.jsx keeps the same list (NO_BAR_PATHS);
// tests/unit/phone-bar-shell.test.js pins the two together.
export const NO_BAR_ROUTES = ['/login', '/onboarding']
const NO_BAR_RE = NO_BAR_ROUTES.map((r) => r.slice(1)).join('|')

export function phoneBarShell(route) {
  if (NO_BAR_ROUTES.includes(String(route).toLowerCase().replace(/\/+$/, ''))) return ''
  const owner = resolveNavOwner(route)?.id
  const tabs = PHONE_TABS.map((t) => {
    const on = owner === t.id
    return `<a class="pnav-tab${on ? ' is-current' : ''}" href="${t.to}"${on ? ' aria-current="page"' : ''}>${GLYPHS[t.id]}<span>${t.label}</span></a>`
  }).join('')
  const menu = `<button type="button" class="pnav-tab pnav-tab--menu" tabindex="-1">${GLYPHS.menu}<span>You</span></button>`
  return `<nav class="pnav-tabs" id="boot-tabs" aria-label="App sections" aria-hidden="true" inert>${tabs}${menu}</nav>
<script>if(!/^\\/(${NO_BAR_RE})\\/?$/i.test(location.pathname)&&matchMedia('(max-width:767px)').matches)document.documentElement.classList.add('has-tabbar');if(/[?&]view=full(&|$)/.test(location.search)||/^\\/(${NO_BAR_RE})\\/?$/i.test(location.pathname)){document.documentElement.classList.remove('has-tabbar');var b=document.getElementById('boot-tabs');if(b)b.remove()}</script>
`
}

export function applyPhoneBar(html, route) {
  if (!html.includes('</body>')) throw new Error(`phone bar: no </body> in the shell for ${route}`)
  return html.replace('</body>', () => `${phoneBarShell(route)}</body>`)
}
