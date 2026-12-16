// UI L4B's own kit as a saved project, the customer the picker's samples are drawn for. Built from the app's own kit data
// (src/components/home/uil4bKit.js, the source src/utils/onboardingKit.js reads) and put through the same projectToBrand and
// renderV2Book the export route uses, so a sample picture is what a customer's own book looks like with UI L4B's kit in it.
import { BRAND, KIT_COLOURS, BLUE_700, TYPE, SAMPLE_PAGE, KIT_BUSINESS, LOGO_VIEWBOX, LOGO_PATHS } from '../../src/components/home/uil4bKit.js'
import { projectToBrand } from '../../api/_lib/exportThemes/brandFromProject.js'

const colors = [...KIT_COLOURS.map((c) => c.hex), BLUE_700]
const logoSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${LOGO_VIEWBOX}"><g fill="${KIT_COLOURS[0].hex}">${LOGO_PATHS.map((d) => `<path d="${d}"/>`).join('')}</g></svg>`

export const UIL4B_DESIGN = Object.freeze({
  identity: { name: BRAND, line: SAMPLE_PAGE.tagline, description: `${KIT_BUSINESS}. ${SAMPLE_PAGE.lead}` },
  palette: { base: colors[0], harmony: 'auto', colors },
  fonts: {
    heading: { family: TYPE.family, weight: TYPE.headingWeight, category: 'sans-serif' },
    body: { family: TYPE.family, weight: 400, category: 'sans-serif' },
  },
  typeScale: { base: 16, ratio: 1.25 },
  logo: { src: `data:image/svg+xml;base64,${Buffer.from(logoSvg).toString('base64')}` },
})

/** The brand the export route would build for UI L4B's project. */
export const uil4bBrand = () => projectToBrand({ design: UIL4B_DESIGN, projectName: BRAND, fit: true })
