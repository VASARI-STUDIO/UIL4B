// Apple's emoji art, shown for comparison in the emoji detail dialog's Styles row and
// nowhere else. This file is the only place the artwork's source and the switch for it
// live, so turning the previews off, or moving them, is one change here.
//
// DISPLAY ONLY. The art is Apple's, not an open-licence set, so it is never offered for
// download, copy-image or export: it is not in EMOJI_STYLE_SETS (the sets the server
// export allows), the tile is not a button, and nothing in this file reaches the server.
//
// The pictures are the public `emoji-datasource-apple` images, served by jsDelivr. The
// version is pinned so a URL never changes under a cached page.

/** Set to false to remove the Apple tile from the dialog, with nothing else to touch. */
export const APPLE_EMOJI_PREVIEWS_ON = true

export const APPLE_EMOJI_DATASOURCE_VERSION = '16.0.0'
const IMAGE_BASE = `https://cdn.jsdelivr.net/npm/emoji-datasource-apple@${APPLE_EMOJI_DATASOURCE_VERSION}/img/apple/64/`

const VS16 = 0xfe0f
const TEXT_DEFAULT = /^\P{Emoji_Presentation}$/u

/**
 * The picture for one emoji (any skin tone already applied), or '' when previews are
 * off or there is no emoji to look up. The file is named by the emoji's code points in
 * lower-case hex, joined with "-". A lone symbol that defaults to text (a heart, a
 * sun) is named with its emoji selector, as the datasource does.
 */
export function appleEmojiImageUrl(emoji) {
  if (!APPLE_EMOJI_PREVIEWS_ON || typeof emoji !== 'string' || !emoji) return ''
  const points = Array.from(emoji, ch => ch.codePointAt(0))
  if (points.length === 1 && TEXT_DEFAULT.test(emoji)) points.push(VS16)
  return `${IMAGE_BASE}${points.map(p => p.toString(16).padStart(4, '0')).join('-')}.png`
}
