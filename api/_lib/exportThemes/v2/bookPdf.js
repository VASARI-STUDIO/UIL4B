// The brand book as a vector PDF with the fonts embedded, printed from the same document the print route draws (pages at the book's own
// size, @page set by the document). It needs a Chromium: playwright (or playwright-core, with @sparticuz/chromium on a serverless host)
// is looked up at run time and is not a dependency of the app, so where none is installed this returns null and the kit ships without the
// PDF rather than failing the download. A failure is never silent: one server warning says why (see `fail`), and the page's Downloads
// list and README are made from the files the zip really holds, so neither names a PDF that is not in it.
// Opt-in: it runs only with KIT_BOOK_PDF=1 in the environment (a local export), never on the live function. The import specifier is a
// variable, so Vercel's file tracing cannot see it and neither playwright nor a Chromium is ever pulled into the api bundle.
const optional = (name) => import(/* @vite-ignore */ name).catch(() => null)

export const bookPdfOn = () => process.env.KIT_BOOK_PDF === '1'

// One warning per failed PDF, with the reason; returns null so the caller carries on without the file.
const fail = (reason) => { console.warn(`[kit export] the brand book PDF was left out of the zip: ${reason}`); return null }

// `load` is the module loader (a test passes its own).
export async function bookPdf(html, { load = optional } = {}) {
  if (!bookPdfOn()) return null
  const pw = (await load('playwright')) || (await load('playwright-core'))
  if (!pw?.chromium) return fail('neither playwright nor playwright-core is installed here, so there is no Chromium to print with')
  let browser
  try {
    const slim = await load('@sparticuz/chromium')
    browser = slim?.default
      ? await pw.chromium.launch({ args: slim.default.args, executablePath: await slim.default.executablePath(), headless: true })
      : await pw.chromium.launch({ headless: true })
    const page = await browser.newPage()
    await page.setContent(html, { waitUntil: 'load' })
    await page.evaluate(() => document.fonts.ready)
    return Buffer.from(await page.pdf({ preferCSSPageSize: true, printBackground: true }))
  } catch (e) { return fail(String(e?.message || e).split('\n')[0].slice(0, 200)) } finally { await browser?.close().catch(() => {}) }
}
