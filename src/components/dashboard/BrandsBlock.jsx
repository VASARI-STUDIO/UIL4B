import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useLoginPrompt } from '../../contexts/LoginPromptContext'
import { miniOf } from './OtherProjects'
import useTryAgain from '../../hooks/useTryAgain'

// "Brands": one section under the tool band. Each brand is one row (swatch, the name as a link to the brand, four
// part segments with one plain line, and one outline pill that names the next step, or Export once all four are
// set). The page passes in the New brand control, because its cap refusal and "could not check" states belong to
// the page (Projects.jsx).
//
//   Free     "2 of 3 brands on Free" once there are two or more
//   loading  three reserved rows, so the block does not jump; on a phone holding no brand, the height of `none`
//   failed   one line and Try again; the tools above still work
//   none     one row that says what a brand keeps, with New brand as its action
//   out      one line and Log in
//
// Newest change first, three rows at first; "Show all N" opens the rest. Archived brands stay behind their button.

const FIRST = 3

// The step each missing part asks for, and its noun in "Next: ...".
const STEP = {
  palette: { label: 'Set the palette', noun: 'the palette' },
  'type-scale': { label: 'Set the type scale', noun: 'the type scale' },
  fonts: { label: 'Pick a font pair', noun: 'the font pair' },
  semantic: { label: 'Set status colours', noun: 'the status colours' },
}

function Row({ m, onOpenBrand }) {
  const step = m.nextPart ? STEP[m.nextPart.id] : null
  const line = m.archived
    ? 'Archived'
    : m.nextPart
      ? `${m.done} of ${m.total} parts set. Next: ${step.noun}`
      : `All ${m.total} parts set`
  const colours = (m.colours.length ? m.colours : ['', '', '', '']).slice(0, 4)
  const href = `/projects/${encodeURIComponent(m.id)}`
  return (
    <li className="dc-b" data-brand={m.id}>
      <span className="sw" aria-hidden="true">
        {colours.map((c, i) => <i key={i} className={c ? undefined : 'none'} style={c ? { background: c } : undefined} />)}
      </span>
      <div className="tx">
        <Link className="bn" to={href}>{m.name}</Link>
        <p className="nx">
          {!m.archived && (
            <span className="seg" aria-hidden="true">
              {m.parts.map((p) => <i key={p.id} className={p.done ? 'on' : undefined} />)}
            </span>
          )}
          <span>{line}</span>
        </p>
      </div>
      {!m.archived && (m.nextPart
        ? (
          <Link className="dc-btn2" to={m.nextPart.tool} onClick={() => onOpenBrand?.(m.id)} aria-label={`${step.label} for ${m.name}`}>
            {step.label}
          </Link>
        )
        : <Link className="dc-btn2" to={`${href}/export`} aria-label={`Export ${m.name}`}>Export</Link>)}
    </li>
  )
}

// Whether this browser holds a brand for anyone. Known before the account answers, unlike the list itself.
function brandHere() {
  try { return Object.values(JSON.parse(localStorage.getItem('vs-projects')) || {}).some((list) => list?.length > 0) } catch { return false }
}

function Skeleton({ first }) {
  return (
    <ul className={`dc-bsk${first ? ' one' : ''}`} aria-hidden="true">
      {[0, 1, 2].map((i) => (
        <li key={i} className="dc-b sk">
          <span className="sw" />
          <div className="tx"><i style={{ width: 160 }} /><i style={{ width: 240 }} /></div>
        </li>
      ))}
    </ul>
  )
}

// The failed line. Pressing Try again reads the account again and says so while it waits.
function FailedNote({ refused, onRetry }) {
  const { busy, tries, run } = useTryAgain(onRetry)
  return (
    <div className="dc-note" role="alert">
      <p key={tries}>Your brands didn't load. Tools still work.{refused && ' Signing out and back in usually clears it.'}</p>
      <button type="button" className="dc-btn2" aria-disabled={busy || undefined} onClick={run}>{busy ? 'Trying…' : 'Try again'}</button>
    </div>
  )
}

export default function BrandsBlock({ projects, loading, failed, refused, onRetry, onOpenBrand, meter, newControl, signedOut }) {
  const { openLogin } = useLoginPrompt()
  const [all, setAll] = useState(false)
  const [archivedOpen, setArchivedOpen] = useState(false)
  // On a phone a block with no brand sits above the tools. With none in this browser the account most
  // likely has none, so the wait is spent in that place, and the block keeps it for the visit.
  const [first] = useState(() => loading && !brandHere())
  const minis = projects.map(miniOf)
  const live = minis.filter((m) => !m.archived)
  const archived = minis.filter((m) => m.archived)
  const shown = all ? live : live.slice(0, FIRST)
  const none = !loading && !failed && !signedOut && live.length === 0

  return (
    <section className={`dc-brands${none || first ? ' empty' : ''}`} aria-labelledby="dc-br">
      <div className="hd">
        <h2 id="dc-br">Brands</h2>
        {archived.length > 0 && (
          <button type="button" className="dc-btn2 q" aria-expanded={archivedOpen} aria-controls="dc-arch" onClick={() => setArchivedOpen((v) => !v)}>
            {`Archived (${archived.length})`}
          </button>
        )}
        {!none && newControl}
      </div>
      {meter && <p className="dc-meter">{meter}</p>}
      {loading && <Skeleton first={first} />}
      {!loading && failed && <FailedNote refused={refused} onRetry={onRetry} />}
      {!loading && !failed && signedOut && (
        <div className="dc-note">
          <p>Sign in to keep brands here.</p>
          <button type="button" className="dc-btn2" onClick={() => openLogin()}>Log in</button>
        </div>
      )}
      {none && (
        <ul data-testid="brand-rows">
          <li className="dc-b first">
            <div className="tx">
              <p className="bn">Start your first brand</p>
              <p className="nx"><span>A brand keeps your palette, type scale, font pair and status colours together.</span></p>
            </div>
            {newControl}
          </li>
        </ul>
      )}
      {!loading && !failed && live.length > 0 && (
        <>
          <ul data-testid="brand-rows">{shown.map((m) => <Row key={m.id} m={m} onOpenBrand={onOpenBrand} />)}</ul>
          {live.length > FIRST && (
            <button type="button" className="dc-textbtn" onClick={() => setAll((v) => !v)}>{all ? 'Show fewer' : `Show all ${live.length}`}</button>
          )}
        </>
      )}
      {archived.length > 0 && archivedOpen && (
        <ul id="dc-arch" className="dc-arch" aria-label="Archived brands">{archived.map((m) => <Row key={m.id} m={m} />)}</ul>
      )}
    </section>
  )
}
