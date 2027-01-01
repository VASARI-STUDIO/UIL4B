import { exportMade } from '../../utils/productEvents'
import { useState, useCallback, useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { Link, useNavigate } from 'react-router-dom'
import useModalDialog from '../../hooks/useModalDialog'
import LibraryCard from '../library/LibraryCard'
import LibraryGrid from '../library/LibraryGrid'
import VerticalPanelTile, { VptGrid } from '../library/VerticalPanelTile'
import { focusAfterRemoval } from '../../utils/focusAfterRemoval'
import GalleryPreviewDialog from '../library/GalleryPreviewDialog'
import { paletteBuilderUrl } from '../../data/paletteGallery'
import { setGradientDraft, resetGradientDraft } from '../../utils/colorHandoff'
import { useProject } from '../../contexts/ProjectContext'
import { useLoginPrompt } from '../../contexts/LoginPromptContext'
import useLikes from '../../hooks/useLikes'
import { PALETTE_LIKES_KEY, flipLike } from '../../utils/likes'

// Colorhunt-style palette gallery — shared by the Discover palettes view and
// the Palette Builder's colour-gallery popup. The rows come from the page that
// renders it: stripes are plain CSS backgrounds, likes are
// account data, and "use" either navigates to the Palette Builder with a
// ?c= hand-off or (when `onPick` is provided, e.g. inside the builder popup)
// applies the colours directly via the callback.
//
// Palettes may carry `kind: 'brand'` (see data/paletteLibrary.js). Those get a
// visible "Brand" badge so a published identity system is never mistaken for
// one of our invented palettes. Brands the Palette Builder gates behind Pro
// (`pro: true`) keep that gate here: the card links to the builder, where the
// existing upgrade path lives, instead of handing the colours straight over.

function HeartGlyph({ filled }) {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill={filled ? 'currentColor' : 'none'} stroke="currentColor"
      strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
    </svg>
  )
}

function EyeGlyph() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  )
}

function ProjectGlyph() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 20h16a1 1 0 0 0 1-1V8a1 1 0 0 0-1-1h-7.5L10 4H4a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1z" />
    </svg>
  )
}

function GradientGlyph() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3" y="3" width="18" height="18" rx="2" /><path d="M3 15 15 3M9 21 21 9" />
    </svg>
  )
}

function CssGlyph() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="m9 17-5-5 5-5M15 7l5 5-5 5" />
    </svg>
  )
}

function HexGlyph() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="9" y="9" width="12" height="12" rx="2" />
      <path d="M5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1" />
    </svg>
  )
}

// The CSS a palette copies as. Named from the palette so the variables mean
// something in the file they are pasted into, rather than --c1…--c5.
function paletteCss(palette) {
  const slug = palette.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'palette'
  const lines = palette.colors.map((hex, i) => `  --${slug}-${(i + 1) * 100}: ${hex.toUpperCase()};`)
  return `/* ${palette.name} — UI L4B Palette Library */\n:root {\n${lines.join('\n')}\n}\n`
}

function CheckGlyph() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="m20 6-11 11-5-5" />
    </svg>
  )
}

function MoreGlyph() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <circle cx="5" cy="12" r="1.8" /><circle cx="12" cy="12" r="1.8" /><circle cx="19" cy="12" r="1.8" />
    </svg>
  )
}

