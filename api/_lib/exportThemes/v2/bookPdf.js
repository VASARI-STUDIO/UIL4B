// The brand book as a vector PDF with the fonts embedded, printed from the same document the print route draws (pages at the book's own
// size, @page set by the document). It needs a Chromium: playwright (or playwright-core, with @sparticuz/chromium on a serverless host)
// is looked up at run time and is not a dependency of the app, so where none is installed this returns null and the kit ships without the
// PDF rather than failing the download.
// Opt-in: it runs only with KIT_BOOK_PDF=1 in the environment (a local export), never on the live function. The import specifier is a
// variable, so Vercel's file tracing cannot see it and neither playwright nor a Chromium is ever pulled into the api bundle.
const optional = (name) => import(/* @vite-ignore */ name).catch(() => null)

export const bookPdfOn = () => process.env.KIT_BOOK_PDF === '1'

export async function bookPdf(html) {
  if (!bookPdfOn()) return null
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
