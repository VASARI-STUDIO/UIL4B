// A real one-finger drag, sent through the browser's input pipeline, so that
// touch-action and overscroll-behavior decide what it does. A wheel event or a
// scripted scroll would pass with the gesture still swallowed. Chromium only,
// in a context made with hasTouch.
export async function swipe(page, { x, y }, { dx = 0, dy = 0 }) {
  const session = await page.context().newCDPSession(page)
  const send = (type, touchPoints) => session.send('Input.dispatchTouchEvent', { type, touchPoints })
  await send('touchStart', [{ x, y }])
  for (let step = 1; step <= 12; step++) {
    await send('touchMove', [{ x: x + (dx * step) / 12, y: y + (dy * step) / 12 }])
    await page.evaluate(() => new Promise((done) => requestAnimationFrame(done)))
  }
  await send('touchEnd', [])
  await session.detach()
}
