// A piece's "Open in Palette Builder" carries its colours. Without them the builder opens on a random palette.
import test from 'node:test'
import assert from 'node:assert/strict'
import { SHOWCASE_PIECES } from '../../src/data/communityShowcase.js'
import { paletteBuilderUrl } from '../../src/data/paletteGallery.js'
import { colorsFromSearch } from '../../src/utils/paletteDefaults.js'

test('every brand guide, UI kit and palette piece carries colours the builder can read back', () => {
  const pieces = SHOWCASE_PIECES.filter((p) => ['Brand guide', 'UI kit', 'Palette'].includes(p.kind))
  assert.ok(pieces.length > 0)
  for (const piece of pieces) {
    assert.ok(piece.colours?.length > 1, `${piece.id} has no colours to open`)
    assert.deepEqual(colorsFromSearch(new URL(paletteBuilderUrl(piece.colours), 'https://example.test').search), [...piece.colours].map((c) => c.toUpperCase()), piece.id)
  }
})
