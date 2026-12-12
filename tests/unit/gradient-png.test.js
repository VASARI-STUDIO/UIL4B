// Gradient to PNG: the size rules, the geometry each gradient kind paints, and the
// paint and render calls against a recording stand-in for a canvas 2D context.
import test from 'node:test'
import assert from 'node:assert/strict'
import {
  PNG_PRESET_SIZES, PNG_SCALES, MAX_PNG_SIDE, pngSizeFor, customPngSize, meshBlurFor,
  grainScaleFor, pngFileName, gradientPlan, paintGradient, paintGrain, renderPng,
} from '../../src/utils/gradientPng.js'

const stop = (c, p, a = 1) => ({ c, p, a })
const base = {
  type: 'linear', angle: 90, cx: 50, cy: 50, shape: 'ellipse', reach: 'farthest-corner', blend: 'srgb',
  stops: [stop('#000000', 0), stop('#FFFFFF', 100)], points: [], base: '#000000', softness: 60, grain: 'off', wash: 100,
}

test('every size at 1x is the base size', () => {
  for (const [w, h] of PNG_PRESET_SIZES) assert.deepEqual(pngSizeFor([w, h], 1), { w, h, capped: false })
})

test('every size at 2x and 4x doubles or quadruples both sides until a side passes 8000', () => {
  const expected = {
    '1080x1080': [[2160, 2160, false], [4320, 4320, false]],
    '1080x1350': [[2160, 2700, false], [4320, 5400, false]],
    '1920x1080': [[3840, 2160, false], [7680, 4320, false]],
    '1170x2532': [[2340, 5064, false], [3697, 8000, true]],
    '1024x1024': [[2048, 2048, false], [4096, 4096, false]],
  }
  assert.deepEqual(PNG_SCALES, [1, 2, 4])
  for (const [w, h] of PNG_PRESET_SIZES) {
    const [x2, x4] = expected[`${w}x${h}`]
    assert.deepEqual(pngSizeFor([w, h], 2), { w: x2[0], h: x2[1], capped: x2[2] }, `${w}x${h} x2`)
    assert.deepEqual(pngSizeFor([w, h], 4), { w: x4[0], h: x4[1], capped: x4[2] }, `${w}x${h} x4`)
  }
})

test('a capped size keeps its ratio and puts the longer side at exactly 8000', () => {
  const { w, h } = pngSizeFor([2000, 1000], 8)
  assert.deepEqual([w, h], [8000, 4000])
  assert.equal(MAX_PNG_SIDE, 8000)
})

test('a custom size is whole pixels, 1 to 8000 on each side', () => {
  assert.deepEqual(customPngSize(0, 99999), [1, 8000])
  assert.deepEqual(customPngSize(-5, 8000), [1, 8000])
  assert.deepEqual(customPngSize(100.6, 200.4), [101, 200])
  assert.deepEqual(customPngSize('abc', undefined), [1, 1])
})

test('the mesh blur is 12 at 1080 wide and grows in proportion', () => {
  assert.equal(meshBlurFor(1080), 12)
  assert.equal(meshBlurFor(2160), 24)
  assert.equal(meshBlurFor(540), 6)
})

test('grain scale is 1 up to 1080 wide, then in proportion; the file name carries the size', () => {
  assert.equal(grainScaleFor(500), 1)
  assert.equal(grainScaleFor(2160), 2)
  assert.equal(pngFileName('kelp', 1080, 1350), 'gradient-kelp-1080x1350.png')
})

test('a linear plan runs the gradient line across the box, with stops at 0 and 1', () => {
  const plan = gradientPlan({ ...base, angle: 90 }, 200, 100)
  assert.equal(plan.kind, 'linear')
  assert.deepEqual([plan.x0, plan.y0, plan.x1, plan.y1].map(Math.round), [0, 50, 200, 50])
  assert.deepEqual(plan.stops, [
    { offset: 0, colour: 'rgba(0,0,0,1.000)' },
    { offset: 1, colour: 'rgba(255,255,255,1.000)' },
  ])
})

test('a Perceived blend adds a stop every 5%', () => {
  const plan = gradientPlan({ ...base, blend: 'oklch' }, 200, 100)
  assert.equal(plan.stops.length, 21)
})

