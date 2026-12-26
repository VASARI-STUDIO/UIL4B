import { useRef, useState } from 'react'
import TintPreview from '../tool/TintPreview'
import PreviewStage from '../tool-previews/PreviewStage.jsx'
import useTabletPageSize from '../../hooks/useTabletPageSize'
import { useTheme } from '../../contexts/ThemeContext'
import { tintFlag } from '../../utils/tintPreview'

// One scene on the shared frame, so the frame hides its tabs and scene list.
const SCENES = [{ id: 'page', name: 'Page' }]
const noop = () => {}
const VIEWPORT = { wide: { width: 1046, height: 200 }, phone: { width: 360, height: 200 } }

export default function TintPreviewPane({ ramp, count, source, sourceCount, sourceHex, phone }) {
  const ref = useRef(null)
  const tabletPage = useTabletPageSize(ref, 'preview')
  const { theme } = useTheme()
  const siteTheme = theme === 'dark' ? 'dark' : 'light'
  const [picked, setPicked] = useState(null)
  const [showSteps, setShowSteps] = useState(true)
  const sceneTheme = picked || siteTheme
  return (
    <div className="tt tn-pv">
      <div className="tt-stage" ref={ref} data-view="preview">
        <PreviewStage
          inline
          layout={phone ? 'phone' : 'tabs'}
          scenes={SCENES}
          sceneId="page"
          sceneName="Page"
          onScene={noop}
          theme={sceneTheme}
          siteTheme={siteTheme}
          onTheme={setPicked}
          checkLabel="Show steps"
          check={showSteps}
          onCheckChange={setShowSteps}
          flag={tintFlag(ramp, count, sceneTheme === 'dark')}
          fill
          viewport={phone ? VIEWPORT.phone : tabletPage || VIEWPORT.wide}
          panes={[{
            key: 'page',
            node: <TintPreview ramp={ramp} count={count} source={source} sourceCount={sourceCount} sourceHex={sourceHex} dark={sceneTheme === 'dark'} showSteps={showSteps} />,
          }]}
        />
      </div>
    </div>
  )
}
