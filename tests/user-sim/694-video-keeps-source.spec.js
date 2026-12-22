// FILE CONVERTER, VIDEO TAB: A VIDEO FILE KEEPS THE CLIP'S OWN SIZE AND FRAME RATE.
//
// Each test makes a clip with the pinned engine in a separate Node process,
// converts it in the page, and reads the saved file back with that same
// process: its size, its frame rate and how many frames decode.
//
// BREAK (mediaEncode.js):
//   - keepsSource(): return false -> every "keeps" test goes red.
//   - widthPlan(): return SMALL_WIDTH without the Math.min -> the small GIF test goes red.
//   - encoderArgs(): drop '-fps_mode', 'vfr' -> the browser recording test goes red.
//   - matroskaRate(): return 0 -> the "says its rate" test goes red.
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { test, expect } from './base.js'
import { chooseMenuOption, go, watch } from './helpers.js'
import { openGroup } from './converter-rail-helpers.js'
import { add, clip as recordedClip, serveCore } from './converter-phone-helpers.js'

const PERSONA = 'someone converting a video who expects the same video back'
const CORE = path.join(process.cwd(), 'node_modules', '@ffmpeg', 'core', 'dist', 'esm')

// The core is built for a web worker, so it is given the few globals it looks
// for, in a process of its own.
const RUNNER = `
import fs from 'node:fs'
const { url, wasm, inputs, args, output } = JSON.parse(process.argv[2])
globalThis.self = globalThis
globalThis.WorkerGlobalScope = function () {}
globalThis.location = { href: 'http://localhost/' }
const urls = Buffer.from(JSON.stringify({ wasmURL: 'x', workerURL: 'x' })).toString('base64')
const core = await (await import(url)).default({ wasmBinary: fs.readFileSync(wasm), mainScriptUrlOrBlob: 'http://localhost/#' + urls })
const log = []
core.setLogger(({ message }) => log.push(message))
for (const [name, file] of inputs) core.FS.writeFile(name, fs.readFileSync(file))
const code = core.exec(...args)
if (code === 0 && output) fs.writeFileSync(output[1], core.FS.readFile(output[0]))
fs.writeFileSync(process.argv[3], JSON.stringify({ code, log }))
`

function engine(info, job) {
  const script = info.outputPath('engine.mjs')
  const report = info.outputPath('engine.json')
  fs.writeFileSync(script, RUNNER)
  execFileSync(process.execPath, [script, JSON.stringify({
    url: pathToFileURL(path.join(CORE, 'ffmpeg-core.js')).href, wasm: path.join(CORE, 'ffmpeg-core.wasm'), inputs: [], ...job,
  }), report], { stdio: 'ignore' })
  const { code, log } = JSON.parse(fs.readFileSync(report, 'utf8'))
  expect(code, log.slice(-5).join('\n')).toBe(0)
  return log.join('\n')
}

const CODEC = {
  mp4: ['-c:v', 'libx264', '-preset', 'ultrafast', '-pix_fmt', 'yuv420p'],
  webm: ['-c:v', 'libvpx', '-b:v', '1M', '-deadline', 'realtime', '-cpu-used', '8'],
  gif: [],
}
const MIME = { mp4: 'video/mp4', webm: 'video/webm', gif: 'image/gif' }

/** A moving test picture as a file to drop on the page. */
function make(info, ext, size, fps, seconds) {
  const name = `clip.${ext}`
  const file = info.outputPath(name)
  engine(info, { args: ['-f', 'lavfi', '-i', `testsrc=s=${size}:r=${fps}:d=${seconds}`, ...CODEC[ext], name], output: [name, file] })
  return { name, mimeType: MIME[ext], buffer: fs.readFileSync(file) }
}

/** What a saved file really is: width, height, the rate it gives and the frames that decode. */
function read(info, bytes, ext) {
  const file = info.outputPath(`saved.${ext}`)
  fs.writeFileSync(file, bytes)
  const log = engine(info, { inputs: [[`in.${ext}`, file]], args: ['-i', `in.${ext}`, '-an', '-fps_mode', 'passthrough', '-f', 'null', '-'] })
  const [, w, h] = /Video:.*?, (\d+)x(\d+)/.exec(log)
  return {
    w: +w, h: +h,
    fps: Number(/([\d.]+) fps/.exec(log)?.[1]),
    frames: Number([...log.matchAll(/frame=\s*(\d+)/g)].pop()[1]),
  }
}

