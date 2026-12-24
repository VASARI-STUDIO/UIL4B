// /learn/help — Help & Getting Started.
//
// A router, not a document. The page asks "What are you here to do?" and lists
// the jobs a visitor arrives with; each job opens one answer with a small
// working picture of the thing itself. From 960px the answer sits in a sticky
// stage beside the list, so the list never moves while you read; below that
// each answer opens under its own row, one at a time.
//
// Every figure and route comes from src/data/helpStart.js, which counts what it
// advertises and is held to the registries by
// tests/unit/help-and-principles-claims.test.js. The pictures are drawn by the
// tools' own functions (src/components/HelpJobDemos.jsx).
//
// ── The anchors are load-bearing ───────────────────────────────────────────
//
// src/data/legacyRoutes.js sends /about → /learn/help#about and
// /faq → /learn/help#faq, and the report form's empty states link to
// /learn/help#contact.
//   #faq      the router section
//   #about    the jobs list
//   #contact  the "Report something broken" answer, which the hash also opens
//
// The "What is not built yet?" job is admin-only: unfinished tools are hidden
// from everyone else, and the answer would promise a list they cannot see.
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useIsAdmin } from '../hooks/useIsAdmin'
import {
  ColourDemo, CostDemo, FilesDemo, IconsDemo, SaveDemo, SoonDemo, TypeDemo,
} from '../components/HelpJobDemos'
import { HELP_ANSWERS, HELP_JOBS, HELP_JOB_HASHES, SOON_TOOLS } from '../data/helpStart'
// The opening line is read by id from the one module every sales surface
// derives its value claim from. positioning-truth.test.js fails if this page
// types the sentence instead.
import { SURFACE_LINE, line } from '../data/positioning'
import SpectrumIcon from '../components/spectrum/SpectrumIcon'
import ReadingNext from '../components/ReadingNext'
import ReadingEnd from '../components/ReadingEnd'
import { LEARN_ARTICLES } from '../data/learnIndex'
import { TOOL_COUNT, numberWord } from '../components/spectrum/spectrumFacts'
import { useLiftSearch } from '../hooks/useLiftSearch'
import searchTextUrl from 'virtual:learn-search-text-url'
import { focusAfterReset } from '../utils/focusAfterReset'
import { helpTerms, searchHelp } from '../utils/helpSearch'
import { snippetAround } from '../utils/learnSearch'
import '../styles/pages/content.css'
import '../styles/pages/help.css'
import '../styles/pages/help-router.css'
import { PAGE_HEADINGS } from '../data/pageHeadings'

const DEMOS = {
  colour: ColourDemo,
  type: TypeDemo,
  icons: IconsDemo,
  files: FilesDemo,
  save: SaveDemo,
  cost: CostDemo,
  soon: SoonDemo,
}

const panelId = (job) => (job.id === 'report' ? 'contact' : `help-${job.id}`)
const buttonId = (job) => `help-job-${job.id}`

