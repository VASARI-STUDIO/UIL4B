// Docs page: a made-up API reference. A top bar, a nav, a prose column with four heading levels and
// a parameter list, and a sticky-style code column. Code is set in mono at the small step. Every
// line carries its step.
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
const TABS = ['Guides', 'API reference', 'Changelog', 'Status']

const SearchIcon = ({ size = 16 }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
    <circle cx="7" cy="7" r="4.75" /><path d="M10.5 10.5L14 14" strokeLinecap="round" />
  </svg>
)

// Parameters: name, type, required, description (a string, or text with a <code> run).
const PARAMS = [
  ['url', 'string', true, <>The HTTPS address Tideline calls. Ports 443 and 8443 only, and it must answer within 10 seconds.</>],
  ['events', 'array of strings', true, <>One or more event names, up to 20, for example <code>shipment.arrived</code>. Use <code>*</code> for all.</>],
  ['description', 'string', false, <>A label for your own records, up to 120 characters. Shown in the dashboard.</>],
  ['enabled', 'boolean', false, <>Defaults to true. Set to false to pause delivery.</>],
]

// Code lines are spans: k = keys and flags, s = strings, p = punctuation.
const k = (t) => <span className="k">{t}</span>
const s = (t) => <span className="s">{t}</span>
const p = (t) => <span className="p">{t}</span>

