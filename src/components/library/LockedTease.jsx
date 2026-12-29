import { useState } from 'react'
import ProPrice from '../ProPrice'
import { Link } from 'react-router-dom'
import { reportUpgradeGate } from '../../contexts/ProModalContext'

// The locked end of a library: a few placeholder rows, then one call to action.
//
// These components are deliberately incapable of showing a locked item's real
// values — they accept a preview from utils/lockedPreview (id, label, slots)
// and have nowhere to put a payload. See that module for why a CSS blur over
// real values is not a paywall.
//
// ── References ──────────────────────────────────────────────────────────────
//
// Mobbin's own paywall (mobbin.com/screens/f79ec3da-191c-4020-8c1b-8f9f7de2c001)
//   drove two decisions. Its locked screens are rasterised past the point of
//   legibility — there is nothing textual to lift — and its flow tree keeps the
//   COUNTS beside each locked group. Counts are the honest tease: the headline
//   is "Access all 511,089 screens", not half a million blurred thumbnails.
//   Hence `slots` shapes and a real remaining count in the CTA.
//
// Zapier Interfaces (mobbin.com/screens/4416ef5f-67ca-4600-9ab5-b44d4ce22cba)
//   drove the card itself. Its locked component tiles do not blur the preview,
//   they REPLACE it: "Embed is pro", one line of what it does, one Upgrade
//   button. The locked card is simply a different card. That is the pattern
//   here — a placeholder, not an obscured original.
//
// Savee (mobbin.com/screens/b0be19d3-a34b-4c5f-8930-73ca3bdbd101) drove the
//   placement: the wall sits AFTER the teased content, full width, so the
//   reading order is "what you have → a glimpse of more → how to get it".
//
// Uxcel (mobbin.com/screens/1b347563-d7e8-41ad-8d54-55148c4f07aa) is the
//   counter-example. Its wall carries "25% OFF" and "over 500K+ learners" —
//   invented urgency and social proof. This product has never had customers,
//   testimonials or metrics, so the CTA states what Pro opens and the true
//   remaining count, and nothing else.

// ── Why this is not the mock-up PRODUCT.md forbids ──────────────────────────
//
// PRODUCT.md: "Decorative mock-ups count as claims. A drawing of a product UI
// filled with grey placeholder bars is a picture of something that does not
// exist, and it reads as a component that failed to load."
//
// That rule bites on a preview of something UNBUILT. These rows stand for 30
// brand palettes that are built, are in the repo, and are listed in that same
// document's contents table — the placeholder withholds a real thing rather
// than illustrating an absent one, and it carries the item's REAL NAME, so it
// is a named locked row and not an anonymous grey bar.
//
// The second half of the warning still applies and is designed against: a
// locked row must not read as a failed load. Four things separate them, and
// none is decorative — a dashed border where a skeleton is solid, a padlock, a
// real name, and a Pro pill. The fifth is the absence of a shimmer: a pulsing
// placeholder is the single strongest "this is still loading" signal there is,
// which is why there is no animation anywhere in this component's CSS.

// Padlock. Decorative everywhere it is used — the surrounding copy already says
// the row is locked, so announcing it again is noise.
export function LockGlyph() {
  return (
    <svg className="lockt-glyph" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3" y="11" width="18" height="11" rx="2" ry="2" /><path d="M7 11V7a5 5 0 0 1 10 0v4" />
    </svg>
  )
}

// The one control a locked card carries: the way to Pro.
//
// Locked items are BLURRED, not greyed, and on hover or focus they show an
// "Upgrade to Pro" CTA that goes to /plans (every Pro CTA does, never a modal
// or checkout).
// It is a link to a page, not an action on the item, so the card is still
// incapable of copying, opening or handing off what it stands for. Named with
// the item, so a screen-reader user tabbing past three of them hears which one.
function UpgradeLink({ gate, name }) {
  return (
    <Link
      className="lockt-upgrade"
      to="/plans"
      aria-label={name ? `See what Pro adds: ${name}` : 'See what Pro adds'}
      onClick={() => { reportUpgradeGate(gate) }}
    >
      <LockGlyph />
      <span>See what Pro adds</span>
    </Link>
  )
}

// One placeholder standing in for a locked palette or gradient.
//
// With a `kind` ('palettes' or 'gradients') the card shows the row's own soft
// preview: a small committed PNG made from the server data
// (scripts/library/lockedThumbs.mjs). Every colour in it is shifted by a keyed
// amount before it is drawn, so even a perfect fit of the image gives back
// colours of the same family that are not the row's values
// (tests/unit/locked-thumbs.test.js runs that fit). The image is decoration (empty alt), addressed by the row's id,
// and has no path to copy, export or search; the card stays a link to /plans.
//
// Under it, and on its own without a `kind`, are four fixed decorative tints
// in the stylesheet, checked against every hex in src/data so that no tint is
// a withheld colour. If the image cannot load, the tints show instead.
export function LockedPaletteCard({ preview, kind, gate = 'library-locked-card' }) {
  const slots = Math.max(1, Number(preview.slots) || 1)
  const [thumbFailed, setThumbFailed] = useState(false)
  const thumb = kind && preview.id && !thumbFailed
    ? `/locked-previews/${encodeURIComponent(kind)}/${encodeURIComponent(preview.id)}.png`
    : null
  return (
    <div className={`lockt-card lockt-card--blur${thumb ? ' lockt-card--thumb' : ''}`}>
      <div className="lockt-stripes" aria-hidden="true">
        {Array.from({ length: slots }, (_, i) => (
          <span key={i} className="lockt-stripe" data-step={i % 4} />
        ))}
        {thumb && <img className="lockt-thumb" src={thumb} alt="" width="24" height="24" loading="lazy" decoding="async" onError={() => setThumbFailed(true)} />}
      </div>
      <div className="lockt-foot">
        <span className="lockt-name">{preview.label}</span>
        <span className="lockt-tag"><LockGlyph /> Pro</span>
      </div>
      <UpgradeLink gate={gate} name={preview.label} />
    </div>
  )
}