async function openWith(page, file) {
  watch(page, PERSONA)
  await serveCore(page)
  await go(page, '/create/file-converter')
  await page.getByRole('tab', { name: 'Video', exact: true }).click()
  await add(page, file)
  await expect(page.locator('.fc-consequence')).not.toHaveText('Reading the file…', { timeout: 15_000 })
}

async function save(page, label) {
  await page.getByRole('button', { name: `Convert to ${label}`, exact: true }).click()
  const media = page.locator('.fc-result-media')
  await expect(media).toBeVisible({ timeout: 150_000 })
  const data = await media.evaluate(async (el) => {
    const bytes = new Uint8Array(await (await fetch(el.src)).arrayBuffer())
    let text = ''
    for (let i = 0; i < bytes.length; i += 0x8000) text += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
    return btoa(text)
  })
  return Buffer.from(data, 'base64')
}

const pick = (page, label) => chooseMenuOption(page, page.locator('#fc-vid-format'), { label })
const fps = (page) => page.locator('#fc-vid-fps')
const width = (page) => page.locator('#fc-vid-width')

for (const [w, h] of [[1920, 1080], [320, 240], [1080, 1920]]) {
  for (const [from, to, label] of [['mp4', 'mp4', 'MP4 (H.264)'], ['webm', 'webm', 'WebM (VP8)']]) {
    test(`a ${w} x ${h} 30 fps ${from} saved as ${to} keeps its size, rate and frames`, async ({ page }, info) => {
      test.setTimeout(200_000)
      await openWith(page, make(info, from, `${w}x${h}`, 30, 0.5))
      await pick(page, label)
      expect(read(info, await save(page, label), to)).toEqual({ w, h, fps: 30, frames: 15 })
    })
  }
}

test('a 60 fps clip stays 60 fps', async ({ page }, info) => {
  test.setTimeout(120_000)
  await openWith(page, make(info, 'webm', '160x90', 60, 0.5))
  await pick(page, 'MP4 (H.264)')
  expect(read(info, await save(page, 'MP4 (H.264)'), 'mp4')).toEqual({ w: 160, h: 90, fps: 60, frames: 30 })
})

test('a clip recorded in a browser is not filled with copies of its frames', async ({ page }, info) => {
  test.setTimeout(120_000)
  await openWith(page, { name: 'blank.webm', mimeType: 'video/webm', buffer: make(info, 'webm', '64x64', 10, 0.5).buffer })
  const recorded = await recordedClip(page)
  await page.getByRole('button', { name: 'Choose different file' }).click()
  await add(page, recorded)
  await pick(page, 'MP4 (H.264)')
  await openGroup(page, 'Size')
  await expect(fps(page)).toHaveValue('Same as video')
  const saved = read(info, await save(page, 'MP4 (H.264)'), 'mp4')
  const source = read(info, recorded.buffer, 'webm')
  expect(source.frames).toBeGreaterThan(10)
  expect(saved.frames).toBeLessThanOrEqual(source.frames)
  expect(saved.frames).toBeGreaterThanOrEqual(source.frames - 1)
})

test('a GIF of a small clip is not enlarged', async ({ page }, info) => {
  test.setTimeout(120_000)
  await openWith(page, make(info, 'webm', '120x80', 10, 0.5))
  await expect(page.locator('.fc-consequence')).toContainText('120 × 80 px')
  const saved = read(info, await save(page, 'GIF'), 'gif')
  expect([saved.w, saved.h]).toEqual([120, 80])
})

test('the fields say what will happen, and a typed number holds for every format', async ({ page }, info) => {
  await openWith(page, make(info, 'webm', '640x360', 25, 0.5))
  await openGroup(page, 'Size')
  const size = page.getByRole('tab', { name: /^Size/ })
  await expect(size).not.toHaveAttribute('data-edited')
  await expect(width(page)).toHaveValue('480')
  await expect(fps(page)).toHaveValue('10')
  await pick(page, 'MP4 (H.264)')
  await expect(width(page)).toHaveValue('640')
  await expect(fps(page)).toHaveValue('25')
  await expect(size).not.toHaveAttribute('data-edited')

  await width(page).fill('800')
  await width(page).blur()
  await fps(page).fill('12')
  await fps(page).blur()
  await expect(page.locator('.fc-consequence')).toContainText('800 × 450 px')
  await expect(size).toHaveAttribute('data-edited', 'true')
  await pick(page, 'GIF')
  await expect(width(page)).toHaveValue('800')
  await expect(fps(page)).toHaveValue('12')

  await width(page).fill('')
  await width(page).blur()
  await fps(page).fill('')
  await fps(page).blur()
  await expect(width(page)).toHaveValue('480')
  await expect(fps(page)).toHaveValue('10')
})

