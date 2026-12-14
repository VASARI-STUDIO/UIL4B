// The brand book as a vector PDF with the fonts embedded, printed from the same document the print route draws (pages at the book's own
// size, @page set by the document). It needs a Chromium: playwright (or playwright-core, with @sparticuz/chromium on a serverless host)
// is looked up at run time and is not a dependency of the app, so where none is installed this returns null and the kit ships without the
// PDF rather than failing the download.
const optional = (name) => import(/* @vite-ignore */ name).catch(() => null)

export async function bookPdf(html) {
  const pw = (await optional('playwright')) || (await optional('playwright-core'))
  if (!pw?.chromium) return null
  let browser
  try {
    const slim = await optional('@sparticuz/chromium')
    browser = slim?.default
      ? await pw.chromium.launch({ args: slim.default.args, executablePath: await slim.default.executablePath(), headless: true })
      : await pw.chromium.launch({ headless: true })
    const page = await browser.newPage()
    await page.setContent(html, { waitUntil: 'load' })
    await page.evaluate(() => document.fonts.ready)
    return Buffer.from(await page.pdf({ preferCSSPageSize: true, printBackground: true }))
  } catch { return null } finally { await browser?.close().catch(() => {}) }
}