// The same placeholder in the Palette Builder's gallery popup, where the brand
// list is a row rather than a card. Non-interactive for the same reason: the
// real row's only action is "load this brand", which is exactly what is being
// withheld, so a disabled-looking button that raises a modal would be a second
// gate competing with the one below.
export function LockedPaletteRow({ preview }) {
  const slots = Math.max(1, Number(preview.slots) || 1)
  return (
    <div className="plb-varrow lockt-row">
      <span className="plb-strip lockt-rowstrip" aria-hidden="true">
        {Array.from({ length: slots }, (_, i) => (
          <span key={i} className="plb-strip-c lockt-rowcell" data-step={i % 4} />
        ))}
      </span>
      <span className="plb-varrow-name">{preview.label}</span>
      <span className="lockt-tag"><LockGlyph /> Pro</span>
    </div>
  )
}

// One placeholder standing in for a locked prompt.
//
// A prompt's TITLE is the idea being sold, so unlike a brand palette no label is
// passed and none is rendered. What is left is the tag set — already public, it
// is the library's own filter facet — and a skeleton sized by `slots`.
export function LockedPromptCard({ preview, gate = 'prompt-library-locked-card' }) {
  const slots = Math.max(1, Number(preview.slots) || 1)
  return (
    <div className="lockt-card lockt-card--prompt lockt-card--blur">
      <div className="lockt-lines" aria-hidden="true">
        {Array.from({ length: slots }, (_, i) => (
          <span key={i} className="lockt-line" data-step={i % 3} />
        ))}
      </div>
      <div className="lockt-foot">
        {preview.tags?.length
          ? <span className="lockt-tags">{preview.tags.slice(0, 2).map(t => <span key={t} className="lockt-tagchip">{t}</span>)}</span>
          : <span className="lockt-name lockt-name--muted">Community prompt</span>}
        <span className="lockt-tag"><LockGlyph /> Pro</span>
      </div>
      <UpgradeLink gate={gate} />
    </div>
  )
}

// One placeholder standing in for a locked icon group.
//
// The preview carries the group's name and how many icons it holds (`slots`),
// never an icon id, so the blurred area is a fixed row of neutral outline
// shapes drawn here — the same on every locked group — and nothing of the
// group's own glyphs is fetched or painted.
const GROUP_SHAPES = ['circle', 'square', 'arrow', 'circle', 'square', 'arrow', 'circle', 'square']
function PlaceholderShape({ kind }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {kind === 'circle' && <circle cx="12" cy="12" r="8" />}
      {kind === 'square' && <rect x="4" y="4" width="16" height="16" rx="3" />}
      {kind === 'arrow' && <path d="M5 12h14M13 6l6 6-6 6" />}
    </svg>
  )
}
// The whole card is the link to /plans (there is no separate button), and it
// has the open group card's shape: preview, then a footer of name over meta.
export function LockedIconGroupCard({ preview, gate = 'icon-group-locked-card' }) {
  const slots = Math.max(1, Number(preview.slots) || 1)
  return (
    <Link
      className="lockt-card lockt-card--blur lockt-card--group"
      to="/plans"
      aria-label={`${preview.label}, ${slots} icons. Pro: see plans`}
      onClick={() => { reportUpgradeGate(gate) }}
    >
      <div className="lockt-glyphs" aria-hidden="true">
        {GROUP_SHAPES.map((kind, i) => <PlaceholderShape key={i} kind={kind} />)}
      </div>
      <div className="lockt-foot">
        <span className="lockt-name">{preview.label}</span>
        <span className="lockt-metarow">
          <span className="lockt-meta">{slots} icons</span>
          <span className="lockt-tag"><LockGlyph /> Pro</span>
        </span>
      </div>
    </Link>
  )
}

// The wall. One heading, one honest sentence, one button.
//
// `gate` is required and is reported (reportUpgradeGate) on the click, so this
// wall is measured as itself. The button goes to /plans (every Pro CTA goes
// to /plans, never a modal or checkout).
export function LockedTeaseCta({ gate, heading, body, action }) {
  return (
    <div className="lockt-cta">
      <div className="lockt-cta-copy">
        <p className="lockt-cta-head">{heading}</p>
        <p className="lockt-cta-body">{body}</p>
        <ProPrice />
      </div>
      <Link
        className="btn btn-accent lockt-cta-btn"
        to="/plans"
        onClick={() => { reportUpgradeGate(gate) }}
      >
        {action}
      </Link>
    </div>
  )
}
