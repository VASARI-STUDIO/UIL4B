import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'
import { glyphPngBlob } from '../../src/utils/glyphExport.js'

const source = (path) => readFileSync(new URL(`../../src/${path}`, import.meta.url), 'utf8')

test('button library Pro controls open the prompt for the attempted feature', () => {
  const code = source('components/library/ButtonLibraryDialog.jsx')
  const lock = code.slice(code.indexOf('function ProLock('), code.indexOf('function EditGroup('))
  const handler = lock.match(/onClick=\{([^\n]+)\}>/)[1]
  const setup = lock.match(/function ProLock\([^)]*\) \{([\s\S]*?) {2}return \(/)[1]
  for (const gate of ['button-library-prompt', 'button-library-quick-edits']) {
    const prompts = []
    const click = vm.runInNewContext(`(() => { ${setup}; return (${handler}) })()`, {
      gate, title: 'Feature title', body: 'Feature description',
      reportUpgradeGate() {}, useProModal: () => ({ openProModal: options => prompts.push(options) }),
    })
    click()
    assert.equal(prompts.length, 1)
    assert.equal(prompts[0].gate, gate)
    assert.equal(prompts[0].title, 'Feature title')
    assert.equal(prompts[0].subtitle, 'Feature description')
  }
})

test('JSON-LD copy keeps closing script text inside its JSON value', () => {
  const code = source('components/seo/SchemaGenerator.jsx')
  const start = code.indexOf('  const json = useMemo(() => {')
  const end = code.indexOf('  const copy =', start)
  const fields = { name: '</script><p>My business & shop</p>', url: 'https://example.com' }
  const script = vm.runInNewContext(`${code.slice(code.indexOf('function clean('), code.indexOf('// Module-level'))}
    ${code.slice(start, end)}; json`, {
    useMemo: (fn) => fn(), type: 'WebSite', f: fields, faqs: [],
  })
  assert.equal((script.match(/<\/script>/gi) || []).length, 1)
  const json = script.slice(script.indexOf('\n') + 1, script.lastIndexOf('\n'))
  assert.equal(JSON.parse(json).name, fields.name)
  assert.equal(JSON.parse(json).url, fields.url)
})

test('malformed glyph PNG base64 returns no file without throwing', () => {
  assert.equal(glyphPngBlob({ png: 'iVBORw0KGgo!!!' }), null)
})

test('frame extraction rejects a stalled encoder and accepts a matching blob', async () => {
  const code = source('pages/FileConverter.jsx')
  const helper = code.slice(code.indexOf('function canvasBlob('), code.indexOf('//', code.indexOf('function canvasBlob(')))
  const start = code.indexOf('          const blob =', code.indexOf('while (t < to'))
  const end = code.indexOf("          // toBlob can't", start)
  const encode = vm.runInNewContext(`${helper}
    async function encode(canvas) { ${code.slice(start, end)} return blob }; encode`, {
    Promise, Error, ENCODE_TIMEOUT_MS: 1,
    setTimeout, clearTimeout,
    fmt: { id: 'image/png', label: 'PNG' }, q: undefined,
    blobMatches: (blob, type) => blob?.type === type,
  })
  const stalled = encode({ toBlob() {} }).then(() => 'resolved', (err) => err.message)
  const result = await Promise.race([stalled, new Promise(resolve => setTimeout(() => resolve('still pending'), 50))])
  assert.equal(result, 'PNG export timed out')
  const png = new Blob(['frame'], { type: 'image/png' })
  assert.equal(await encode({ toBlob(done) { done(png) } }), png)
  await assert.rejects(encode({ toBlob(done) { done(null) } }), /not supported/)
})

for (const [path, name, value, expected] of [
  ['components/discover/PaletteGalleryGrid.jsx', 'copyHex', '#123456', '#123456'],
  ['components/discover/PaletteGalleryGrid.jsx', 'copyText', ':root { --colour: #123456; }', ':root { --colour: #123456; }'],
  ['components/discover/GradientGalleryGrid.jsx', 'copyCss', { name: 'Sample', css: 'linear-gradient(red, blue)' }, 'background: linear-gradient(red, blue);'],
]) {
  test(`${name} in ${path} handles an unavailable clipboard and copies the requested value`, async () => {
    const code = source(path)
    const start = code.indexOf(`  const ${name} = useCallback(`)
    const end = code.indexOf('  }, [toast])', start) + '  }, [toast])'.length
    for (const clipboard of [undefined, { writeText() { throw new Error('blocked') } }, { writeText: () => Promise.reject(new Error('denied')) }]) {
      const notices = []
      const copy = vm.runInNewContext(`${code.slice(start, end)}; ${name}`, {
        useCallback: fn => fn, navigator: { clipboard },
        toast: text => notices.push(text), gradientItemCss: g => g.css,
      })
      await copy(value, 'Copied CSS')
      assert.deepEqual(notices, ['Failed to copy'])
    }
    let written
    const copy = vm.runInNewContext(`${code.slice(start, end)}; ${name}`, {
      useCallback: fn => fn, navigator: { clipboard: { writeText: async text => { written = text } } },
      toast() {}, gradientItemCss: g => g.css,
    })
    await copy(value, 'Copied CSS')
    assert.equal(written, expected)
  })
}

for (const [path, name, payload] of [
  ['components/seo/MetaInspector.jsx', 'copyTags', 'tags'],
  ['components/seo/SchemaGenerator.jsx', 'copy', 'json'],
]) {
  test(`${path} clipboard fallback reports failures without throwing`, async () => {
    const code = source(path)
    const start = code.indexOf(`  const ${name} =`)
    const end = code.indexOf('\n  }', start) + '\n  }'.length
    for (const clipboard of [undefined, { writeText() { throw new Error('blocked') } }, { writeText: () => Promise.reject(new Error('denied')) }]) {
      const notices = []
      const copy = vm.runInNewContext(`${code.slice(start, end)}; ${name}`, {
        onCopy: undefined, navigator: { clipboard }, [payload]: 'example code', toast: text => notices.push(text),
      })
      await copy()
      assert.deepEqual(notices, ['Failed to copy'])
    }
    let written
    const copy = vm.runInNewContext(`${code.slice(start, end)}; ${name}`, {
      onCopy: undefined, [payload]: 'example code', toast() {},
      navigator: { clipboard: { writeText: async text => { written = text } } },
    })
    await copy()
    assert.equal(written, 'example code')
  })
}
