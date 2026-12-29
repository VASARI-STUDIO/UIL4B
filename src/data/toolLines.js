// One short, plain line for each row in the header's menus. The dashboard's tool finder reads the tools' lines too.
export const TOOL_LINES = {
  palette: 'A full palette from one colour',
  semantic: 'Success, warning and error',
  tint: 'Light and dark steps of a colour',
  gradient: 'Linear, radial, conic and mesh',
  contrast: 'Can people read this pair?',
  icons: 'Search, then copy SVG or JSX',
  emoji: 'Find an emoji and copy it',
  'font-gallery': 'Browse and test Google Fonts',
  'font-pair': 'Fonts that work together',
  'type-scale': 'Text sizes that fit together',
  'file-converter': 'Convert and compress media',
  ratio: 'Work out sizes and ratios',
  '3d-converter': 'Open and convert 3D files',
  'alt-text': 'Describe images with AI',
}

const OTHER_LINES = {
  'palette-library': 'Colour sets, ready to open',
  'gradient-gallery': 'Gradients with the CSS to copy',
  'icon-library': TOOL_LINES.icons,
  inspiration: 'Sample brand kits to look through',
  'learn-colour-contrast': 'The ratios your text has to meet',
  'learn-type-scales': 'Two numbers set every size',
  'learn-typeface-metrics': 'Why one size looks like another',
  'learn-font-loading': 'Stop the page jumping as it loads',
  'learn-colour-spaces': 'sRGB, HSL and OKLCH compared',
  'learn-theme-systems': 'Why flipping the colours fails',
  'learn-brand-colour': 'One colour for text, fills and lines',
  'learn-improving-value-proposition': 'Fourteen ideas, graded by evidence',
  help: 'Answers and first steps',
  principles: 'The rules behind interfaces that work',
}

export const lineOf = (id) => TOOL_LINES[id] || OTHER_LINES[id] || ''
