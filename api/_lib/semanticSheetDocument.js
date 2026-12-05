// The Semantic sheet, as the server lays it out (api/_lib/exportDocument.js, format
// `semantic-sheet`). The page itself is drawn in the browser, because a canvas has the
// page's loaded faces; the layout is what is Pro, so it is built here and the browser
// only paints the draw operations it is sent (src/utils/semanticSheet.js paintSemanticSheet).
// The PDF is the same page: the browser puts the painted image in a print window.
import { buildSemanticSheetLayout } from '../../src/utils/semanticSheet.js'

/** { ops }: the sheet's draw operations in design units. A Pro file carries no credit line. */
export function semanticSheetResponse(design, { projectName } = {}) {
  return { ops: buildSemanticSheetLayout(design, { projectName, watermark: false }) }
}
