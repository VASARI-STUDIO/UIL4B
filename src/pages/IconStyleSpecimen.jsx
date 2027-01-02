import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'
import { useSubscription } from '../contexts/SubscriptionContext'
import { useProModal } from '../contexts/ProModalContext'
import ExportProTag from '../components/ExportProTag'
import { viewerTier } from '../data/iconPackTiers'
import { packCredit } from '../data/iconPackCredits'
import { parseIconRef } from '../data/iconGroups'
import { glyphFor, loadGroupGlyphs } from '../utils/iconGroupGlyphs'
import { groupIconDataUri } from '../utils/iconGroupSvg'
import { saveBlobAs } from '../utils/saveBlobAs'
import { specimenSheetPngBlob } from '../utils/specimenSheetPng'
import { sheetFileName, specimenSheetSvg, splitStyle, styleVariants, variantPlan } from '../utils/iconStyleVariants'
import '../styles/pages/icon-style-specimen.css'
import { holdPageTitle } from '../utils/pageTitle'

// One icon in every style and pack that draws it (/create/icons/:name/styles).
// The variants come from the suffix rules in utils/iconStyleVariants.js; each is
// asked of Iconify and the ones that answer are shown. The SVG sheet is free;
// the PNG sheet is a Pro export.

const creditLine = (pack) => {
  const c = packCredit(pack)
  return c ? `${c.name} by ${c.author}, ${c.licenceName}` : pack
}

function useVariants(ref, tier, resolving) {
  const [state, setState] = useState({ key: '', variants: [], failed: false })
  const [attempt, setAttempt] = useState(0)
  const key = `${ref}|${tier}|${attempt}`
  useEffect(() => {
    if (resolving || !ref) return undefined
    let live = true
    const candidates = styleVariants(ref, { tier })
    loadGroupGlyphs(variantPlan(candidates)).then((ok) => {
      if (!live) return
      setState({ key, variants: candidates.filter((v) => glyphFor(v.ref)), failed: !ok })
    })
    return () => { live = false }
  }, [ref, tier, resolving, key])
  const settled = state.key === key
  return { variants: settled ? state.variants : [], loading: resolving || !settled, failed: settled && state.failed, retry: () => setAttempt((n) => n + 1) }
}

const DownloadGlyph = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 4v11M7 11l5 5 5-5M5 20h14" /></svg>
)

// Nothing draws this name: say so, and search the library from here.
function NoSuchIcon({ base }) {
  const navigate = useNavigate()
  const search = (e) => {
    e.preventDefault()
    const q = new FormData(e.currentTarget).get('q').trim()
    navigate(q ? `/create/icons?${new URLSearchParams({ q })}` : '/create/icons')
  }
  return (
    <>
      <div role="status">
        <h1 className="iss-title">No icon called “{base}”</h1>
        <p className="iss-meta">Check the spelling, or search for what it shows, such as “heart” or “arrow”.</p>
      </div>
      <form className="iss-search" role="search" onSubmit={search}>
        <input className="iss-search-input" name="q" type="search" aria-label="Search icons" placeholder="Search icons" autoComplete="off" enterKeyHint="search" />
        <button type="submit" className="iss-btn iss-btn--main">Search</button>
      </form>
    </>
  )
}

