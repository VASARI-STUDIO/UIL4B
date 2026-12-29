import { createPortal } from 'react-dom'
import useModalDialog from '../../hooks/useModalDialog'
import ToolIcon from '../tool/ToolIcon'

const LEVELS = [['Body text, AA', '4.5:1'], ['Body text, AAA', '7:1'], ['Large text, AA', '3:1']]

export default function TintLevels({ onClose }) {
  const ref = useModalDialog(onClose)
  return createPortal(
    <div className="tn-over" onPointerDown={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <div ref={ref} className="tn-levels" role="dialog" aria-modal="true" aria-labelledby="tn-levels-t" tabIndex={-1}>
        <header>
          <h2 id="tn-levels-t">What AA and AAA mean</h2>
          <button type="button" onClick={onClose} aria-label="Close"><ToolIcon name="x" size={18} /></button>
        </header>
        <p>Contrast is how far apart two colours are in lightness, from 1:1 (the same) to 21:1 (black on white).</p>
        <dl>{LEVELS.map(([name, ratio]) => <div key={name}><dt>{name}</dt><dd>{ratio}</dd></div>)}</dl>
        <p>Large means 24px, or about 18.7px bold.</p>
      </div>
    </div>,
    document.body,
  )
}