/** The job a URL hash points at: a known legacy hash, or a job's own id. */
function jobFromHash(hash, jobs) {
  const key = hash.replace(/^#/, '')
  const id = HELP_JOB_HASHES[key] || key.replace(/^help-/, '')
  return jobs.find((j) => j.id === id)?.id || null
}

/** Every string a job answers with, for the search to look through. */
function jobTexts(job) {
  const more = (job.more || []).flatMap((id) => {
    const item = HELP_ANSWERS.find((a) => a.id === id)
    return item ? [item.q, item.a] : []
  })
  return [job.label, job.heading, job.lede, ...more]
}

function Panel({ job, open }) {
  const Demo = DEMOS[job.id]
  return (
    <div className="hlr-ans" id={panelId(job)} hidden={!open}>
      {job.start && <p className="hlp-start-opens">Opens with {job.start.opensWith}</p>}
      <h2 className="hlr-h2" id={`${panelId(job)}-h`} tabIndex={-1}>{job.heading}</h2>
      <p className="hlr-lede">{job.lede}</p>
      {Demo && <Demo />}
      {(job.more || []).map((id) => {
        const item = HELP_ANSWERS.find((a) => a.id === id)
        return (
          <div className="hlr-more" key={id}>
            <h3>{item.q}</h3>
            <p>{item.a}</p>
          </div>
        )
      })}
      {job.id === 'report' && (
        <p className="hlr-lede">
          To report community content that is illegal or harmful, use the
          Report button on the item, or email{' '}
          <a className="hlp-answer-link" href="mailto:support@uil4b.com?subject=Content%20report">support@uil4b.com</a>{' '}
          with a link to it and why. You do not need an account.
        </p>
      )}
      <Link className={`hlr-btn${job.id === 'colour' ? ' hlr-btn--ink' : ''}`} to={job.to}>{job.cta}</Link>
    </div>
  )
}

/** One search result: a help answer opens in place, the rest are links. */
function Hit({ hit, terms, onChoose }) {
  const { kind, item } = hit
  let title = item.title
  let detail = kind === 'guide' ? `Guide \u00b7 ${item.dek}` : item.dek
  if (kind === 'job') {
    title = item.label
    // The line the word was found in, unless the job's own name already says it.
    const named = terms.some((t) => item.label.toLowerCase().includes(t))
    const snip = named ? null : hit.texts.flatMap((text) => terms.map((t) => snippetAround(text, t))).find(Boolean)
    detail = snip ? <>Help &middot; {snip.before}<b>{snip.match}</b>{snip.after}</> : <>Help &middot; {item.heading}</>
  } else if (hit.snippet) {
    detail = <>Guide &middot; {hit.snippet.before}<b>{hit.snippet.match}</b>{hit.snippet.after}</>
  }
  const body = (
    <>
      <span className="hlr-hit-text">
        <span>{title}</span>
        <span className="hlr-hit-d">{detail}</span>
      </span>
      <span className="hlr-tick" aria-hidden="true"><SpectrumIcon name="arrow-right" size={18} /></span>
    </>
  )
  if (kind === 'job') return <button type="button" className="hlr-job hlr-hit" onClick={() => onChoose(item)}>{body}</button>
  return <Link className="hlr-job hlr-hit" to={kind === 'guide' ? `/learn/${item.slug}` : item.to}>{body}</Link>
}

export default function HelpCentre() {
  // Unfinished tools are hidden from everyone but admins, so the page's
  // "still being built" figure and its job about them are admin-only too.
  const { isAdmin } = useIsAdmin()
  const { hash } = useLocation()
  const jobs = useMemo(() => HELP_JOBS.filter((j) => (!j.adminOnly || isAdmin) && (j.id !== 'soon' || SOON_TOOLS.length > 0)), [isAdmin])

  // The first job starts open. null means the visitor closed it on a narrow
  // screen; a wide screen always shows one answer, so it falls back to the first.
  const [openId, setOpenId] = useState(jobs[0].id)
  // A hash opens its job during render rather than in an effect, so the panel
  // is already visible when the browser scrolls to it.
  const [seenHash, setSeenHash] = useState(null)
  if (hash !== seenHash) {
    setSeenHash(hash)
    const target = jobFromHash(hash, jobs)
    if (target) setOpenId(target)
  }

  const active = jobs.some((j) => j.id === openId) ? openId : null
  const [q, setQ] = useState('')
  const focusJob = useRef(null)
  const query = q.trim().toLowerCase()
  const inputRef = useRef(null)
  useLiftSearch(inputRef, Boolean(query))
  // The guides' prose, fetched on first focus as /learn does. Without it the
  // search still reads titles and summaries.
  const [bodies, setBodies] = useState({})
  const asked = useRef(false)
  const loadBodies = () => {
    if (asked.current) return
    asked.current = true
    fetch(searchTextUrl)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then(setBodies)
      .catch(() => { asked.current = false })
  }
  const found = useMemo(() => (query
    ? searchHelp(query, { jobs: jobs.map((job) => ({ job, texts: jobTexts(job) })), guides: LEARN_ARTICLES, bodies })
    : null
  ), [query, jobs, bodies])

  useEffect(() => {
    const target = jobFromHash(hash, jobs)
    if (target) document.getElementById(panelId(jobs.find((j) => j.id === target)))?.scrollIntoView()
  }, [hash, jobs])

  const press = (id) => {
    setOpenId(active === id ? null : id)
  }

  // Choosing a search result opens its answer and puts focus on the answer's
  // heading, since the result row it came from is gone.
  const choose = (job) => {
    focusJob.current = job
    setQ('')
    setOpenId(job.id)
  }
  useEffect(() => {
    const job = focusJob.current
    if (!job || query) return
    focusJob.current = null
    const h = document.getElementById(`${panelId(job)}-h`)
    h?.focus({ preventScroll: true })
    h?.scrollIntoView({ block: 'start' })
  }, [query, openId])

  return (
    <div className="sec cpg hlp">
      <header className="hlp-hero">
        <h1 className="hlp-h1">
          {PAGE_HEADINGS['/learn/help']}
        </h1>
        {/* Opens on SURFACE_LINE.helpOpening — read by id, never typed. */}
        <p className="hlp-lede">{line(SURFACE_LINE.helpOpening)}</p>
        {/* Counted, not typed. The count is the proof, so it reads as a line
            in the ink and goes to the tools it counts. */}
        <p className="hlp-hint">
          <Link className="hlp-hint-a" to="/tools">{numberWord(TOOL_COUNT, { capital: true })} tools open now</Link>
          {isAdmin && SOON_TOOLS.length > 0 && <> &middot; {SOON_TOOLS.length} still being built</>}
        </p>
      </header>

      <div className="hlf">
        <label className="hlf-label" htmlFor="hlf-q">Search help and guides</label>
        <div className="hlf-in">
          <svg className="hlf-glass" aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg>
          <input
            ref={inputRef}
            id="hlf-q"
            className="hlf-input"
            placeholder="Search help, e.g. export"
            type="search"
            autoComplete="off"
            value={q}
            onFocus={loadBodies}
            onChange={(e) => setQ(e.target.value)}
          />
        </div>
        {/* The way to a person. It opens the feedback form already set to a
            help request, and sits right under the search. */}
        <p className="hlp-contact">
          <span>Can&rsquo;t find what you need?</span>
          <Link className="hlp-contact-link ui-ring" to="/feedback?type=help">Contact support</Link>
        </p>
      </div>

      {found ? (
        <section className="hlr hlr-found" id="faq" aria-labelledby="hlr-q">
          <p className="hlr-rc" id="hlr-q" role="status">
            {!found.hits.length && `Nothing matches \u201c${q.trim()}\u201d. Try a tool name.`}
            {found.hits.length > 0 && (found.closest
              ? `No exact match for \u201c${q.trim()}\u201d. The closest:`
              : `${found.hits.length} ${found.hits.length === 1 ? 'result' : 'results'} for \u201c${q.trim()}\u201d`)}
          </p>
          {!found.hits.length && (
            <button type="button" className="ui-pill ui-pill-out hlr-clear" onClick={(event) => { setQ(''); focusAfterReset(event, { field: '#hlf-q', landing: 'h1' }) }}>Clear search</button>
          )}
          <ul className="hlr-jobs" id="about">
            {found.hits.map((hit) => (
              <li key={hit.article.slug}>
                <Hit hit={hit} terms={helpTerms(query)} onChoose={choose} />
              </li>
            ))}
          </ul>
        </section>
      ) : (
        <section className="hlr" id="faq" aria-labelledby="hlr-q">
          <h2 className="hlr-q" id="hlr-q">What are you here to do?</h2>
          <ul className="hlr-jobs" id="about" aria-labelledby="hlr-q">
            {jobs.map((job) => (
              <li key={job.id}>
                <button
                  type="button"
                  className="hlr-job"
                  id={buttonId(job)}
                  aria-expanded={active === job.id}
                  aria-controls={panelId(job)}
                  onClick={() => press(job.id)}
                >
                  <span>{job.label}</span>
                  <span className="hlr-chev" aria-hidden="true">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M6 9l6 6 6-6" /></svg>
                  </span>
                </button>
                <Panel job={job} open={active === job.id} />
              </li>
            ))}
          </ul>
        </section>
      )}

      <ReadingNext variant="help" label="Learn why the tools work the way they do" slugs={['colour-contrast', 'type-scales', 'typeface-metrics']} />
      <ReadingEnd />
    </div>
  )
}
