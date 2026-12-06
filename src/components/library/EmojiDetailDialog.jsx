import { useState, useEffect, useRef, useCallback } from 'react'
import useModalDialog from '../../hooks/useModalDialog'
import { useSubscription } from '../../contexts/SubscriptionContext'
import { useProModal } from '../../contexts/ProModalContext'
import openEmojiExportCta from './emojiExportCta'
import { EMOJI_STYLE_SETS, styleIconName } from '../../utils/emojiStyleNames'
import { requestGlyphExport, glyphPngBlob } from '../../utils/glyphExport'
import { saveBlobAs } from '../../utils/iconDownload'
import { TONE_EMOJI } from '../../data/emojiTones'
import { SKIN_TONES, composeSkinTone } from '../../utils/emojiSkinTone'
import { formatCodePoints, htmlEntity, formatShortcode, displayName, lookupEmoji } from '../../utils/emojiCodes'
import { getLoadedEmojiIndex, loadEmojiIndex } from '../../data/emojiIndexLoader'
import { getLoadedEmojiShortcodes, loadEmojiShortcodes } from '../../data/emojiShortcodesLoader'
import EmojiStyles from './EmojiStyles'
import ToolPreview from '../tool-previews/ToolPreview'
import { uses } from '../tool-previews/emoji/uses'
import EmojiScene from '../tool-previews/emoji/Scenes'
import '../tool-previews/emoji/preview.css'

// The Emoji Library's detail dialog: one emoji, large, with every way of
// writing it down and a copy button beside each, and a Styles row showing it
// in other emoji art sets, and an Export section for the style picked there. The
// glyph itself is copy-only: it is whatever the visitor's system font draws, which
// is not ours to hand out as a file. The Styles tiles only preview; the Export
// section asks the server for the picked set's art (SVG, or a PNG it draws; credit included),
// and it is Pro only: Free viewers see a locked row that opens the Pro popup for emoji export.
//
// The frame is the customiser's (`icust-*`: a centred dialog on desktop, a
// bottom sheet on a phone). The body is not: `.icust-body` becomes a two-column
// grid above 800px, and this content is one column.

const COPIED_MS = 1400
const MISSING = 'Not available'

/**
 * The picked style's file, as SVG or PNG. The server decides who may have it; a
 * Free viewer is never given a button, only the locked row.
 */
function EmojiExport({ prefix, name, toneId }) {
  const [busy, setBusy] = useState('')
  // What the last press said, with the file it was about: a new style or tone is a new file, so
  // a note for the old one is not shown.
  const [said, setSaid] = useState({ file: '', text: '' })
  const set = EMOJI_STYLE_SETS.find(s => s.prefix === prefix)
  const icon = set ? styleIconName(set, name, toneId) : ''
  const note = said.file === icon ? said.text : ''

  const run = async (format) => {
    if (busy || !icon) return
    setBusy(format)
    const setNote = (text) => setSaid({ file: icon, text })
    setNote('')
    const made = await requestGlyphExport({ kind: 'emoji', prefix, name: icon, format })
    try {
      if (made.status === 'ok') {
        const blob = format === 'png' ? glyphPngBlob(made) : new Blob([made.svg], { type: 'image/svg+xml' })
        if (!blob) throw new Error('no file')
        saveBlobAs(blob, made.file || `${icon}.${format}`)
        setNote(`Saved ${made.file || format.toUpperCase()}`)
      } else if (made.status === 'pro-required') setNote('Export needs a Pro plan.')
      else if (made.status === 'signed-out') setNote('Sign in again to export.')
      else if (made.status === 'missing') setNote('This style has no artwork for this emoji.')
      else setNote('Couldn’t make the file. Try again.')
    } catch {
      setNote('Couldn’t make the file. Try again.')
    }
    setBusy('')
  }

  return (
    <section className="emd-export" aria-labelledby="emd-export-h">
      <h3 className="emd-export-h" id="emd-export-h">Export</h3>
      <div className="emd-export-row">
        <span className="emd-export-for">{set?.label}{set?.platform ? ` (${set.platform})` : ''}</span>
        {['svg', 'png'].map(format => (
          <button
            key={format}
            type="button"
            className="lib-btn emd-export-btn"
            disabled={Boolean(busy)}
            aria-busy={busy === format || undefined}
            onClick={() => run(format)}
            aria-label={`Export ${set?.label} as ${format.toUpperCase()}`}
          >
            {format.toUpperCase()}
          </button>
        ))}
      </div>
      <p className="emd-export-note" role="status">{note}</p>
    </section>
  )
}

