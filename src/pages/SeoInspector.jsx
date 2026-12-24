import { useState } from 'react'
import { ToolLayout } from '../components/tool/ToolLayout'
import MetaInspector from '../components/seo/MetaInspector'
import SchemaGenerator from '../components/seo/SchemaGenerator'
import ContentAnalyzer from '../components/seo/ContentAnalyzer'
// The `seo-inspector` page stylesheet. Imported here rather than from global.css so
// Vite emits it as this lazy route's own chunk stylesheet — only a visitor who
// opens this page downloads it, and it arrives with the chunk, before paint.
// The stylesheet families this surface needs, split out of the one
// render-blocking global sheet (see src/styles/deferred/). They ride this
// route's own lazy chunk, so they arrive with it and never with the homepage.
import '../styles/deferred/studio.css'
import '../styles/deferred/tool-shell.css'
import '../styles/pages/seo-inspector.css'

// SEO Specialist — a small workspace of client-side SEO tools.
const TABS = [
  { id: 'meta', label: 'Meta & SERP', title: 'Meta & SERP Inspector', desc: 'Preview how your page looks in Google and on social, and get an instant, actionable SEO score. Everything runs in your browser.' },
  { id: 'schema', label: 'Structured data', title: 'Structured Data Generator', desc: 'Generate valid JSON-LD structured data so search engines understand your page. Copy it straight into your <head>.' },
  { id: 'content', label: 'Content analysis', title: 'Content Analyzer', desc: 'Paste your page copy for readability scores, keyword density, and the phrases you repeat most — all in your browser.' },
]

export default function SeoInspector({ onCopy, toast }) {
  const [tab, setTab] = useState('meta')
  const active = TABS.find(tp => tp.id === tab) || TABS[0]

  // Each tool holds its own draft, so a panel that has been opened stays mounted
  // and is hidden rather than removed. One not opened yet is not rendered.
  const [opened, setOpened] = useState(() => new Set(['meta']))
  if (!opened.has(tab)) setOpened(new Set([...opened, tab]))

  // THE TABLIST KEYBOARD CONTRACT, which `role="tablist"` PROMISES.
  //
  // These three carried role=tab/tablist and nothing else: all three sat at
  // tabIndex 0, and ArrowRight from "Meta & SERP" moved nothing (measured
  // 2026-09-11 at 1280 in light — focus stayed on button#seo-tab-meta). A
  // screen reader announces "tab, 1 of 3", so the first thing a keyboard user
  // does is press an arrow key; here that did nothing, and the only way across
  // was Tab — three stops through a strip the pattern says is one stop.
  //
  // The app already answers this twice: TypeScale's `.tsc-view-switch`
  // (handleAudienceKeyDown) and the icon/emoji `.lib-switch` (onTabKeyDown),
  // both a roving tabIndex plus Arrow/Home/End. This is the same answer a
  // third time, wrapping because there are three tabs here rather than two.
  const onTabKeyDown = (event) => {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return
    event.preventDefault()
    const i = TABS.findIndex(tp => tp.id === tab)
    const at = event.key === 'Home' ? 0
      : event.key === 'End' ? TABS.length - 1
        : event.key === 'ArrowLeft' ? (i - 1 + TABS.length) % TABS.length
          : (i + 1) % TABS.length
    setTab(TABS[at].id)
    requestAnimationFrame(() => document.getElementById(`seo-tab-${TABS[at].id}`)?.focus())
  }

  // The shared tool pattern: the selected tool's name is the toolbar label
  // and the page's h1; the three tools are a row of tabs under it.
  return (
    <ToolLayout className="seo-page" title={active.title} titleId="seo-title">
      <div className="seo-tabs-box">
        <div className="seo-tabs" role="tablist" aria-label="SEO tools">
          {TABS.map(tp => (
            <button
              key={tp.id}
              id={`seo-tab-${tp.id}`}
              type="button"
              role="tab"
              aria-selected={tab === tp.id}
              /* Only the SELECTED tab names a panel: a panel that has not been
                 opened is not in the DOM, and an IDREF that resolves to nothing
                 is worse than none. */
              aria-controls={tab === tp.id ? `seo-panel-${tp.id}` : undefined}
              tabIndex={tab === tp.id ? 0 : -1}
              className={`seo-tab${tab === tp.id ? ' is-active' : ''}`}
              onClick={() => setTab(tp.id)}
              onKeyDown={onTabKeyDown}
            >{tp.label}</button>
          ))}
        </div>
      </div>

      <p className="seo-about">{active.desc}</p>

      {TABS.filter(tp => opened.has(tp.id)).map(tp => (
        <div key={tp.id} role="tabpanel" id={`seo-panel-${tp.id}`} aria-labelledby={`seo-tab-${tp.id}`} hidden={tab !== tp.id}>
          {tp.id === 'meta' && <MetaInspector onCopy={onCopy} toast={toast} />}
          {tp.id === 'schema' && <SchemaGenerator onCopy={onCopy} toast={toast} />}
          {tp.id === 'content' && <ContentAnalyzer />}
        </div>
      ))}
    </ToolLayout>
  )
}
