import MenuSelect from '../tool/MenuSelect'
import { useMemo, useId } from 'react'
import { canonicalUrl } from '../../utils/canonicalUrl'
import { schemaMissing } from '../../utils/schemaGaps'
import { DRAFT_KEYS, useStoredFields } from '../../utils/keptValues'

// Structured-data (JSON-LD) generator. Pick a schema type, fill the fields, and
// get copy-ready <script type="application/ld+json"> markup. Client-side only.

const TYPES = [
  { id: 'WebSite', label: 'Website' },
  { id: 'Organization', label: 'Organisation' },
  { id: 'LocalBusiness', label: 'Local business' },
  { id: 'Article', label: 'Article' },
  { id: 'FAQPage', label: 'FAQ page' },
]

// Recursively drop empty strings / null / undefined and any object/array that
// ends up empty, so the output only contains fields the user actually filled.
function clean(value) {
  if (Array.isArray(value)) {
    const arr = value.map(clean).filter(v => v !== undefined)
    return arr.length ? arr : undefined
  }
  if (value && typeof value === 'object') {
    const out = {}
    for (const [k, v] of Object.entries(value)) {
      const c = clean(v)
      if (c !== undefined) out[k] = c
    }
    // Keep objects that carry real data beyond just @type/@context.
    const meaningful = Object.keys(out).filter(k => k !== '@type' && k !== '@context')
    return meaningful.length ? out : undefined
  }
  if (typeof value === 'string') {
    const t = value.trim()
    return t ? t : undefined
  }
  return value
}

function buildSchema(type, f, faqs) {
  const base = { '@context': 'https://schema.org', '@type': type }
  let obj
  switch (type) {
    case 'WebSite':
      obj = { ...base, name: f.name, url: f.url }
      break
    case 'Organization':
      obj = { ...base, name: f.name, url: f.url, logo: f.logo }
      break
    case 'LocalBusiness':
      obj = {
        ...base, name: f.name, url: f.url, telephone: f.telephone,
        address: { '@type': 'PostalAddress', streetAddress: f.streetAddress, addressLocality: f.addressLocality, addressRegion: f.addressRegion, postalCode: f.postalCode },
      }
      break
    case 'Article':
      obj = {
        ...base, headline: f.name, image: f.image, datePublished: f.datePublished,
        author: f.author ? { '@type': 'Person', name: f.author } : undefined,
      }
      break
    case 'FAQPage':
      obj = {
        ...base,
        mainEntity: faqs
          .filter(x => x.q.trim() && x.a.trim())
          .map(x => ({ '@type': 'Question', name: x.q.trim(), acceptedAnswer: { '@type': 'Answer', text: x.a.trim() } })),
      }
      // FAQ needs its mainEntity preserved even though clean() would keep it.
      return obj.mainEntity.length ? obj : base
    default:
      obj = base
  }
  return { '@context': 'https://schema.org', '@type': type, ...(clean(obj) || {}) }
}

// Module-level so the input keeps focus across keystrokes (a component defined
// inside render would remount on every change).
function Field({ label, value, onChange, placeholder, inputType = 'text' }) {
  return (
    <label className="seo-field">
      <span className="seo-field-label">{label}</span>
      <input type={inputType} value={value} onChange={onChange} placeholder={placeholder} />
    </label>
  )
}

// An address field. The error sits outside the label so it describes the input instead of
// becoming part of its name.
function UrlField({ label, value, onChange, placeholder }) {
  const id = useId()
  const { error } = canonicalUrl(value)
  return (
    <div className="seo-field">
      <label className="seo-field-label" htmlFor={id}>{label}</label>
      <input
        id={id} type="text" inputMode="url" value={value} onChange={onChange} placeholder={placeholder}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : undefined}
      />
      {error && <p className="seo-field-error seo-tone--err" id={`${id}-error`}>{error} It is left out of the code until then.</p>}
    </div>
  )
}

