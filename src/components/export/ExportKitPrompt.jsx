import { useId, useState } from 'react'
import { themeShots } from '../../config/exportThemePicker'
import ExportProTag from '../ExportProTag'

// What a Free account sees in the stage's place when the picked guideline kit is Pro only: the kit's name, how much it holds, what Pro adds,
// beside the kit's own cover. The way on is the dock's Upgrade to Pro, right below, so the prompt carries no button of its own. It is part of the dialog, not a second
// modal on top of it. The picture is the kit's cover from public/export-themes; when that file is missing, `fallback` (the stage) stands in.
export default function ExportKitPrompt({ theme, fallback = null }) {
  const nameId = useId()
  const [missing, setMissing] = useState(false)
  const shot = themeShots('guidelines', theme)[0]
  return (
    <section className="xd-kp" aria-labelledby={nameId}>
      <div className="xd-kp-in">
        <div className="xd-kp-info">
          <h3 className="xd-kp-name" id={nameId}>
            {theme.name}
            <ExportProTag className="xd-pro" />
          </h3>
          <p className="xd-kp-meta">{theme.guidePages} pages in PDF, HTML and PNG.</p>
          <p className="xd-kp-line">Pro unlocks every page, drawn with your brand.</p>
        </div>
        <div className="xd-kp-pic">
          {missing
            ? fallback
            : <img className="xd-kp-img" src={shot.src} alt={shot.alt} width={840} height={472} decoding="async" data-pin-nopin="true" onError={() => setMissing(true)} />}
        </div>
      </div>
    </section>
  )
}