test('a radial plan is a unit circle scaled to the CSS radii', () => {
  const plan = gradientPlan({ ...base, type: 'radial', shape: 'ellipse' }, 200, 100)
  assert.equal(plan.kind, 'radial')
  assert.deepEqual([plan.cx, plan.cy], [100, 50])
  assert.equal(plan.rx.toFixed(1), '141.4')
  assert.equal(plan.ry.toFixed(1), '70.7')
})

test('a conic plan starts at the top: angle 0 is -90 degrees on a canvas', () => {
  const plan = gradientPlan({ ...base, type: 'conic', angle: 0, cx: 25, cy: 75 }, 400, 200)
  assert.equal(plan.kind, 'conic')
  assert.equal(plan.angle, -Math.PI / 2)
  assert.deepEqual([plan.x, plan.y], [100, 150])
})

test('a mesh plan has one layer per point, in order, and a blur that follows the width', () => {
  const mesh = {
    ...base, type: 'mesh', softness: 0, base: '#101010',
    points: [{ c: '#FF0000', x: 50, y: 50 }, { c: '#00FF00', x: 0, y: 0 }, { c: '#0000FF', x: 100, y: 100 }],
  }
  const plan = gradientPlan(mesh, 1080, 1080)
  assert.equal(plan.kind, 'mesh')
  assert.equal(plan.base, '#101010')
  assert.equal(plan.blur, 12)
  assert.deepEqual(plan.layers.map((l) => l.rgb), [[255, 0, 0], [0, 255, 0], [0, 0, 255]])
  assert.deepEqual([plan.layers[0].x, plan.layers[0].y], [540, 540])
  // Radius is 35% of the farthest corner: from the centre of 1080 square that is 540 * sqrt2.
  assert.equal(plan.layers[0].r.toFixed(2), (0.35 * 540 * Math.SQRT2).toFixed(2))
  assert.equal(gradientPlan(mesh, 1080, 1080, { blur: false }).blur, 0)
})

// A context that records what is drawn. Gradients and canvases are plain objects.
function recorder() {
  const calls = []
  const ctx = {
    calls,
    fillStyle: null,
    filter: 'none',
    save: () => calls.push(['save']),
    restore: () => calls.push(['restore']),
    translate: (...a) => calls.push(['translate', ...a]),
    scale: (...a) => calls.push(['scale', ...a]),
    fillRect: (...a) => calls.push(['fillRect', ...a]),
    drawImage: (...a) => calls.push(['drawImage', a[1], a[2]]),
    createLinearGradient: (...a) => { const g = { kind: 'linear', args: a, stops: [], addColorStop: (o, c) => g.stops.push([o, c]) }; return g },
    createRadialGradient: (...a) => { const g = { kind: 'radial', args: a, stops: [], addColorStop: (o, c) => g.stops.push([o, c]) }; return g },
    createConicGradient: (...a) => { const g = { kind: 'conic', args: a, stops: [], addColorStop: (o, c) => g.stops.push([o, c]) }; return g },
  }
  return ctx
}
const canvases = []
const makeCanvas = (w, h) => {
  const ctx = recorder()
  const canvas = { width: w, height: h, getContext: () => ctx, ctx }
  canvases.push(canvas)
  return canvas
}

test('paintGradient fills a linear gradient across the whole box', () => {
  const ctx = recorder()
  paintGradient(ctx, 200, 100, base)
  const fill = ctx.calls.find((c) => c[0] === 'fillRect')
  assert.deepEqual(fill, ['fillRect', 0, 0, 200, 100])
  assert.equal(ctx.fillStyle.kind, 'linear')
  assert.deepEqual(ctx.fillStyle.stops.map((s) => s[0]), [0, 1])
})

test('paintGradient scales a unit radial gradient and fills the whole box', () => {
  const ctx = recorder()
  paintGradient(ctx, 200, 100, { ...base, type: 'radial' })
  assert.equal(ctx.fillStyle.kind, 'radial')
  assert.deepEqual(ctx.fillStyle.args, [0, 0, 0, 0, 0, 1])
  assert.deepEqual(ctx.calls.find((c) => c[0] === 'translate'), ['translate', 100, 50])
  const [, sx, sy] = ctx.calls.find((c) => c[0] === 'scale')
  assert.equal(sx.toFixed(1), '141.4')
  assert.equal(sy.toFixed(1), '70.7')
})

