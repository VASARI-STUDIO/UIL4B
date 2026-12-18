// The Type Scale dialog's scenes, in rail order. Static imports: nothing the Preview click opens
// sits behind lazy().
import Editorial, { JOBS as EDITORIAL } from './Editorial.jsx'
import Order, { JOBS as ORDER } from './Order.jsx'

export const DIALOG_SCENES = [
  { id: 'editorial', name: 'Editorial article', group: 'Reading', line2: 'Headline to caption, long body', subtitle: 'Fieldwork Quarterly', Scene: Editorial, jobs: EDITORIAL },
  { id: 'order', name: 'Order tracking', group: 'Product', line2: 'Kerbside, a delivery screen', subtitle: 'Kerbside', Scene: Order, jobs: ORDER },
]