export default function SchemaGenerator({ onCopy, toast }) {
  const [{ type, f, faqs }, setField, setDraft] = useStoredFields(DRAFT_KEYS.seoSchema, {
    type: 'WebSite',
    f: {
      name: '', url: '', logo: '', telephone: '',
      streetAddress: '', addressLocality: '', addressRegion: '', postalCode: '',
      author: '', datePublished: '', image: '',
    },
    faqs: [{ q: '', a: '' }],
  }, { session: true, accept: d => TYPES.some(t => t.id === d?.type) && !!d.f && Array.isArray(d.faqs) && d.faqs.length > 0 })
  const setType = value => setField('type', value)
  const setF = update => setDraft(d => ({ ...d, f: update(d.f) }))
  const setFaqs = update => setDraft(d => ({ ...d, faqs: update(d.faqs) }))

  const set = (key) => (e) => setF(prev => ({ ...prev, [key]: e.target.value }))

  const json = useMemo(() => {
    // Only a full web address goes into the copied code.
    const clean = (v) => canonicalUrl(v).url
    const obj = buildSchema(type, { ...f, url: clean(f.url), logo: clean(f.logo), image: clean(f.image) }, faqs)
    return `<script type="application/ld+json">\n${JSON.stringify(obj, null, 2).replace(/</g, '\\u003c')}\n</script>`
  }, [type, f, faqs])

  const copy = async () => {
    if (onCopy) return onCopy(json)
    try {
      await navigator.clipboard.writeText(json)
      toast?.('JSON-LD copied')
    } catch {
      toast?.('Failed to copy', 'error')
    }
  }

  const missing = schemaMissing(type, { ...f, url: canonicalUrl(f.url).url }, faqs)

  return (
    <div className="seo-grid">
      <div className="seo-inputs">
        <label className="seo-field">
          <span className="seo-field-label">Schema type</span>
          <MenuSelect label="Schema type" value={type} onChange={nextValue => setType(nextValue)}>
            {TYPES.map(tp => <option key={tp.id} value={tp.id}>{tp.label}</option>)}
          </MenuSelect>
        </label>

        {type === 'WebSite' && (
          <>
            <Field label="Site name" value={f.name} onChange={set('name')} placeholder="UI L4B" />
            <UrlField label="URL" value={f.url} onChange={set('url')} placeholder="https://uil4b.com" />
          </>
        )}

        {type === 'Organization' && (
          <>
            <Field label="Organisation name" value={f.name} onChange={set('name')} placeholder="UI L4B" />
            <UrlField label="URL" value={f.url} onChange={set('url')} placeholder="https://uil4b.com" />
            <UrlField label="Logo URL" value={f.logo} onChange={set('logo')} placeholder="https://uil4b.com/logo.png" />
          </>
        )}

        {type === 'LocalBusiness' && (
          <>
            <Field label="Business name" value={f.name} onChange={set('name')} placeholder="Your business name" />
            <UrlField label="URL" value={f.url} onChange={set('url')} placeholder="https://example.com" />
            <Field label="Telephone" value={f.telephone} onChange={set('telephone')} placeholder="+61 2 1234 5678" />
            <Field label="Street address" value={f.streetAddress} onChange={set('streetAddress')} placeholder="123 King St" />
            <Field label="Suburb / city" value={f.addressLocality} onChange={set('addressLocality')} placeholder="Sydney" />
            <Field label="State / region" value={f.addressRegion} onChange={set('addressRegion')} placeholder="NSW" />
            <Field label="Postcode" value={f.postalCode} onChange={set('postalCode')} placeholder="2000" />
          </>
        )}

        {type === 'Article' && (
          <>
            <Field label="Headline" value={f.name} onChange={set('name')} placeholder="How to pick a brand palette" />
            <Field label="Author" value={f.author} onChange={set('author')} placeholder="Author name" />
            <Field label="Date published" value={f.datePublished} onChange={set('datePublished')} inputType="date" />
            <UrlField label="Image URL" value={f.image} onChange={set('image')} placeholder="https://…/cover.jpg" />
          </>
        )}

        {type === 'FAQPage' && (
          <div className="seo-faqs">
            {faqs.map((qa, i) => (
              <div key={i} className="seo-faq">
                <div className="seo-faq-head">
                  <span className="seo-field-label">Question {i + 1}</span>
                  {faqs.length > 1 && (
                    <button type="button" className="seo-faq-del" onClick={() => setFaqs(prev => prev.filter((_, idx) => idx !== i))} aria-label={`Remove question ${i + 1}`}>
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>
                    </button>
                  )}
                </div>
                <input type="text" value={qa.q} placeholder="Question" onChange={e => setFaqs(prev => prev.map((x, idx) => idx === i ? { ...x, q: e.target.value } : x))} />
                <textarea rows={2} value={qa.a} placeholder="Answer" onChange={e => setFaqs(prev => prev.map((x, idx) => idx === i ? { ...x, a: e.target.value } : x))} />
              </div>
            ))}
            <button type="button" className="seo-btn" onClick={() => setFaqs(prev => [...prev, { q: '', a: '' }])}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" /></svg>
              Add question
            </button>
          </div>
        )}
      </div>

      <div className="seo-preview-col">
        <div className="seo-tags seo-tags--flush">
          <div className="seo-tags-head">
            <h2 className="seo-checklist-h seo-checklist-h--flush">JSON-LD</h2>
            <button type="button" className="seo-btn seo-btn--primary" onClick={copy} disabled={!!missing} aria-describedby={missing ? 'seo-schema-missing' : undefined}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <rect x="9" y="9" width="13" height="13" rx="2" /><path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1" />
              </svg>
              Copy
            </button>
          </div>
          {missing && <p className="seo-tags-note" id="seo-schema-missing" role="status">{missing}</p>}
          <p className="seo-tags-note">Paste into your page&rsquo;s <code>&lt;head&gt;</code>. Validate with Google&rsquo;s Rich Results Test.</p>
          <pre className="seo-tags-code">{json}</pre>
        </div>
      </div>
    </div>
  )
}