/**
 * @param {string} emoji  the catalogue character, untoned
 * @param {string} tone   the page's skin tone (a modifier character, or '')
 * @param {() => void} onClose
 * @param {(text: string) => (Promise<boolean> | void)} onCopy  the page's clipboard hook
 */
export default function EmojiDetailDialog({ emoji, tone: pageTone, onClose, onCopy }) {
  const dialogRef = useModalDialog(onClose)
  const hasTone = TONE_EMOJI.has(emoji)
  // The dialog opens on the page's tone and then keeps its own: choosing one
  // here describes this emoji and leaves the grid behind it alone.
  const [activeUse, setActiveUse] = useState('message')
  const [headingText, setHeadingText] = useState('Save your ideas')
  const [tone, setTone] = useState(hasTone ? pageTone : '')
  const [index, setIndex] = useState(getLoadedEmojiIndex)
  const [codes, setCodes] = useState(getLoadedEmojiShortcodes)
  const [failed, setFailed] = useState(false)
  const [copied, setCopied] = useState(null)
  const timer = useRef(0)
  // The style the Export section acts on: the tile pressed last, else the first set that drew.
  const [picked, setPicked] = useState('')
  const [drawnKey, setDrawnKey] = useState('')
  // The art each set answered with for this emoji and tone: prefix -> image src.
  const [art, setArt] = useState({})
  const { isPro, planKnown } = useSubscription()
  const { openProModal } = useProModal()

  // Both tables are separate fetched files. A cold open shows the code points
  // and the entity at once (they are computed) and fills the rest in.
  useEffect(() => {
    let live = true
    loadEmojiIndex().then((v) => { if (live) setIndex(v) }, () => { if (live) setFailed(true) })
    loadEmojiShortcodes().then((v) => { if (live) setCodes(v) }, () => { if (live) setFailed(true) })
    return () => { live = false }
  }, [])
  useEffect(() => () => clearTimeout(timer.current), [])

  const shown = hasTone ? composeSkinTone(emoji, tone) : emoji
  const name = lookupEmoji(index, emoji)?.name
  const short = lookupEmoji(codes, emoji)
  const tonePick = SKIN_TONES.find(t => t.mark === tone)
  const drawn = drawnKey ? drawnKey.split(',') : []
  const exportPrefix = drawn.includes(picked) ? picked : drawn[0] || ''
  // The big preview is the style that is ringed below; until a set has answered it is the device's own glyph.
  const heroArt = exportPrefix ? art[exportPrefix] : ''

  const copy = useCallback((key, text) => {
    return Promise.resolve(onCopy(text)).then((ok) => {
      if (ok === false) return false
      setCopied(key)
      clearTimeout(timer.current)
      timer.current = setTimeout(() => setCopied(null), COPIED_MS)
      return true
    })
  }, [onCopy])

  // Until a table arrives its row says so; if the fetch failed, or the table
  // has no entry for this emoji, the row says that instead and cannot be copied.
  const pending = (value, loaded) => value || (loaded || failed ? MISSING : 'Loading…')
  const rows = [
    { key: 'codepoints', label: 'Code points', what: 'code points', value: formatCodePoints(shown) },
    {
      key: 'shortcode',
      label: 'Shortcode',
      what: 'shortcode',
      value: short ? formatShortcode(short.aliases[0]) : '',
      shown: pending(short ? formatShortcode(short.aliases[0]) : '', Boolean(codes)),
    },
    { key: 'entity', label: 'HTML entity', what: 'HTML entity', value: htmlEntity(shown) },
    {
      key: 'version',
      label: 'Unicode version',
      what: 'Unicode version',
      plain: true,
      value: short?.version || '',
      shown: pending(short?.version ? `Unicode ${short.version}` : '', Boolean(codes)),
    },
  ]

  return (
    <div className="icust-overlay emd-overlay" onMouseDown={onClose}>
      <div
        className="icust-panel emd-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="emd-title"
        ref={dialogRef}
        tabIndex={-1}
        data-lenis-prevent
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="icust-head">
          <div className="icust-head-text">
            <h2 className="icust-title" id="emd-title">
              {name ? displayName(name) : index || failed ? 'Emoji' : 'Loading…'}
            </h2>
            {hasTone && (
              <p className="icust-sub" aria-live="polite">
                {tonePick ? `${tonePick.label} skin tone` : 'Default skin tone'}
              </p>
            )}
          </div>
          <button type="button" className="icust-close" onClick={onClose} aria-label="Close emoji details">
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" aria-hidden="true">
              <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
            </svg>
          </button>
        </div>

        <div className="emd-body">
          <div className="emd-hero">
            {heroArt && (
              <img className="emd-glyph-img" key={`${exportPrefix}|${tone}`} src={heroArt} alt="" width="96" height="96" data-style={exportPrefix} aria-hidden="true" />
            )}
            {/* Stays in the DOM as the value Copy emoji hands out; it only stops being drawn while a style's art stands in for it. */}
            <span className={`emd-glyph${heroArt ? ' is-replaced' : ''}`} aria-hidden="true">{shown}</span>
            <button
              type="button"
              className="lib-btn lib-btn--primary emd-copy emd-copy--main"
              onClick={() => copy('emoji', shown)}
              aria-label={copied === 'emoji' ? 'Copied emoji' : 'Copy emoji'}
            >
              {copied === 'emoji' ? 'Copied' : 'Copy emoji'}
            </button>
          </div>

          {hasTone && (
            <div className="emd-tones" role="group" aria-label="Skin tone">
              {[{ id: 'default', label: 'Default', mark: '' }, ...SKIN_TONES].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  className="emd-tone"
                  aria-pressed={tone === t.mark}
                  aria-label={t.mark ? `${t.label} skin tone` : 'Default skin tone'}
                  title={t.mark ? `${t.label} skin tone` : 'Default skin tone'}
                  onClick={() => setTone(t.mark)}
                >
                  <span aria-hidden="true">{composeSkinTone(emoji, t.mark)}</span>
                </button>
              ))}
            </div>
          )}

          <label className="emd-preview-text">Heading text
            <input value={headingText} onChange={(e) => setHeadingText(e.target.value)} />
          </label>
          <ToolPreview toolId="emoji" uses={uses} activeUseId={activeUse} onUseChange={setActiveUse}
            model={{ shown, name: name ? displayName(name) : '', text: headingText }}
            renderScene={(use, model) => <EmojiScene use={use} model={model} />}
            action={{ label: 'Copy emoji from preview', description: 'Unicode only. Appearance depends on the receiving device.', ready: !!shown, callback: () => copy('emoji', shown) }} />

          <EmojiStyles
            glyph={shown}
            name={name}
            nameSettled={Boolean(index) || failed}
            toneId={tonePick?.id || ''}
            selected={exportPrefix}
            onSelect={setPicked}
            onDrawn={setDrawnKey}
            onArt={setArt}
          />

          {planKnown !== false && !isPro && (
            <section className="emd-export emd-export--lock" aria-labelledby="emd-export-h">
              <h3 className="emd-export-h" id="emd-export-h">Export</h3>
              <button type="button" className="emd-lock" aria-haspopup="dialog" onClick={(e) => openEmojiExportCta(openProModal, shown, e.currentTarget)}>
                <svg viewBox="0 0 24 24" width="20" height="20" fill="none" aria-hidden="true">
                  <rect x="5" y="11" width="14" height="9" rx="2" stroke="currentColor" strokeWidth="1.8" />
                  <path d="M8 11V8a4 4 0 0 1 8 0v3" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
                </svg>
                <span className="emd-lock-text">
                  <span className="emd-lock-head">Export on Pro</span>
                  <span className="emd-lock-sub">SVG and PNG of each art style</span>
                </span>
              </button>
            </section>
          )}
          {isPro && exportPrefix && name && <EmojiExport prefix={exportPrefix} name={name} toneId={tonePick?.id || ''} />}

          <ul className="emd-rows">
            {rows.map((r) => (
              <li key={r.key} className="emd-row">
                <div className="emd-text">
                  <span className="emd-label">{r.label}</span>
                  <code className={`emd-value${r.plain ? ' is-plain' : ''}${r.value ? '' : ' is-empty'}`}>{r.shown ?? r.value}</code>
                </div>
                {!r.plain && (
                  <button
                    type="button"
                    className="lib-btn emd-copy"
                    disabled={!r.value}
                    onClick={() => copy(r.key, r.value)}
                    aria-label={`${copied === r.key ? 'Copied' : 'Copy'} ${r.what}`}
                  >
                    {copied === r.key ? 'Copied' : 'Copy'}
                  </button>
                )}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  )
}
