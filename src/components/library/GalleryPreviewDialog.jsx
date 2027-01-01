import { exportMade } from '../../utils/productEvents'
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { lazyRoute as lazy } from '../../utils/lazyRoute'
import { createPortal } from 'react-dom'
import { Link } from 'react-router-dom'
import PreviewStage from '../tool-previews/PreviewStage.jsx'
import { PALETTE_SCENES_CLASSIC as PALETTE_SCENES } from '../tool-previews/palette/scenes.jsx'
import { paletteStage, gradientStage } from './galleryStage.js'
import useModalDialog from '../../hooks/useModalDialog'
import useBackClosesDialog from '../../hooks/useBackClosesDialog'
import useMediaQuery from '../../hooks/useMediaQuery'
import { useEscapeLayer } from '../palette/escapeLayer'
import { useTheme } from '../../contexts/ThemeContext'
import { gradientToolUrl } from '../../data/gradientGallery'
import { paletteBuilderUrl } from '../../data/paletteGallery'
import '../../styles/tool-previews/gradient-preview-dialog.css'
import '../../styles/pages/gallery-preview-dialog.css'

// The dialog a Discover tile opens: the community palette or gradient on the shared preview frame,
// in the scenes the Palette and Gradient tools already use. A palette opens in App screen, Web page
// and Social card with the roles legend; a gradient opens in Hero, Social card, App icon and Spec
// card with the text check. Every number is worked out from the item's own colours.
//
// Around the frame: a bar with the tile's meta line, the "i of n" count and Previous / Next, and a
// foot with the tile's actions and the way into the editor. Previous and Next wrap and are never
// disabled; with one item they are not drawn. Left and Right move the same way, except while a
// control that owns the arrows (an input, a menu, the scene tabs) has focus. On a phone the frame
// is its own full-screen layout and Back closes it.

const GradientStage = lazy(() => import('../tool-previews/gradient/GradientPreviewDialog.jsx').then((m) => ({ default: m.GradientPreviewStage })))

const NOTE = 'Sample content is UI L4B’s own. Every ratio is worked out from the colours.'
const GRADIENT_NOTE = 'Sample content is UI L4B’s own. Every number is worked out from this gradient.'
const PHONE_PILLS = 2

function GlyphStep({ dir }) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={dir < 0 ? 'm15 5-7 7 7 7' : 'm9 5 7 7-7 7'} />
    </svg>
  )
}

function GlyphClose() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
      <path d="M6 6l12 12M18 6 6 18" />
    </svg>
  )
}

function PaletteStage({ item, layout, mode, onMode, sceneId, onScene, onClose }) {
  const dark = mode === 'dark'
  const phone = layout === 'phone'
  const scene = PALETTE_SCENES.find((s) => s.id === sceneId) || PALETTE_SCENES[0]
  const { t, legend, flag } = useMemo(() => paletteStage(item.colors, dark), [item.colors, dark])
  const viewport = phone && scene.id !== 'card' ? { width: 390, height: 700 } : { width: scene.width, height: scene.height }
  const Scene = scene.Scene
  return (
    <PreviewStage
      title={item.name}
      onClose={onClose}
      layout={layout}
      scenes={PALETTE_SCENES}
      sceneId={scene.id}
      sceneName={scene.name}
      onScene={onScene}
      theme={mode}
      onTheme={onMode}
      checkLabel="Show roles"
      panes={[{ key: 'one', node: <Scene t={t} theme={mode} phone={phone && scene.id !== 'card'} /> }]}
      viewport={viewport}
      fill={scene.fill}
      railHeading="This palette in use"
      legendTitle="Where each colour lands"
      legend={legend}
      flag={flag}
      note={NOTE}
    />
  )
}

/**
 * @param kind      'palette' | 'gradient'
 * @param items     the rows the viewer is browsing, in order
 * @param index     which one is showing
 * @param onIndex   called with the new index
 * @param metaOf    the tile's meta line for a row, shown in the bar
 * @param actionsOf rows -> [{ key, label, ariaLabel, onClick }] for the foot
 */
