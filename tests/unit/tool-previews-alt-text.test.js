import test from 'node:test'
import assert from 'node:assert/strict'
import { imageHtml } from '../../src/components/tool-previews/alt-text/exports.js'

test('HTML uses escaped relative filename and current edited alt', () => {
  const item = { name: 'harbour & "boats".png', altText: '<Boat> & "crew"', previewUrl: 'data:image/png;base64,private' }
  assert.equal(imageHtml(item), '<img src="./harbour &amp; &quot;boats&quot;.png" alt="&lt;Boat&gt; &amp; &quot;crew&quot;">')
  assert.equal(imageHtml({ ...item, name: '../folder/boat.png', altText: 'Edited' }), '<img src="./boat.png" alt="Edited">')
  assert.equal(imageHtml({ ...item, name: "a'b.png", decorative: true }), '<img src="./a&#39;b.png" alt="">')
  assert.equal(imageHtml({ ...item, altText: '' }), '<img src="./harbour &amp; &quot;boats&quot;.png" alt="">')
})
