import { buildFontImportUrl } from '../../../utils/fontImport.js'

export function fontCss(font, stack, weight) {
  if (!font.variants.includes(weight)) throw new Error('Choose an available weight')
  const url = buildFontImportUrl([{ family: font.family, weights: [weight] }])
  return `@import url('${url}');\n\nfont-family: ${stack};\nfont-weight: ${weight};\nfont-style: normal;`
}
