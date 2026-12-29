// Draws the Free plan card's picture: UI L4B's own Toolbook cover, from the export engine, laid out for the card's shape.
// The page keeps its first three columns whole and stands taller, so nothing is cut through.
//
//   node scripts/render-home-plan-cover.mjs --out <file.png>
//
// Then save it as public/home-plans/free-cover.webp at 720 wide.
import { chromium } from 'playwright'
import { loadEngine, renderKitWhole } from '../api/_lib/exportThemeRoute.js'
import { UIL4B_DESIGN } from './export-templates/uil4b-project.mjs'

const out = process.argv[process.argv.indexOf('--out') + 1]
const WIDTH = 960 // three of the page's four columns
const TALLER = 112 // past the page's own 720

const book = await renderKitWhole({ theme: '45-uil4b', what: 'book', design: UIL4B_DESIGN, projectName: 'UI L4B', size: '16x9', free: false }, await loadEngine())
const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 1.5 })
await page.setContent(book.html, { waitUntil: 'load' })
await page.evaluate(() => document.fonts.ready)
const cover = page.locator('[data-id="cover"]')
await cover.evaluate((el, [width, taller]) => {
  const px = (node, key) => parseFloat(node.style[key])
  for (const node of [...el.children, ...el.firstElementChild.children]) {
    if (px(node, 'left') >= width - 1) node.remove()
    else if (px(node, 'top') >= 400) node.style.top = `${px(node, 'top') + taller}px`
    else if (px(node, 'height') === 560) {
      node.style.height = `${560 + taller}px`
      if (px(node, 'width') > 1) node.style.width = `${width - px(node, 'left')}px` // up to the new edge
    }
  }
  el.style.width = `${width}px`
  el.style.height = `${720 + taller}px`
  el.style.overflow = 'hidden'
}, [WIDTH, TALLER])
await cover.screenshot({ path: out })
await browser.close()
