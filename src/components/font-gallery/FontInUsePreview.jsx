// The Font Gallery's "In use" preview on the shared PreviewStage: the opened family set in UI L4B's
// own Learn article and Brand kits screen, as both heading and body. A monospace face also gets a
// Code scene, set in UI L4B's exported CSS tokens. The scenes are Font Pair's and Type Scale's;
// every number printed comes from utils/fontInUse.js. Scene headings are divs, never h1 to h6:
// the dialog already has its title.
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import PreviewStage from '../tool-previews/PreviewStage.jsx'
import { ArticleScene } from '../tool-previews/font-pair/scenes.jsx'
import { AppScene } from '../tool-previews/type-scale/scenes.jsx'
import { SCENE_COLOURS, paintVars } from '../tool-previews/font-pair/tokens.js'
import { lineFlag } from '../tool-previews/font-pair/measure.js'
import { fontStack, loadFont } from '../../utils/googleFonts'
import { TOKEN_CSS, appSteps, codeFlag, faceFlag, inUseSceneIds, inUseWeights } from '../../utils/fontInUse.js'
import '../../styles/pages/font-in-use.css'
import '../../styles/tool-previews/font-in-use-scenes.css'

const noop = () => {}
const PHONE_W = 390
// The scene theme starts on the site's, as Font Pair's inline preview does.
const siteTheme = () => (typeof document !== 'undefined' && document.documentElement.dataset.theme === 'light' ? 'light' : 'dark')
const PHONE_QUERY = '(max-width: 767px)'
const NAMES = { article: 'Article', app: 'App screen', code: 'Code' }
// Below 430px the dock's scene button has room for one short word.
const TINY_QUERY = '(max-width: 429.98px)'
const SHORT = { article: 'Article', app: 'App', code: 'Code' }

function CodeScene({ theme, fonts }) {
  return (
    <div className="fg-code" style={paintVars(theme, fonts)} role="img" aria-label={`UI L4B's CSS tokens in your monospace face, ${theme} theme`}>
      <div className="fg-code-tab" data-role="heading">tokens.css</div>
      <pre className="fg-code-pre" data-role="body">
        {TOKEN_CSS.map((line, i) => (
          <span className="fg-code-line" key={i}><i aria-hidden="true">{i + 1}</i>{line}{'\n'}</span>
        ))}
      </pre>
    </div>
  )
}

/**
 * @param {object} props
 * @param {object} props.font the opened catalogue family
 * @param {'phone'|'tabs'} [props.layout] omitted: phone at 767px and below, tabs above
 */
export default function FontInUsePreview({ font, layout: given }) {
  const [narrow, setNarrow] = useState(() => typeof window !== 'undefined' && window.matchMedia(PHONE_QUERY).matches)
  useEffect(() => {
    if (given) return undefined
    const mq = window.matchMedia(PHONE_QUERY)
    const on = () => setNarrow(mq.matches)
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [given])
  const [tiny, setTiny] = useState(() => typeof window !== 'undefined' && window.matchMedia(TINY_QUERY).matches)
  useEffect(() => {
    const mq = window.matchMedia(TINY_QUERY)
    const on = () => setTiny(mq.matches)
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [])
  const layout = given || (narrow ? 'phone' : 'tabs')
  const phone = layout === 'phone'
  const ids = useMemo(() => inUseSceneIds(font), [font])
  const [sceneId, setSceneId] = useState('article')
  const [theme, setTheme] = useState(siteTheme)
  const [check, setCheck] = useState(false)
  // On the phone layout a scene is as wide as its frame, and never drawn narrower than 390.
  const hostRef = useRef(null)
  const [stageW, setStageW] = useState(PHONE_W)
  useLayoutEffect(() => {
    const el = phone && hostRef.current?.querySelector('.tp-stage')
    if (!el) return undefined
    const read = () => setStageW(el.clientWidth)
    read()
    const size = new ResizeObserver(read)
    size.observe(el)
    return () => size.disconnect()
  }, [phone])
  const [chars, setChars] = useState(0)
  const onMeasure = useCallback((n) => setChars((prev) => (prev === n ? prev : n)), [])
  const id = ids.includes(sceneId) ? sceneId : 'article'

  const stack = fontStack(font)
  const w = inUseWeights(font)
  useEffect(() => { loadFont(font.family, [w.heading, w.body]) }, [font.family, w.heading, w.body])
  const fonts = useMemo(() => ({
    heading: { stack, weight: w.heading },
    body: { stack, weight: w.body, strong: w.heading },
  }), [stack, w.heading, w.body])
  const faces = useMemo(() => ({
    h: { name: font.family, weight: w.heading },
    b: { name: font.family, weight: w.body },
    s: { name: font.family, weight: w.heading },
  }), [font.family, w.heading, w.body])
  const steps = useMemo(() => appSteps(font), [font])

  const scenes = ids.map((s) => ({ id: s, name: NAMES[s], hint: phone ? undefined : '1280' }))
  const colours = SCENE_COLOURS[theme]
  const legend = [
    { key: 'heading', name: `${font.family} ${w.heading}`, ratio: 'headings', swatch: colours.text },
    { key: 'body', name: `${font.family} ${w.body}`, ratio: 'body and UI', swatch: colours.muted },
    ...(id === 'article' && chars > 0 ? [{ key: 'line', name: 'Body line', ratio: `${chars} characters`, swatch: colours.primary }] : []),
  ]

  let flag = id === 'code' ? codeFlag() : faceFlag(font, steps)
  if (id === 'article') {
    const long = lineFlag(chars)
    if (long) flag = { tone: 'error', text: long }
  }

  const viewport = phone ? { width: Math.max(PHONE_W, stageW), height: 700 } : { width: 1280, height: 800 }
  let node
  if (id === 'article') node = <ArticleScene theme={theme} fonts={fonts} faces={faces} text="" phone={phone} onMeasure={onMeasure} />
  else if (id === 'app') node = <AppScene theme={theme} fonts={fonts} steps={steps} text="" width={viewport.width} onLines={noop} />
  else node = <CodeScene theme={theme} fonts={fonts} />

  return (
    <div className="tpv-host fg-use-host" ref={hostRef} data-tool="font-gallery" data-scene={id} data-ck={check ? 'on' : undefined}>
      <PreviewStage
        title="Preview"
        onClose={noop}
        layout={layout}
        scenes={scenes}
        sceneId={id}
        sceneName={phone && tiny ? SHORT[id] : NAMES[id]}
        onScene={setSceneId}
        theme={theme}
        onTheme={setTheme}
        checkLabel="Show faces"
        check={check}
        onCheckChange={setCheck}
        inline
        legendLabel="Faces"
        panes={[{ key: 'one', node }]}
        viewport={viewport}
        fill
        legendTitle="Faces in this scene"
        legend={legend}
        flag={flag}
      />
    </div>
  )
}