export default function IconStyleSpecimen() {
  const { name: param = '' } = useParams()
  // The library links with a full ref (`lucide:a-arrow-down`). A bare name (`a-arrow-down`) is read as Lucide's,
  // the default pack; the other packs are still asked for the same base name.
  const ref = !param ? '' : param.includes(':') ? param : `lucide:${param}`
  const { user, loading: authLoading } = useAuth()
  const { isPro } = useSubscription()
  const { openProModal } = useProModal()
  const tier = viewerTier({ user, isPro, resolving: authLoading })
  const { variants, loading, failed, retry } = useVariants(ref, tier, authLoading)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')

  const { pack, name } = parseIconRef(ref)
  const base = ref ? splitStyle(pack, name).base : ''

  const sheet = useCallback(() => {
    const items = variants.map((v) => ({ glyph: glyphFor(v.ref), packLabel: v.packLabel, styleLabel: v.styleLabel, name: v.name }))
    const credits = [...new Set(variants.map((v) => v.pack))].map(creditLine)
    return specimenSheetSvg(items, { title: base, credits })
  }, [variants, base])

  const downloadSvg = () => {
    setProblem('')
    saveBlobAs(new Blob([sheet()], { type: 'image/svg+xml' }), sheetFileName(ref, 'svg'), { tool: 'icons' })
  }
  const downloadPng = async () => {
    if (!isPro) {
      openProModal({
        gate: 'icon-style-sheet-png',
        title: 'Download the style sheet as a PNG',
        subtitle: 'Pro exports the whole specimen sheet as a PNG. The SVG sheet stays free.',
      })
      return
    }
    setBusy(true)
    setProblem('')
    try {
      saveBlobAs(await specimenSheetPngBlob(sheet()), sheetFileName(ref, 'png'), { tool: 'icons' })
    } catch {
      setProblem('The PNG sheet could not be made. Try the SVG sheet, or try again.')
    } finally {
      setBusy(false)
    }
  }

  const ready = !loading && variants.length > 0
  // The tab says what is on screen: no icon by this name is not a sheet of styles.
  const none = !loading && !!ref && !variants.length && !failed
  useEffect(() => {
    if (!base) return undefined
    return holdPageTitle(none ? 'Icon not found | UI L4B' : `${base} in every style | UI L4B`)
  }, [base, none])
  const packs = useMemo(() => [...new Set(variants.map((v) => v.pack))], [variants])

  return (
    <div className="iss-page">
      <div className="iss-head">
        <Link className="iss-back" to="/create/icons">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 18l-6-6 6-6" /></svg>
          Icon Library
        </Link>
        {none ? <NoSuchIcon base={base} /> : <>
        <h1 className="iss-title">{base || 'Icon styles'}</h1>
        <p className="iss-meta">
          {ref ? `${ready ? `${variants.length} variants` : 'Every style'} across ${ready ? `${packs.length} ${packs.length === 1 ? 'pack' : 'packs'}` : 'the packs that draw it'}` : 'Open an icon from the library to see it in every style.'}
        </p>
        </>}
      </div>

      {ref && !none && (
        <div className="iss-toolbar" role="toolbar" aria-label="Sheet export">
          <button type="button" className="iss-btn" onClick={downloadSvg} disabled={!ready} aria-label="Download SVG sheet">
            <DownloadGlyph />
            <span className="iss-label"><span className="iss-long">Download </span>SVG<span className="iss-long"> sheet</span></span>
          </button>
          <button type="button" className="iss-btn" onClick={downloadPng} disabled={!ready || busy} aria-label={isPro ? 'Download PNG sheet' : 'Download PNG sheet, Pro'}>
            <DownloadGlyph />
            <span className="iss-label"><span className="iss-long">Download </span>PNG<span className="iss-long"> sheet</span></span>
            {!isPro && <ExportProTag className="iss-pro" />}
          </button>
        </div>
      )}

      {problem && <p className="iss-note" role="alert">{problem}</p>}
      {failed && (
        <div className="iss-error" role="alert">
          <h2 className="iss-error-h">Some styles of {base || 'this icon'} did not load</h2>
          <p className="iss-error-p">Check your connection, then try again. Any styles that did load are shown below.</p>
          <div className="iss-actions">
            <button type="button" className="iss-btn iss-btn--retry" onClick={retry}>Try again</button>
            <Link className="iss-link" to="/create/icons">Back to Icon Library</Link>
          </div>
        </div>
      )}

      {ref && !none && (
        <ul className="iss-grid" aria-busy={loading} aria-label={`${base} in every style`}>
          {loading && Array.from({ length: 8 }, (_, i) => (
            <li key={i} className="iss-card iss-card--wait" aria-hidden="true"><span className="iss-wait" /></li>
          ))}
          {!loading && variants.map((v) => (
            <li key={v.ref} className="iss-card" data-ref={v.ref} data-current={v.current || undefined}>
              <span className="iss-preview">
                <img className="iss-glyph" src={groupIconDataUri(glyphFor(v.ref), {})} width="48" height="48" alt={`${v.name} in ${v.packLabel}`} />
              </span>
              <span className="iss-style">{v.styleLabel}</span>
              <span className="iss-pack">{v.packLabel}</span>
              <code className="iss-name">{v.name}</code>
            </li>
          ))}
        </ul>
      )}

      {ready && (
        <section className="iss-credits" aria-label="Credits">
          <h2 className="iss-credits-h">Credits</h2>
          <ul>
            {packs.map((p) => <li key={p}>{creditLine(p)}</li>)}
          </ul>
        </section>
      )}
    </div>
  )
}
