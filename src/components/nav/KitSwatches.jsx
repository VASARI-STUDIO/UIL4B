import { KIT_COLOURS } from '../home/uil4bKit'
import { inkFor, grade } from '../../utils/styleGuideExport'

// The Tools promo's picture: UI L4B's own palette as four live bands, each labelled with its name, hex and the
// grade the exporter would print for its text. Not a picture of a page. The ink and the grade come from the
// exporter's own inkFor and grade, so a ratio is computed here, never typed.
export default function KitSwatches() {
  return (
    <div className="pnav-prev" role="group" aria-label="UI L4B's palette">
      <p className="pnav-prev-label">UI L4B's palette</p>
      <ul className="pnav-prev-stack">
        {KIT_COLOURS.map(({ name, hex }) => {
          const { ink, ratio } = inkFor(hex)
          return (
            <li className="pnav-prev-band" key={hex} style={{ background: hex, color: ink }}>
              <span className="pnav-prev-name">{name}</span>
              <span className="pnav-prev-vals">
                <span className="pnav-prev-hex">{hex.toUpperCase()}</span>
                <span className="pnav-prev-ratio">{grade(ratio)} <b>{ratio.toFixed(1)}:1</b></span>
              </span>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
