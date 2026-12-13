import PillNav from '../components/PillNav'
import SpectrumFooter from '../components/spectrum/SpectrumFooter'
import ToolsMap from '../components/tools-map/ToolsMap'
import '../styles/pages/home-tokens.css'

// /tools: the full map of every live public tool, grouped and filterable (components/tools-map). The
// Spectrum nav and footer around a page on the V3 tokens (v3-marketing.css). The live demos are on Home.

export default function SpectrumTools() {
  return (
    <div className="spectrum spt mkt">
      <PillNav variant="spectrum" />
      <div className="mk-spacer" aria-hidden="true" />
      <main id="main" tabIndex={-1}>
        <div className="mk-wrap">
          <ToolsMap />
        </div>
      </main>
      <SpectrumFooter toolkitTo="/projects" home pageColumn={false} />
    </div>
  )
}
