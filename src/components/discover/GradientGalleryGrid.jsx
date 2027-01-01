import { exportMade } from '../../utils/productEvents'
import { useState, useCallback, useEffect } from 'react'
import VerticalPanelTile, { VptGrid } from '../library/VerticalPanelTile'
import GalleryPreviewDialog from '../library/GalleryPreviewDialog'
import { gradientItemCss } from '../../data/gradientGallery'
import { gradientMeta } from '../../utils/galleryMeta'
import { focusAfterRemoval } from '../../utils/focusAfterRemoval'
import { useLoginPrompt } from '../../contexts/LoginPromptContext'
import useLikes from '../../hooks/useLikes'
import { GRADIENT_LIKES_KEY, flipLike } from '../../utils/likes'

// The browse grid on /discover/gradients. The rows come from the page that
// renders it: swatches are plain CSS backgrounds, likes are account data.
// A tile opens the preview dialog, which holds the stops, the text contrast and
// the hand-off to the Gradient Generator (the ?gs= URL scheme).

export default function GradientGalleryGrid({ toast, gradients = [], labelledBy, onPreview }) {
  const likes = useLikes(GRADIENT_LIKES_KEY)
  const [previewAt, setPreviewAt] = useState(null)
  const closePreview = useCallback(() => {
    focusAfterRemoval(gradients.map((item) => item.id), previewAt)
    setPreviewAt(null)
  }, [gradients, previewAt])
  const previewOpen = previewAt != null
  useEffect(() => {
    if (!previewOpen) return undefined
    onPreview?.(true)
    return () => onPreview?.(false)
  }, [previewOpen, onPreview])
  const { requireLogin } = useLoginPrompt()

  // Likes belong to an account: signed out, a press asks to sign in first and
  // the like lands once it succeeds. flipLike reads the stored set again after
  // the wait, because signing in may have merged the account's likes into it.
  const toggleLike = useCallback(async (id) => {
    if (!await requireLogin('like gradients', { free: true, signup: true })) return
    flipLike(GRADIENT_LIKES_KEY, id)
  }, [requireLogin])

  const copyCss = useCallback(async (g) => {
    const css = `background: ${gradientItemCss(g)};`
    try {
      await navigator.clipboard.writeText(css)
      exportMade('copy')
      toast?.(`Copied ${g.name} CSS`)
      return true
    } catch {
      toast?.('Failed to copy', 'error')
      return false
    }
  }, [toast])

  const actionsOf = (g) => [
    { key: 'css', label: 'Copy CSS', ariaLabel: `Copy ${g.name} CSS`, onClick: () => copyCss(g) },
    {
      key: 'like',
      label: likes.has(g.id) ? 'Liked' : 'Like',
      ariaLabel: likes.has(g.id) ? `Unlike ${g.name}` : `Like ${g.name}`,
      onClick: () => toggleLike(g.id),
    },
  ]

  return (
    <>
      <VptGrid labelledBy={labelledBy}>
        {gradients.map((g, i) => (
          <VerticalPanelTile
            key={g.id}
            data-id={g.id}
            name={g.name}
            meta={gradientMeta(g)}
            mediaStyle={{ background: gradientItemCss(g) }}
            onOpen={() => setPreviewAt(i)}
            liked={likes.has(g.id)}
            onLike={() => toggleLike(g.id).then(() => focusAfterRemoval(gradients.map((item) => item.id), i, '.vpt-like'))}
            onCopy={() => copyCss(g)}
            feature={i === 0 && gradients.length >= 3}
          />
        ))}
      </VptGrid>
      {previewAt != null && gradients[previewAt] && (
        <GalleryPreviewDialog
          kind="gradient"
          items={gradients}
          index={previewAt}
          onIndex={setPreviewAt}
          onClose={closePreview}
          metaOf={gradientMeta}
          actionsOf={actionsOf}
          toast={toast}
        />
      )}
    </>
  )
}
