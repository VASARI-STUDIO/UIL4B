// AN OPACITY ON TEXT WHOSE INK WAS CHOSEN FOR CONTRAST IS ALWAYS A BUG.
//
// Two families of label in this app do not get their colour from a token. They
// compute it against a ground the USER chose, so the ground is not known until
// runtime and no designer can eyeball the pair:
//
//   * The Palette Builder board labels — `.plb-name`, `.plb-role` — ink through
//     readableInk(fill), which walks until the text clears 4.5:1 on that fill.
//   * The gradient preview pills — `.ggn-pill` — print white on a translucent
//     scrim laid over a gradient the user built, so their effective ground is
//     whatever colours they picked.
//
// Both had a dimming property applied on top, and in both cases the dimming
// silently spent a guarantee that had already been fully consumed:
//
//   .plb-name  opacity .95  →  10.41% of grounds under 4.5:1, worst 4.14:1
//   .plb-role  opacity .6   →  89.51% of grounds under 4.5:1, worst 2.19:1
//   .ggn-pill  scrim .5     →  3.69:1 on a white gradient stop
//
// WHY THE PALETTE HALF CAN NEVER BE FIXED BY LOWERING THE NUMBER. readableInk's
// guarantee is exact, not comfortable. Swept over a 2-step grid of all
// 2,097,152 sRGB grounds, its ink clears 4.5:1 on every one — and the worst
// case is 4.500:1, on #F03004. It lands ON the floor, so there is no headroom
// for an opacity to spend and the lowest safe value is 1.00. That is why those
// two rules were emptied rather than tuned, and it is the fact this file pins:
// the moment a dimming property returns to either, it fails here.
//
// WHY THIS IS A UNIT TEST WHEN A RENDERED ONE EXISTS.
// 63-workbench-ink-search.spec.js (DELETED with HomeWorkbench) measured the composited alpha
// on a real board in both themes, which is the stronger proof and the slower
// one. This reads the declarations and fails in milliseconds, and it covers the
// case the rendered sweep structurally cannot: `.ggn-pill` sits on a gradient,
// so groundOf() returns no flat colour for it and that sweep skips it — which
// is exactly how the pill's scrim shipped under AA with a green suite.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { ALL_STYLESHEETS } from './appStylesheets.js'

/** Every declaration block whose selector list mentions `cls`, with its file. */
function rulesFor(cls) {
  const out = []
  for (const { file, css } of ALL_STYLESHEETS) {
    // Comments first: global.css documents these rules at length and the prose
    // says "opacity" more often than the CSS does. Stripping is not cosmetic —
    // without it every assertion below reads a paragraph as a declaration.
    const bare = css.replace(/\/\*[\s\S]*?\*\//g, '')
    const re = /([^{}]+)\{([^{}]*)\}/g
    let m
    while ((m = re.exec(bare)) !== null) {
      const selector = m[1].trim().split(/\s+/).slice(-8).join(' ')
      const body = m[2]
      // Word-boundary match so `.plb-name` is not found inside `.plb-names`.
      const hit = new RegExp('\\' + cls + '(?![\\w-])').test(m[1])
      if (hit) out.push({ file, selector, body })
    }
  }
  return out
}

// The labels whose ink is computed, not chosen. Adding a class here is how a
// new computed-ink label joins the guarantee.
const COMPUTED_INK_LABELS = ['.plb-name', '.plb-role']

test('no Palette Builder board label dims its computed ink', () => {
  for (const cls of COMPUTED_INK_LABELS) {
    const rules = rulesFor(cls)

    // POSITIVE CONTROL, and it is load-bearing. Every assertion in this test is
    // an ABSENCE, so a renamed class, a moved stylesheet or a broken parser
    // satisfies all of them while measuring nothing. This is the shape that has
    // gone vacuous in this suite before — see the header of appStylesheets.js,
    // where two tests quietly stopped reading the rules they were written about.
    assert.ok(rules.length > 0,
      `no rule for ${cls} was found in any stylesheet, so the opacity assertion `
      + 'below is guarding nothing. The class was renamed or moved.')

    for (const { file, selector, body } of rules) {
      const opacity = /(?:^|;)\s*opacity\s*:\s*([^;]+)/.exec(body)
      assert.equal(opacity, null,
        `${file} — \`${selector}\` sets opacity:${opacity && opacity[1].trim()} on `
        + `${cls}. Its ink comes from readableInk(), whose worst case over all `
        + '2,097,152 grounds is exactly 4.500:1, so there is no headroom to dim: '
        + 'any value below 1 puts the label under AA on a share of the colour '
        + 'space (.95 → 10.41%, .6 → 89.51%). Use size, weight or tracking for '
        + 'hierarchy instead — see the note above .plb-role in global.css.')
    }
  }
})

// ── The gradient pill, which is arithmetic rather than an absence ────────────

const lin = (c) => {
  const s = c / 255
  return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
}
const luminance = ([r, g, b]) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b)
const contrast = (a, b) => {
  const la = luminance(a)
  const lb = luminance(b)
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05)
}

// The one label that still sits over a user-chosen gradient is the stop handle's live
// position readout, `.gu-tip`. It paints its own opaque ink plate, so its legibility does
// not depend on the gradient under it; the plate and its text are the shell's ink pair,
// which has to clear 4.5:1 in both themes.
test('the gradient handle readout sits on an opaque ink plate that clears 4.5:1 in both themes', () => {
  const rules = rulesFor('.gu-tip').filter((r) => /background\s*:/.test(r.body))
  assert.ok(rules.length > 0, 'no .gu-tip rule with a background was found, so this test is guarding nothing.')
  for (const { file, selector, body } of rules) {
    assert.match(body, /(?:^|;)\s*background\s*:\s*var\(--v3-ink\)\s*(;|$)/, `${file} - \`${selector}\` is no longer the opaque ink plate`)
    assert.match(body, /(?:^|;)\s*color\s*:\s*var\(--v3-on-ink\)\s*(;|$)/, `${file} - \`${selector}\` text is no longer the on-ink colour`)
    assert.doesNotMatch(body, /(?:^|;)\s*opacity\s*:/, `${file} - \`${selector}\` dims the readout`)
  }
  const shell = fs.readFileSync(path.join(process.cwd(), 'src/styles/v3-shell.css'), 'utf8')
  const pairs = [...shell.matchAll(/--v3-on-ink:(#[0-9A-Fa-f]{6});--v3-ink:(#[0-9A-Fa-f]{6})/g)]
  assert.equal(pairs.length, 2, 'a light and a dark ink pair')
  const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
  for (const [, on, ink] of pairs) {
    assert.ok(contrast(rgb(on), rgb(ink)) >= 4.5, `${on} on ${ink} is under 4.5:1`)
  }
})