export default function GalleryPreviewDialog({ kind, items, index, onIndex, onClose, metaOf, actionsOf, toast }) {
  const wide = useMediaQuery('(min-width: 1024px)')
  const mid = useMediaQuery('(min-width: 768px)')
  const tall = useMediaQuery('(min-height: 500px)')
  const layout = !tall || !mid ? 'phone' : wide ? 'rail' : 'tabs'
  const phone = layout === 'phone'
  useBackClosesDialog(phone, onClose)
  const ref = useModalDialog(onClose)
  const { theme: siteTheme } = useTheme()
  const [mode, setMode] = useState(siteTheme === 'dark' ? 'dark' : 'light')
  const [paletteScene, setPaletteScene] = useState('app')
  const [gradientScene, setGradientScene] = useState('hero')
  const [moreOpen, setMoreOpen] = useState(false)
  const moreBtn = useRef(null)
  const moreSheet = useRef(null)
  const moreWas = useRef(false)
  const closeMore = useCallback(() => setMoreOpen(false), [])
  useEscapeLayer(moreOpen, closeMore)
  useEffect(() => {
    if (moreOpen) moreSheet.current?.querySelector('button')?.focus()
    else if (moreWas.current) moreBtn.current?.focus()
    moreWas.current = moreOpen
  }, [moreOpen])

  const item = items[index]
  const itemName = item?.name
  const many = items.length > 1
  const isPalette = kind === 'palette'
  const noun = isPalette ? 'palette' : 'gradient'

  const step = useCallback((dir) => {
    onIndex((index + dir + items.length) % items.length)
  }, [index, items.length, onIndex])

  const onKeyDown = (event) => {
    if (!many || (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight')) return
    if (event.target.closest?.('input, textarea, select, [role="menu"], [role="listbox"], [role="tablist"]')) return
    event.preventDefault()
    step(event.key === 'ArrowLeft' ? -1 : 1)
  }

  const gradient = useMemo(() => (!isPalette && item ? gradientStage(item) : null), [isPalette, item])
  const copyCss = useCallback(async (text) => {
    try {
      await navigator.clipboard.writeText(text)
      exportMade('copy')
      toast?.(`Copied ${itemName} CSS`)
      return true
    } catch {
      toast?.('Failed to copy', 'error')
      return false
    }
  }, [toast, itemName])

  if (!item) return null
  const to = isPalette ? (item.pro ? '/create/palette' : paletteBuilderUrl(item.colors)) : gradientToolUrl(item)
  const editor = isPalette ? 'Open in Palette' : 'Open in Gradient Generator'
  // The gradient frame carries its own Copy CSS (with the scrim, when one is on), so the foot drops the plain copy.
  const actions = (actionsOf ? actionsOf(item) : []).filter((a) => isPalette || a.key !== 'css')
  const meta = metaOf ? metaOf(item) : ''
  // A phone foot never scrolls or wraps pills: two show, the rest go behind More in a bottom sheet.
  const folded = phone && actions.length > PHONE_PILLS
  const shown = folded ? actions.slice(0, PHONE_PILLS) : actions
  const rest = folded ? actions.slice(PHONE_PILLS) : []

  return createPortal(
    <div
      className="gpv gpg lib-v3"
      data-layout={phone ? 'strip' : layout === 'rail' ? 'rail' : 'menu'}
      onPointerDown={(e) => { if (e.target === e.currentTarget) onClose() }}
    >
      <div
        ref={ref}
        className="gpv-card gpg-card"
        role="dialog"
        aria-modal="true"
        aria-label={`${item.name}, ${noun} preview`}
        aria-describedby="gpg-meta"
        tabIndex={-1}
        onKeyDown={onKeyDown}
      >
        <div className="gpg-bar">
          <p className="gpg-meta" id="gpg-meta">{meta}</p>
          {many && (
            <>
              <span className="gpg-count" aria-hidden="true">{index + 1} of {items.length}</span>
              <span className="sr-only" aria-live="polite">{item.name}, {index + 1} of {items.length}</span>
              <button type="button" className="gpg-icon" onClick={() => step(-1)} aria-label={`Previous ${noun}`}><GlyphStep dir={-1} /></button>
              <button type="button" className="gpg-icon" onClick={() => step(1)} aria-label={`Next ${noun}`}><GlyphStep dir={1} /></button>
            </>
          )}
        </div>
        {isPalette ? (
          <PaletteStage
            key={item.id}
            item={item}
            layout={layout}
            mode={mode}
            onMode={setMode}
            sceneId={paletteScene}
            onScene={setPaletteScene}
            onClose={onClose}
          />
        ) : (
          <Suspense fallback={<div className="gpg-wait" role="status">Loading the preview</div>}>
            <GradientStage
              key={item.id}
              layout={layout}
              title={item.name}
              railHeading="This gradient in use"
              note={GRADIENT_NOTE}
              preview={{ mode, scene: gradientScene }}
              onChange={(patch) => {
                if (patch.mode) setMode(patch.mode)
                if (patch.scene) setGradientScene(patch.scene)
              }}
              onClose={onClose}
              g={gradient}
              name={item.name}
              onCopy={copyCss}
            />
          </Suspense>
        )}
        <div className={actions.length > 1 ? "gpg-foot gpg-foot--many" : "gpg-foot"}>
          <div className="gpg-actions">
            {shown.map((a) => (
              <button key={a.key} type="button" className="gpg-action" onClick={a.onClick} aria-label={a.ariaLabel}>
                {a.label}
              </button>
            ))}
            {folded && (
              <button ref={moreBtn} type="button" className="gpg-action" aria-haspopup="dialog" aria-expanded={moreOpen} onClick={() => setMoreOpen(true)}>
                More
              </button>
            )}
          </div>
          <Link className="gpg-primary" to={to}>{editor}</Link>
        </div>
        {moreOpen && (
          <div ref={moreSheet} className="ps-sheet gpg-sheet" role="dialog" aria-label="More actions">
            <button type="button" className="ps-x ps-sheet-x" aria-label="Close more actions" onClick={closeMore}><GlyphClose /></button>
            <p className="ps-sheet-t">More</p>
            <div className="gpg-sheet-list">
              {rest.map((a) => (
                <button key={a.key} type="button" className="gpg-sheet-item" aria-label={a.ariaLabel} onClick={() => { setMoreOpen(false); a.onClick() }}>
                  {a.label}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>,
    document.body,
  )
}