export default function Docs({ steps, vars, theme, marks, layout }) {
  const { by: j } = resolveJobs(steps, JOBS)
  return (
    <Root vars={vars} theme={theme} marks={marks} layout={layout}
      label="An API reference page from a made-up shipping data service, set on your type scale: a top bar, a nav, four heading levels, a parameter list, a code column with a request and a response, and a pager.">
      <div className="tsd-d">
        <header className="tsd-d-top">
          <div className="tsd-d-topin">
            <span className="tsd-d-wordbox"><i className="tsd-d-mark" aria-hidden="true" /><T s={j.body} as="span" className="tsd-d-word">Tideline</T></span>
            <div className="tsd-d-tabs">
              {TABS.map((t) => <T key={t} s={j.small} as="span" className={t === 'API reference' ? 'is-on' : undefined}>{t}</T>)}
            </div>
            <div className="tsd-d-end">
              <span className="tsd-d-search"><SearchIcon /><T s={j.small} as="span">Search the docs</T><T s={j.small} as="kbd" mono>/</T></span>
              <T s={j.small} as="span" className="tsd-d-dash">Dashboard</T>
              <span className="tsd-d-icon"><SearchIcon size={18} /></span>
              <T s={j.small} as="span" className="tsd-menu">Menu</T>
            </div>
          </div>
        </header>
        <div className="tsd-d-crumbbar">
          <T s={j.small} as="span"><span className="tsd-muted">Webhooks /</span> <b>Endpoints</b></T>
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><path d="M4 6l4 4 4-4" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </div>

        <div className="tsd-d-page">
          <nav className="tsd-d-side">
            {SIDE.map(([group, items]) => (
              <div key={group} className="tsd-d-grp">
                <T s={j.small} as="p" className="tsd-d-gl">{group}</T>
                {items.map((it) => <T key={it} s={j.small} as="span" className={it === 'Endpoints' ? 'tsd-d-link is-on' : 'tsd-d-link'}>{it}</T>)}
              </div>
            ))}
          </nav>

          <main className="tsd-d-prose tsd-d-a">
            <T s={j.small} className="tsd-muted tsd-d-crumb">Reference / Webhooks / Endpoints</T>
            <T s={j.title} as="h1" mark="r" className="tsd-d-title">Webhook endpoints</T>
            <T s={j.body} className="tsd-d-lede">An endpoint is a URL on your server that Tideline calls when something changes. Create one for each environment, and keep its <span className="tsd-d-ln">signing secret</span> out of your repository.</T>
            <div className="tsd-d-endpoint"><T s={j.small} as="span" mono className="tsd-d-method">POST</T><T s={j.body} as="span" mono className="tsd-d-path">/v2/endpoints</T></div>

            <section className="tsd-d-sec">
              <T s={j.h2} as="h2" mark="r">Create an endpoint</T>
              <T s={j.body} mark="r">Send a <code>POST</code> request to <code>/v2/endpoints</code> with the address to call and the events you want. The response includes the signing secret once. Store it straight away, because we can’t show it again.</T>
              <div className="tsd-d-sub">
                <T s={j.h3} as="h3" mark="r">Parameters</T>
                <ul className="tsd-d-params">
                  {PARAMS.map(([n, ty, req, d]) => (
                    <li key={n}>
                      <div className="tsd-d-l1">
                        <T s={j.body} as="span" mono>{n}</T>
                        <T s={j.small} as="span" className="tsd-muted">{ty}</T>
                        {req && <T s={j.small} as="span" className="tsd-d-req">Required</T>}
                      </div>
                      <T s={j.small} className="tsd-d-desc">{d}</T>
                    </li>
                  ))}
                </ul>
              </div>
            </section>
          </main>

          <aside className="tsd-d-codecol">
            <div className="tsd-d-code">
              <div className="tsd-d-tb">
                <T s={j.small} as="span" className="tsd-d-t is-on">cURL</T>
                <T s={j.small} as="span" className="tsd-d-t">Node</T>
                <T s={j.small} as="span" className="tsd-d-t">Python</T>
                <T s={j.small} as="span" className="tsd-d-copy">Copy</T>
              </div>
              <T s={j.small} as="pre" mono className="tsd-d-pre is-scroll">
                {s('curl')} https://api.tideline.example/v2/endpoints {p('\\')}{'\n'}
                {'  '}{k('-H')} {s('"Authorization: Bearer $TIDELINE_KEY"')} {p('\\')}{'\n'}
                {'  '}{k('-d')} url={s('"https://harbour.example/hooks"')} {p('\\')}{'\n'}
                {'  '}{k('-d')} events[]={s('"shipment.arrived"')} {p('\\')}{'\n'}
                {'  '}{k('-d')} events[]={s('"berth.changed"')}
              </T>
            </div>
            <div className="tsd-d-code">
              <div className="tsd-d-tb">
                <T s={j.small} as="span" className="tsd-d-lbl">Response</T>
                <T s={j.small} as="span" mono className="tsd-d-st">201 Created</T>
                <T s={j.small} as="span" className="tsd-d-copy">Copy</T>
              </div>
              <T s={j.small} as="pre" mono className="tsd-d-pre">
                {p('{')}{'\n'}
                {'  '}{k('"id"')}{p(':')} {s('"we_8Kp2Qx"')}{p(',')}{'\n'}
                {'  '}{k('"url"')}{p(':')} {s('"https://harbour.example/hooks"')}{p(',')}{'\n'}
                {'  '}{k('"events"')}{p(':')} {p('[')}{'\n'}
                {'    '}{s('"shipment.arrived"')}{p(',')}{'\n'}
                {'    '}{s('"berth.changed"')}{'\n'}
                {'  '}{p('],')}{'\n'}
                {'  '}{k('"secret"')}{p(':')} {s('"whsec_••••••••"')}{p(',')}{'\n'}
                {'  '}{k('"created"')}{p(':')} {s('"2026-12-09T03:12:44Z"')}{'\n'}
                {p('}')}
              </T>
            </div>
          </aside>

          <div className="tsd-d-prose tsd-d-b">
            <section className="tsd-d-sub">
              <T s={j.h3} as="h3">Returns</T>
              <T s={j.body}>A successful call returns <code>201 Created</code> and the new endpoint. A malformed address returns <code>422</code>, with the field named in the error.</T>
            </section>
            <section className="tsd-d-sub">
              <T s={j.h3} as="h3">Rate limit</T>
              <T s={j.body}>Changes to endpoints are limited to 60 a minute for each key. When you hit the limit, wait the number of seconds in the <code>Retry-After</code> header.</T>
            </section>
            <section className="tsd-d-sec">
              <T s={j.h2} as="h2">Delete an endpoint</T>
              <div className="tsd-d-endpoint"><T s={j.small} as="span" mono className="tsd-d-method">DELETE</T><T s={j.body} as="span" mono className="tsd-d-path">/v2/endpoints/{'{id}'}</T></div>
              <T s={j.body}>Send <code>DELETE /v2/endpoints/{'{id}'}</code>. Deliveries already in flight finish, and nothing new is sent.</T>
            </section>
            <div className="tsd-d-helpful">
              <T s={j.small} as="p" className="tsd-d-w6">Was this page helpful?</T>
              <T s={j.small} as="span" className="tsd-d-pill">Yes</T>
              <T s={j.small} as="span" className="tsd-d-pill">No</T>
            </div>
            <div className="tsd-d-pager">
              <div className="tsd-d-pg"><T s={j.small} as="span" className="tsd-muted">Previous</T><T s={j.body} as="span" className="tsd-d-w6">← Rate limits</T></div>
              <div className="tsd-d-pg is-next"><T s={j.small} as="span" className="tsd-muted">Next</T><T s={j.body} as="span" className="tsd-d-w6">Events →</T></div>
            </div>
          </div>
        </div>
      </div>
    </Root>
  )
}
