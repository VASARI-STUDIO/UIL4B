import { LIBRARY_LEAD } from '../../data/libraryTotals'
import { inkFor, grade } from '../../utils/styleGuideExport'

// The Tools promo's picture: page 2 of the real style guide export, set small.
// The ink and the grade are computed by the exporter's own inkFor and grade, so
// it cannot show a grade the export would not print.
export default function ExportPreview() {
  const palette = LIBRARY_LEAD.palette
  return (
    <div className="pnav-prev" aria-hidden="true">
      <div className="pnav-prev-page">
        <p className="pnav-prev-eyebrow">01 · Colour</p>
        <p className="pnav-prev-title">The palette</p>
        <div className="pnav-prev-grid">
          {palette.colors.slice(0, 4).map((hex, i) => {
            const { ink, ratio } = inkFor(hex)
            return (
              <div className="pnav-prev-sw" key={`${hex}-${i}`}>
                <span className="pnav-prev-chip" style={{ background: hex, color: ink }}>{hex.toUpperCase()}</span>
                <span className="pnav-prev-meta">{grade(ratio)} · {ratio.toFixed(1)}:1</span>
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}