// ── SEE-THROUGH FRAMES AND ANIMATED FILES ON THE IMAGE TAB ─────────────────
// BREAK:
//   - clearBetweenFrames(): return the bytes unchanged -> the GIF test goes red.
//   - encoderArgs(): always 'libwebp_anim' -> the WebP test goes red.
//   - isAnimatedFile(): return false -> the Image tab note test goes red.

/** A 32 x 32 PNG: all red, or blue on the left half and see-through on the right. */
async function frame(page, name, half) {
  const url = await page.evaluate((half) => {
    const c = document.createElement('canvas')
    c.width = c.height = 32
    const g = c.getContext('2d')
    g.fillStyle = half ? '#0000ff' : '#c81e1e'
    g.fillRect(0, 0, half ? 16 : 32, 32)
    return c.toDataURL('image/png')
  }, half)
  return { name, mimeType: 'image/png', buffer: Buffer.from(url.split(',')[1], 'base64') }
}

/** The colour at the left and right of each decoded frame, as the browser shows it. */
const decode = (page, bytes, type) => page.evaluate(async ({ data, type }) => {
  const decoder = new ImageDecoder({ data: Uint8Array.from(atob(data), (c) => c.charCodeAt(0)), type })
  await decoder.tracks.ready
  await decoder.completed
  const out = []
  for (let i = 0; i < decoder.tracks.selectedTrack.frameCount; i += 1) {
    const { image } = await decoder.decode({ frameIndex: i })
    const c = document.createElement('canvas')
    c.width = image.displayWidth
    c.height = image.displayHeight
    const g = c.getContext('2d')
    g.drawImage(image, 0, 0)
    out.push([8, 24].map((x) => [...g.getImageData(x, 16, 1, 1).data]))
  }
  return out
}, { data: bytes.toString('base64'), type })

for (const [label, type] of [['GIF', 'image/gif'], ['Animated WebP', 'image/webp']]) {
  test(`a see-through later frame of a ${label} does not show the frame before`, async ({ page }) => {
    test.setTimeout(120_000)
    watch(page, PERSONA)
    await serveCore(page)
    await go(page, '/create/file-converter')
    await page.getByRole('tab', { name: 'Animation', exact: true }).click()
    await add(page, [await frame(page, '1.png', false), await frame(page, '2.png', true)])
    if (label !== 'GIF') await chooseMenuOption(page, page.locator('#fc-an-format'), { label })
    await page.getByRole('button', { name: `Build ${label}`, exact: true }).click()
    const result = page.locator('.fc-result-media')
    await expect(result).toBeVisible({ timeout: 90_000 })
    const data = await result.evaluate(async (el) => {
      const bytes = new Uint8Array(await (await fetch(el.src)).arrayBuffer())
      return btoa(String.fromCharCode(...bytes))
    })
    const [first, second] = await decode(page, Buffer.from(data, 'base64'), type)
    expect(first[1][3], 'the first frame is solid on the right').toBe(255)
    expect(second[0][2], 'blue on the left of the second').toBeGreaterThan(200)
    expect(second[1][3], 'nothing on the right of the second').toBe(0)
  })
}

test('an animated GIF on the Image tab says so and opens in the Video tab', async ({ page }, info) => {
  test.setTimeout(120_000)
  watch(page, PERSONA)
  await serveCore(page)
  await go(page, '/create/file-converter')
  const note = page.locator('.fc-card').getByText('This is animated.')
  await add(page, await frame(page, 'still.png', false))
  await expect(page.locator('.fc-card')).toHaveCount(1)
  await expect(page.locator('.fc-card')).toContainText('still.png')
  await add(page, make(info, 'gif', '64x64', 10, 0.5))
  await expect(page.locator('.fc-card')).toHaveCount(2)
  await expect(note).toBeVisible()
  await expect(page.getByRole('status').filter({ hasText: 'clip.gif: animated.' }), 'read out when it is found').toHaveCount(1)
  const open = page.getByRole('button', { name: 'Open clip.gif in the Video tab' })
  await expect(open).toHaveAccessibleDescription(/^This is animated\./)
  await open.press('Enter')
  const tab = page.getByRole('tab', { name: 'Video', exact: true })
  await expect(tab).toHaveAttribute('aria-selected', 'true')
  await expect(tab, 'focus moves with the file').toBeFocused()
  await expect(tab).toBeInViewport()
  await expect(page.locator('.fc-consequence')).toContainText('64 × 64 px')
})