// A phone's card actions: the four buttons the hover layer holds, as a bottom
// sheet. A modal dialog (useModalDialog: focus trap, Escape, scroll lock, focus
// back on the button that opened it); choosing a row closes it and then acts.
function PaletteActionSheet({ palette, onClose, onSave, onGradient, onCss, onHex }) {
  const sheetRef = useModalDialog(onClose)
  const choose = (fn) => () => { onClose(); fn(palette) }
  return createPortal(
    <div className="lib-surface lib-v3 lbry-sheet-layer lbry-sheet-layer--act">
      <div className="lbry-sheet-scrim" onClick={onClose} aria-hidden="true" />
      <div
        ref={sheetRef}
        className="lbry-sheet lbry-sheet--act"
        role="dialog"
        aria-modal="true"
        aria-labelledby="pgal-act-title"
        tabIndex={-1}
      >
        <div className="lbry-act-list">
          <h2 className="lbry-act-title" id="pgal-act-title">{palette.name}</h2>
          <button
            type="button"
            className="lbry-act-row"
            onClick={choose(onSave)}
            aria-label={`Save ${palette.name} to a project`}
          >
            <ProjectGlyph /><span>Project</span>
          </button>
          <Link
            className="lbry-act-row"
            to="/create/gradient"
            onClick={(event) => { event.preventDefault(); choose(onGradient)() }}
            aria-label={`Gradient from ${palette.name}`}
          >
            <GradientGlyph /><span>Gradient</span>
          </Link>
          <button
            type="button"
            className="lbry-act-row"
            onClick={choose(onCss)}
            aria-label={`Copy ${palette.name} as CSS custom properties`}
          >
            <CssGlyph /><span>CSS</span>
          </button>
          <button
            type="button"
            className="lbry-act-row"
            onClick={choose(onHex)}
            aria-label={`Copy all ${palette.colors.length} hex codes from ${palette.name}`}
          >
            <HexGlyph /><span>Hex</span>
          </button>
        </div>
        <button type="button" className="lbry-act-cancel" onClick={onClose}>Close</button>
      </div>
    </div>,
    document.body,
  )
}