test('paintGradient makes a conic gradient from the plan angle and centre', () => {
  const ctx = recorder()
  paintGradient(ctx, 200, 100, { ...base, type: 'conic', angle: 90 })
  assert.equal(ctx.fillStyle.kind, 'conic')
  assert.deepEqual(ctx.fillStyle.args, [0, 100, 50])
})

test('a mesh paints on a padded tile, then blurs it back onto the canvas', () => {
  const ctx = recorder()
  canvases.length = 0
  const mesh = { ...base, type: 'mesh', points: [{ c: '#FF0000', x: 20, y: 20 }, { c: '#00FF00', x: 80, y: 20 }, { c: '#0000FF', x: 50, y: 80 }] }
  paintGradient(ctx, 1080, 1080, mesh, { makeCanvas })
  assert.equal(canvases.length, 1)
  // 12px blur, padded by twice that on every side.
  assert.deepEqual([canvases[0].width, canvases[0].height], [1128, 1128])
  const drawn = canvases[0].ctx.calls.filter((c) => c[0] === 'fillRect')
  assert.equal(drawn.length, 4)
  assert.ok(ctx.calls.some((c) => c[0] === 'drawImage' && c[1] === -24 && c[2] === -24))
})

test('a mesh with the blur off paints straight onto the canvas', () => {
  const ctx = recorder()
  canvases.length = 0
  const mesh = { ...base, type: 'mesh', points: [{ c: '#FF0000', x: 20, y: 20 }, { c: '#00FF00', x: 80, y: 20 }, { c: '#0000FF', x: 50, y: 80 }] }
  paintGradient(ctx, 400, 300, mesh, { blur: false, makeCanvas })
  assert.equal(canvases.length, 0)
  assert.equal(ctx.calls.filter((c) => c[0] === 'fillRect').length, 4)
})

test('renderPng returns a canvas of exactly the size asked for, painted with the state', () => {
  canvases.length = 0
  const canvas = renderPng(base, 321, 123, { makeCanvas })
  assert.deepEqual([canvas.width, canvas.height], [321, 123])
  assert.ok(canvas.ctx.calls.some((c) => c[0] === 'fillRect' && c[3] === 321 && c[4] === 123))
})

test('renderPng paints the App screen wash, so the stops are not the raw colours', () => {
  const state = { ...base, stops: [stop('#000000', 0), stop('#000000', 100)], wash: 0 }
  const canvas = renderPng(state, 100, 100, { makeCanvas, use: 'app' })
  const colours = canvas.ctx.fillStyle.stops.map((s) => s[1])
  assert.ok(colours.every((c) => c !== 'rgba(0,0,0,1.000)'))
})

test('grain is laid over the canvas with overlay, and not at all when off', () => {
  const had = Object.getOwnPropertyDescriptor(globalThis, 'DOMMatrix')
  globalThis.DOMMatrix = class { scale(k) { this.k = k; return this } }
  try {
    const patterns = []
    const ctx = recorder()
    ctx.createPattern = () => { const p = { setTransform: (m) => { p.m = m } }; patterns.push(p); return p }
    const ops = []
    ctx.fillRect = () => ops.push(ctx.globalCompositeOperation)
    const tileMaker = () => ({ getContext: () => ({ createImageData: () => ({ data: new Uint8ClampedArray(128 * 128 * 4) }), putImageData() {} }) })
    paintGrain(ctx, 2160, 100, 'off', { makeCanvas: tileMaker, rand: () => 0.5 })
    assert.equal(patterns.length, 0)
    paintGrain(ctx, 2160, 100, 'fine', { makeCanvas: tileMaker, rand: () => 0.5 })
    assert.equal(patterns.length, 1)
    assert.equal(patterns[0].m.k, 2)
    assert.deepEqual(ops, ['overlay'])
  } finally {
    if (had) Object.defineProperty(globalThis, 'DOMMatrix', had)
    else delete globalThis.DOMMatrix
  }
})
