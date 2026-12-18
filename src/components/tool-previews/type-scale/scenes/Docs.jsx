// Docs page: a made-up API reference. Four heading levels close together, code at body size in
// mono, a dense sidebar at the small step and a short parameter table. Every line carries its step.
import { T, Root, resolveJobs } from './common.jsx'

export const JOBS = {
  title: ['Page title', (t) => Math.min(3, t)],
  h2: ['Section', (t) => Math.min(2, t)],
  h3: ['Subsection', (t) => Math.min(1, t)],
  body: ['Body, code', () => 0],
  small: ['Sidebar, table', () => -1],
}

const SIDE = [
  ['Getting started', ['Overview', 'Authentication', 'Rate limits', 'Errors']],
  ['Webhooks', ['Endpoints', 'Events', 'Signatures', 'Retries']],
  ['Resources', ['Shipments', 'Vessels', 'Ports', 'Tide windows']],
]
const PARAMS = [
  ['url', 'string', 'Required. The HTTPS address Tideline calls. Ports 443 and 8443 only.'],
  ['events', 'array', 'Required. One or more event names, up to 20.'],
  ['description', 'string', 'A label for your own records, up to 120 characters.'],
  ['enabled', 'boolean', 'Defaults to true. Set to false to pause delivery.'],
]
const REQUEST = `curl https://api.tideline.example/v2/endpoints \\
  -H "Authorization: Bearer $TIDELINE_KEY" \\
  -d url="https://harbour.example/hooks" \\
  -d events[]="shipment.arrived" \\
  -d events[]="berth.changed"`
const RESPONSE = `{
  "id": "ep_8Kd2mQ",
  "url": "https://harbour.example/hooks",
  "secret": "whsec_4f1c9a",
  "enabled": true
}`

export default function Docs({ steps, vars, theme, marks, layout }) {
  const { by: j } = resolveJobs(steps, JOBS)
  return (
    <Root vars={vars} theme={theme} marks={marks} layout={layout}
      label="An API reference page from a made-up shipping data service, set on your type scale: four heading levels, a dense sidebar, two code blocks and a parameter table.">
      <div className="tsd-dtop">
        <T s={j.body} as="span" className="tsd-dword">Tideline <span className="tsd-badge">Docs</span></T>
        <T s={j.small} as="span" className="tsd-dnav">Guides · Reference · Changelog · Status</T>
      </div>
      <div className="tsd-docs">
        <nav className="tsd-side" aria-hidden="true">
          {SIDE.map(([group, items]) => (
            <div key={group} className="tsd-sg">
              <T s={j.small} as="p" className="tsd-sh">{group}</T>
              <ul>
                {items.map((it) => (
                  <li key={it} className={it === 'Endpoints' ? 'is-on' : undefined}><T s={j.small} as="span">{it}</T></li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
        <div className="tsd-dmain">
          <T s={j.small} className="tsd-crumb">Reference / Webhooks / Endpoints</T>
          <T s={j.title} as="h1" mark="r" className="tsd-dh1">Webhook endpoints</T>
          <T s={j.body} className="tsd-lede">An endpoint is a URL on your server that Tideline calls when something changes. Create one for each environment, and keep its signing secret out of your repository.</T>
          <T s={j.h2} as="h2" mark="r" className="tsd-dh2">Create an endpoint</T>
          <T s={j.body} mark="r">Send a <code>POST</code> request to <code>/v2/endpoints</code> with the address to call and the events you want. The response includes the signing secret once. Store it straight away, because we can’t show it again.</T>
          <T s={j.h3} as="h3" mark="r" className="tsd-dh3">Request</T>
          <T s={j.body} as="pre" mono mark="r" className="tsd-pre">{REQUEST}</T>
          <T s={j.h3} as="h3" className="tsd-dh3">Parameters</T>
          <T s={j.small} as="div" mark="r" className="tsd-ptab">
            <table>
              <thead><tr><th scope="col">Name</th><th scope="col">Type</th><th scope="col">Description</th></tr></thead>
              <tbody>{PARAMS.map(([n, t, d]) => <tr key={n}><td><code>{n}</code></td><td>{t}</td><td>{d}</td></tr>)}</tbody>
            </table>
          </T>
          <T s={j.h3} as="h3" className="tsd-dh3">Response</T>
          <T s={j.body}>A successful call returns <code>201 Created</code> and the new endpoint. A malformed address returns <code>422</code>, with the field named in the error.</T>
          <T s={j.body} as="pre" mono className="tsd-pre">{RESPONSE}</T>
          <T s={j.body} as="h4" className="tsd-dh4">Rate limit</T>
          <T s={j.body}>Changes to endpoints are limited to 60 a minute for each key. When you hit the limit, wait the number of seconds in the <code>Retry-After</code> header.</T>
          <T s={j.h2} as="h2" className="tsd-dh2">Delete an endpoint</T>
          <T s={j.body}>Send <code>DELETE /v2/endpoints/{'{id}'}</code>. Deliveries already in flight finish, and nothing new is sent.</T>
          <T s={j.small} className="tsd-next">Next: Events →</T>
        </div>
      </div>
    </Root>
  )
}