// `selectedId` (optional) marks a card as the currently-imported palette: it gets
// a tick badge and its action flips to "Selected", so clicking it again toggles
// the import off (the builder reverts to the pre-import system).
// metaOf and hexChips are the Palette Library card foot as the app file draws
// it ("Warm, 5 colours" beside the name, the hexes as mono chips under it).
// Opt-in, so the Palette Builder gallery popup keeps its compact card.
export default function PaletteGalleryGrid({ toast, onPick, onCompare, selectedId = null, palettes = [], labelledBy, metaOf, hexChips = false, onPreview }) {
  const likes = useLikes(PALETTE_LIKES_KEY)
  const [sheetFor, setSheetFor] = useState(null)
  // The tile whose preview dialog is open, by position in `palettes`.
  const [previewAt, setPreviewAt] = useState(null)
  const closePreview = useCallback(() => {
    focusAfterRemoval(palettes.map((item) => item.id), previewAt)
    setPreviewAt(null)
  }, [palettes, previewAt])
  const previewOpen = previewAt != null
  useEffect(() => {
    if (!previewOpen) return undefined
    onPreview?.(true)
    return () => onPreview?.(false)
  }, [previewOpen, onPreview])
  const closeSheet = useCallback(() => setSheetFor(null), [])
  const navigate = useNavigate()
  const { saveProject, canSaveProjects, projectCountPending, sayProjectKept } = useProject()
  const { requireLogin } = useLoginPrompt()

  // Likes belong to an account: signed out, a press asks to sign in first and
  // the like lands once it succeeds. flipLike reads the stored set again after
  // the wait, because signing in may have merged the account's likes into it.
  const toggleLike = useCallback(async (id) => {
    if (!await requireLogin('like palettes', { free: true, signup: true })) return
    flipLike(PALETTE_LIKES_KEY, id)
  }, [requireLogin])

  const copyHex = useCallback(async (hex) => {
    try {
      await navigator.clipboard.writeText(hex)
      exportMade('copy')
      if (toast) toast(`Copied ${hex}`)
    } catch {
      if (toast) toast('Failed to copy', 'error')
    }
  }, [toast])

  const copyText = useCallback(async (text, label) => {
    try {
      await navigator.clipboard.writeText(text)
      exportMade('copy')
      toast?.(label)
    } catch {
      toast?.('Failed to copy', 'error')
    }
  }, [toast])

  // Stage the palette as the live gradient draft, then navigate. Mirrors
  // openInGradient in PaletteBuilder — including the honest failure when a
  // palette has no two distinct colours to gradient between, and the reset so a
  // failed navigation never leaves a stale draft behind.
  const openInGradient = useCallback((palette) => {
    if (!setGradientDraft(palette.colors)) {
      toast?.('A gradient needs two different colours', 'error')
      return
    }
    try {
      navigate('/create/gradient')
    } catch {
      resetGradientDraft()
      toast?.('Couldn’t open the Gradient Generator. Try again', 'error')
    }
  }, [navigate, toast])

  // Save the palette as a new project, named after it, without leaving the
  // gallery (so the search and scroll position survive). The palette goes in
  // as a patch to the saved copy only: the working design is left alone. The
  // toast offers a link to open the new project. A full free plan, or any other
  // refusal from saveProject, shows as the message saveProject already words.
  const saveNow = useCallback((palette) => {
    try {
      const id = saveProject(palette.name, {
        patch: { palette: { colors: palette.colors, baseColors: palette.colors, base: palette.colors[0] } },
      })
      sayProjectKept(toast, `Saved ${palette.name} to a new project`, 'success', {
        action: { label: 'Open', onAction: () => navigate(`/projects/${id}`) },
      })
    } catch (err) {
      toast?.(err?.message || 'Couldn’t save the palette. Try again', 'error')
    }
  }, [saveProject, navigate, toast, sayProjectKept])

  // Signed out, ask to sign in with the same popup Like uses. The save runs
  // once the account is live: saveNow above still holds the signed-out project
  // store at that point, so the palette waits in a ref and the effect saves it
  // on the render where saving is allowed.
  const pendingSaveRef = useRef(null)
  useEffect(() => {
    if (!canSaveProjects || projectCountPending || !pendingSaveRef.current) return
    const palette = pendingSaveRef.current
    pendingSaveRef.current = null
    saveNow(palette)
  }, [canSaveProjects, projectCountPending, saveNow])

  const saveToProject = useCallback(async (palette) => {
    if (canSaveProjects) {
      saveNow(palette)
      return
    }
    pendingSaveRef.current = palette
    const user = await requireLogin('save palettes to a project', { free: true, signup: true })
    if (!user) pendingSaveRef.current = null
  }, [canSaveProjects, saveNow, requireLogin])

  // Browsing (no onPick): V3 tiles, and the preview dialog holds the actions the
  // legacy card kept on hover. The builder popup keeps the legacy card below.
  if (!onPick) {
    const actionsOf = (p) => (p.pro ? [] : [
      { key: 'project', label: 'Save to project', ariaLabel: `Save ${p.name} to a project`, onClick: () => saveToProject(p) },
      { key: 'gradient', label: 'Make a gradient', ariaLabel: `Gradient from ${p.name}`, onClick: () => openInGradient(p) },
      { key: 'css', label: 'Copy CSS', ariaLabel: `Copy ${p.name} as CSS custom properties`, onClick: () => copyText(paletteCss(p), `Copied ${p.name} as CSS`) },
      { key: 'hex', label: 'Copy all hex', ariaLabel: `Copy all ${p.colors.length} hex codes from ${p.name}`, onClick: () => copyText(p.colors.join(', ').toUpperCase(), `Copied ${p.colors.length} hex codes`) },
    ])
    const metaFor = (p) => (metaOf ? metaOf(p) : `${p.colors.length} ${p.colors.length === 1 ? 'colour' : 'colours'}`)
    return (
      <>
        <VptGrid labelledBy={labelledBy}>
          {palettes.map((p, i) => (
            <VerticalPanelTile
              key={p.id}
              data-id={p.id}
              data-kind={p.kind || 'curated'}
              name={p.name}
              meta={metaFor(p)}
              hexes={p.colors}
              onOpen={() => setPreviewAt(i)}
              liked={likes.has(p.id)}
              onLike={() => toggleLike(p.id).then(() => focusAfterRemoval(palettes.map((item) => item.id), i, '.vpt-like'))}
              feature={i === 0 && palettes.length >= 3}
            />
          ))}
        </VptGrid>
        {previewAt != null && palettes[previewAt] && (
          <GalleryPreviewDialog
            kind="palette"
            items={palettes}
            index={previewAt}
            onIndex={setPreviewAt}
            onClose={closePreview}
            metaOf={metaFor}
            actionsOf={actionsOf}
            toast={toast}
          />
        )}
      </>
    )
  }

  return (
    <LibraryGrid className="pgal-grid" labelledBy={labelledBy}>
      {palettes.map(p => {
        const selected = selectedId != null && p.id === selectedId
        return (
        <LibraryCard
          key={p.id}
          className="pgal-card"
          data-kind={p.kind || 'curated'}
          selected={selected}
          nameClassName="pgal-name"
          badgeClassName="pgal-badge"
          badge={p.kind === 'brand' ? `Brand${p.pro ? ' · Pro' : ''}` : null}
          // The like button moved out of the foot and onto the swatch, where
          // the Gradient Library already keeps it. The two libraries put the
          // same control in two different places, which is exactly the
          // divergence the shared card exists to end.
          float={(
            <>
              {selected && (
                <span className="pgal-tick" aria-hidden="true"><CheckGlyph /></span>
              )}
              <button
                type="button"
                className={`pgal-like${likes.has(p.id) ? ' is-liked' : ''}`}
                onClick={() => toggleLike(p.id)}
                aria-pressed={likes.has(p.id)}
                aria-label={likes.has(p.id) ? `Unlike ${p.name}` : `Like ${p.name}`}
                title={likes.has(p.id) ? 'Liked' : 'Like'}
              >
                <HeartGlyph filled={likes.has(p.id)} />
              </button>
            </>
          )}
          // The stripes. On Discover (no onPick) each stripe copies its hex.
          // Inside the builder popup (onPick) the whole swatch is the select
          // surface: clicking any stripe enables the palette (or, when it is
          // already selected, toggles it back off) — no per-hex copy.
          media={(
          <div className="pgal-stripes" role="group" aria-label={`${p.name} palette`}>
            {p.colors.map(hex => (
              <button
                key={hex}
                type="button"
                className="pgal-stripe"
                style={{ background: hex }}
                onClick={() => onPick ? onPick(p.colors, p.name, p.id) : copyHex(hex)}
                title={onPick ? (selected ? `Deselect ${p.name}` : `Use ${p.name}`) : `Copy ${hex}`}
                aria-label={onPick
                  ? (selected ? `Deselect ${p.name} and restore your previous palette` : `Use ${p.name} in Palette`)
                  : `Copy ${hex}`}
              >
                {!onPick && <span className="pgal-hex">{hex.replace('#', '')}</span>}
              </button>
            ))}
          </div>
          )}
          actionsLabel={`${p.name} actions`}
          // Hover / focus actions. Discover only — inside the builder popup
          // (onPick) the whole card is already one select surface and a second
          // action layer would compete with it.
          //
          // These are real buttons in the DOM at all times, not injected on
          // hover: the shared card reveals the layer with CSS (opacity and
          // visibility under :hover and :focus-within), so keyboard users tab
          // into exactly the same actions a pointer reveals, and a screen
          // reader never meets a control that appears only under a mouse. Pro
          // brand systems are excluded — the builder owns that gate, and
          // handing the colours over here would route around it.
          //
          // No "open in the builder" action here: the "Open" link in the foot is
          // that link and is always visible, so a second one would be an extra
          // tab stop to the same place.
          actions={!onPick && !p.pro ? (
            <>
              <button
                type="button"
                className="pgal-act"
                onClick={() => saveToProject(p)}
                title="Save to a project"
                aria-label={`Save ${p.name} to a project`}
              >
                <ProjectGlyph /><span>Project</span>
              </button>
              {/* A link, since it goes to another page; the click stages the
                  palette first and stays on the page when it cannot. */}
              <Link
                className="pgal-act"
                to="/create/gradient"
                onClick={(event) => { event.preventDefault(); openInGradient(p) }}
                title="Open in the Gradient Generator"
                aria-label={`Gradient from ${p.name}`}
              >
                <GradientGlyph /><span>Gradient</span>
              </Link>
              <button
                type="button"
                className="pgal-act"
                onClick={() => copyText(paletteCss(p), `Copied ${p.name} as CSS`)}
                title="Copy as CSS custom properties"
                aria-label={`Copy ${p.name} as CSS custom properties`}
              >
                <CssGlyph /><span>CSS</span>
              </button>
              <button
                type="button"
                className="pgal-act"
                onClick={() => copyText(p.colors.join(', ').toUpperCase(), `Copied ${p.colors.length} hex codes`)}
                title="Copy every hex code"
                aria-label={`Copy all ${p.colors.length} hex codes from ${p.name}`}
              >
                <HexGlyph /><span>Hex</span>
              </button>
            </>
          ) : null}
          name={p.name}
          meta={metaOf ? metaOf(p) : undefined}
          footExtra={hexChips ? (
            <span className="pgal-chips" aria-hidden="true">
              {p.colors.map((hex) => <span key={hex} className="pgal-chip">{hex.toUpperCase()}</span>)}
            </span>
          ) : undefined}
          tail={(
            <>
            {!onPick && !p.pro && (
              <button
                type="button"
                className="pgal-more"
                onClick={() => setSheetFor(p)}
                aria-label={`More actions for ${p.name}`}
                aria-haspopup="dialog"
                aria-expanded={sheetFor?.id === p.id}
              >
                <MoreGlyph />
              </button>
            )}
            {onCompare && (
              <button
                type="button"
                className="pgal-cmp"
                onClick={() => onCompare(p.colors, p.name)}
                aria-label={`Compare ${p.name} with the current palette`}
                title="Compare with the current palette"
              >
                <EyeGlyph />
              </button>
            )}
            {onPick ? (
              <button
                type="button"
                className={`pgal-use${selected ? ' is-selected' : ''}`}
                onClick={() => onPick(p.colors, p.name, p.id)}
                aria-pressed={selected}
                aria-label={selected ? `Deselect ${p.name} and restore your previous palette` : `Use ${p.name} in Palette`}
              >
                {selected ? (
                  <><CheckGlyph /> Selected</>
                ) : (
                  <>Use <span aria-hidden="true">→</span></>
                )}
              </button>
            ) : p.pro ? (
              // Pro-gated brand system. The Palette Builder decides who may
              // load it (pickBrand there), so the library sends the user to
              // that gate rather than handing the colours over via ?c=.
              <Link
                className="pgal-use pgal-use--pro"
                to="/create/palette"
                aria-label={`${p.name} is a Pro brand system — open Palette to load it`}
                title="Pro brand system — load it from Palette"
              >
                Pro <span aria-hidden="true">→</span>
              </Link>
            ) : (
              <Link
                className="pgal-use"
                to={paletteBuilderUrl(p.colors)}
                aria-label={`Open ${p.name} in Palette`}
              >
                Open <span aria-hidden="true">→</span>
              </Link>
            )}
            </>
          )}
        />
        )
      })}
      {sheetFor && (
        <PaletteActionSheet
          palette={sheetFor}
          onClose={closeSheet}
          onSave={saveToProject}
          onGradient={openInGradient}
          onCss={(p) => copyText(paletteCss(p), `Copied ${p.name} as CSS`)}
          onHex={(p) => copyText(p.colors.join(', ').toUpperCase(), `Copied ${p.colors.length} hex codes`)}
        />
      )}
    </LibraryGrid>
  )
}
