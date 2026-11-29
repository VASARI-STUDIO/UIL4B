// Draws the sanitised SVG of a glyph export as a PNG on the server, with resvg compiled to
// WebAssembly (@resvg/resvg-wasm): no native binary, so it runs the same on a Vercel
// serverless function as on a laptop. The browser never rasterises Pro art; it saves the
// bytes this returns.
//
// The module is compiled once per cold start and reused. The wasm file is read by a
// literal `new URL(..., import.meta.url)`, the one shape the deploy tracer follows into
// node_modules, so it ships with the function (vercel.json's includeFiles is full).
//
// Bounds on the work, because a render cannot be interrupted once it starts:
//   · the markup has already passed sanitiseSvgInline (no filters, images, text or scripts;
//     capped bytes, elements, depth and <use> count), so what is drawn is small and plain;
//   · the longest side is capped at PNG_MAX_PX, so the bitmap is at most ~16 MB of pixels;
//   · the caller times the whole request out upstream (the function's own limit).

import fs from 'node:fs/promises'
import { PNG_MAX_PX } from '../../../src/utils/iconDownload.js'

const WASM_URL = new URL('../../../node_modules/@resvg/resvg-wasm/index_bg.wasm', import.meta.url)

let ready = null

/** Loads and compiles the renderer once. A failed load is not kept, so the next request tries again. */
function loadRenderer() {
  if (!ready) {
    ready = (async () => {
      const [{ initWasm, Resvg }, bytes] = await Promise.all([
        import('@resvg/resvg-wasm'),
        fs.readFile(WASM_URL),
      ])
      await initWasm(bytes)
      return Resvg
    })().catch((err) => { ready = null; throw err })
  }
  return ready
}

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]

/**
 * `svg` is sanitised markup whose root already carries the target width and height
 * (sizeRoot). Resolves to `{ base64, width, height }`, or null when the markup cannot
 * be drawn or would draw a bitmap past PNG_MAX_PX on either side. Rejects only when
 * the renderer itself cannot load, which the caller reports as a server fault.
 */
export async function renderPng(svg, px) {
  const Resvg = await loadRenderer()
  let resvg
  try {
    resvg = new Resvg(svg, { fitTo: { mode: 'width', value: px }, font: { loadSystemFonts: false } })
    // A tall, thin viewBox keeps its proportions, so its height can run far past `px`.
    if (!(resvg.width > 0) || !(resvg.height > 0)) return null
    const scale = px / resvg.width
    if (Math.round(resvg.height * scale) > PNG_MAX_PX) return null
    const image = resvg.render()
    const bytes = image.asPng()
    const out = { base64: Buffer.from(bytes).toString('base64'), width: image.width, height: image.height }
    image.free()
    return PNG_SIGNATURE.every((b, i) => bytes[i] === b) ? out : null
  } catch {
    return null
  } finally {
    resvg?.free()
  }
}
