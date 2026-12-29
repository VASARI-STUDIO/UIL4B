import { useCallback, useMemo, useState } from 'react'
import Menu from '../menu/Menu'
import { keyboardPoint } from '../menu/menuModel'
import { useSubscription } from '../../contexts/SubscriptionContext'
import { useProModal } from '../../contexts/ProModalContext'
import openEmojiExportCta from './emojiExportCta'
import { EMOJI_STYLE_SETS, styleIconName } from '../../utils/emojiStyleNames'
import { requestGlyphExport, glyphPngBlob } from '../../utils/glyphExport'
import { saveBlobAs } from '../../utils/iconDownload'
import { invokedByPointer } from '../../utils/elementSignature'
import { SKIN_TONES } from '../../utils/emojiSkinTone'
import { formatCodePoints, lookupEmoji } from '../../utils/emojiCodes'
import { getLoadedEmojiIndex, loadEmojiIndex } from '../../data/emojiIndexLoader'

// The right-click menu of an emoji tile in the library grid: Copy, Copy code
// and Download. It is the shared Menu, named for its emoji and placed beside the tile (or under it
// for the Menu key and Shift+F10), so Escape and a chosen row hand focus back
// to the tile.
//
// Download follows the dialog's Export rules. The server decides who may have a
// file; a viewer who is not on Pro gets the Pro popup for emoji export instead
// (the detail dialog holds the same locked row). Pro asks the server for the
// emoji's art as a PNG, trying the open-licence sets in order until one draws it.
// Emoji cannot be saved to a group: the data model has no emoji groups.
//
// The Apple preview tile lives in the dialog, not the grid, and is never given
// this menu.

const FORMAT = 'png'
// Room for the menu beside its tile, or it hangs off the tile's other side.
const MENU_ROOM = 260

/** Beside the tile, level with it, so the emoji the menu is about stays in view. */
function besideCell(cell) {
  const box = cell.getBoundingClientRect()
  return { x: box.right + 4 + MENU_ROOM <= window.innerWidth ? box.right + 4 : box.left - 4, y: box.top }
}

function say(message, type = 'success') {
  window.dispatchEvent(new CustomEvent('uil4b:toast', { detail: { message, type } }))
}

/** Ask the server for the art in the first set that draws it, and save the file. */
async function downloadEmoji({ emoji, toneId }) {
  let index = null
  try { index = await loadEmojiIndex() } catch { /* the notice below covers a missing name */ }
  const name = lookupEmoji(index, emoji)?.name
  if (!name) { say('Couldn’t find this emoji’s name. Try again.', 'error'); return }
  for (const set of EMOJI_STYLE_SETS) {
    const icon = styleIconName(set, name, toneId)
    if (!icon) continue
    const made = await requestGlyphExport({ kind: 'emoji', prefix: set.prefix, name: icon, format: FORMAT })
    if (made.status === 'missing') continue
    if (made.status === 'ok') {
      const blob = glyphPngBlob(made)
      if (!blob) break
      const file = made.file || `${icon}.${FORMAT}`
      saveBlobAs(blob, file)
      say(`Saved ${file}`)
      return
    }
    if (made.status === 'pro-required') { say('Save this emoji with Pro.', 'error'); return }
    if (made.status === 'signed-out') { say('Sign in again to export.', 'error'); return }
    break
  }
  say('Couldn’t make the file. Try again.', 'error')
}

/**
 * @param {(text: string) => (Promise<boolean> | void)} onCopy  the page's clipboard hook
 * @param {string} skinTone  the page's skin tone (a modifier character, or '')
 * @returns {{ openFor: Function, menu: import('react').ReactElement }}
 *   `openFor(event, item)` is a tile's onContextMenu / onKeyDown; `menu` is rendered once by the grid.
 */
export default function useEmojiTileMenu({ onCopy, skinTone }) {
  const { isPro } = useSubscription()
  const { openProModal } = useProModal()
  // The last tile's details stay set after a close, so the menu keeps its rows while it plays its exit.
  const [state, setState] = useState(null)
  const [open, setOpen] = useState(false)
  // The names arrive with the search index; the menu is usable before they do.
  const [index, setIndex] = useState(getLoadedEmojiIndex)

  const close = useCallback(() => setOpen(false), [])

  // `item` is { emoji, shown, tone }: the catalogue character, what the tile
  // draws (tone included) and whether the character takes a skin tone.
  const openFor = useCallback((event, item) => {
    const cell = event.currentTarget
    let point
    let keyboard = false
    if (event.type === 'keydown') {
      if (event.key !== 'ContextMenu' && !(event.key === 'F10' && event.shiftKey)) return
      keyboard = true
      point = keyboardPoint(cell)
    } else if (invokedByPointer(event)) {
      point = besideCell(cell)
    } else {
      keyboard = true
      point = keyboardPoint(cell)
    }
    event.preventDefault()
    event.stopPropagation()
    // The cell is kept so focus goes back to it when the menu closes.
    setState({ ...item, cell, point, keyboard, toneId: item.tone && skinTone ? SKIN_TONES.find(t => t.mark === skinTone)?.id || '' : '' })
    setOpen(true)
    if (!index) loadEmojiIndex().then(setIndex, () => {})
  }, [skinTone, index])

  const items = useMemo(() => {
    if (!state) return []
    return [
      { id: 'copy', label: 'Copy', onSelect: () => onCopy(state.shown) },
      { id: 'code', label: 'Copy code', onSelect: () => onCopy(formatCodePoints(state.shown)) },
      {
        id: 'download',
        label: 'Download',
        pro: !isPro,
        onSelect: () => (isPro ? downloadEmoji(state) : openEmojiExportCta(openProModal, state.shown, null)),
      },
    ]
  }, [state, isPro, onCopy, openProModal])

  const name = state ? lookupEmoji(index, state.emoji)?.name : ''
  const menu = (
    <Menu
      open={open}
      onClose={close}
      point={state?.point || null}
      returnTo={state?.cell || null}
      viaKeyboard={!!state?.keyboard}
      label={state ? `Actions for ${name || state.shown}` : 'Actions'}
      head={state ? { title: <><span className="emoji-ink">{state.shown}</span>{name && ` ${name[0].toUpperCase()}${name.slice(1)}`}</> } : null}
      className="emoji-menu"
      items={items}
    />
  )
  return { openFor, menu }
}
