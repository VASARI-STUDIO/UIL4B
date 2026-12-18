// The Type Scale dialog's scenes, in rail order. Static imports: nothing the Preview click opens
// sits behind lazy().
import Editorial, { JOBS as EDITORIAL } from './Editorial.jsx'
import Docs, { JOBS as DOCS } from './Docs.jsx'
import Order, { JOBS as ORDER } from './Order.jsx'
import Hero, { JOBS as HERO } from './Hero.jsx'

export const DIALOG_SCENES = [
  { id: 'editorial', name: 'Editorial article', group: 'Reading', line2: 'Headline to caption, long body', subtitle: 'Fieldwork Quarterly', Scene: Editorial, jobs: EDITORIAL },
  { id: 'docs', name: 'Docs page', group: 'Reading', line2: 'Four headings, code, a table', subtitle: 'Tideline', Scene: Docs, jobs: DOCS },
  { id: 'order', name: 'Order tracking', group: 'Product', line2: 'Kerbside, a delivery screen', subtitle: 'Kerbside', Scene: Order, jobs: ORDER },
  { id: 'hero', name: 'Landing hero', group: 'Marketing', line2: 'Top steps, opens on Phone', subtitle: 'Bellbird', Scene: Hero, jobs: HERO, openOn: 'phone' },
]
