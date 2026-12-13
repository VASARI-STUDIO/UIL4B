import { tryCopy } from '../../utils/iconProTry'

// The Pro popup for a Free viewer pressing emoji export: this emoji, large, with what Pro hands over.
// `el` is the control pressed; it takes focus first (Safari does not focus a button on click) so
// closing the popup returns to it.
export default function openEmojiExportCta(openProModal, glyph, el) {
  const copy = tryCopy('emoji-export')
  el?.focus?.()
  openProModal({
    gate: copy.gate,
    title: copy.title,
    subtitle: copy.subtitle,
    lock: copy.lock,
    reason: copy.reason,
    visualRight: true,
    proof: (
      <>
        <div className="ui-pro-proof-art">
          <span aria-hidden="true" style={{ fontSize: 56, lineHeight: 1 }}>{glyph}</span>
        </div>
        <p className="ui-pro-proof-cap">SVG and PNG of each art style</p>
      </>
    ),
  })
}
