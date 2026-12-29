// The Font Pair preview on the shared PreviewStage: Article, App screen and Poster set in the
// user's two families. The host page owns the pair, the preview words and the scene theme; this
// component draws the scenes, the legend (each face, and the body line length measured in the
// article) and the one flag. It is inline in the page: the stage has no title or close button
// of its own.
import { useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react'
import PreviewStage from '../PreviewStage.jsx'
import { FONT_PAIR_SCENES } from './scenes.jsx'
import { SCENE_COLOURS } from './tokens.js'
import { lineFlag } from './measure.js'
import { pairScale } from './scale.js'
import useFitHeight from './useFitHeight.js'
import useLargeText from '../../../hooks/useLargeText'

const noop = () => {}
// The phone layouts are drawn for 390 and flow wider: the scene is as wide as the stage from there up.
const PHONE_W = 390
// With enlarged text the controls and the message take more rows. The preview grows by them, and the page scrolls
// where it must, so the scene keeps its height.
const LARGE_MIN = { some: 360, more: 480 }

/**
 * @param {object} props
 * @param {'phone'|'tabs'} props.layout
 * @param {'light'|'dark'} props.theme
 * @param {(theme: string) => void} props.onTheme
 * @param {string} props.sceneId
 * @param {(id: string) => void} props.onScene
 * @param {string} props.text the user's preview words, or ''
 * @param {{family: string, stack: string, weight: number}} props.heading
 * @param {{family: string, stack: string, weight: number, strong: number}} props.body
 * @param {{base: number, ratio: number}} props.scale
 */
export default function FontPairPreview({ layout, theme, onTheme, sceneId, onScene, text, heading, body, scale }) {
  const phone = layout === 'phone'
  const scene = FONT_PAIR_SCENES.find((s) => s.id === sceneId) || FONT_PAIR_SCENES[0]
  const [chars, setChars] = useState(0)
  const onMeasure = useCallback((n) => setChars((prev) => (prev === n ? prev : n)), [])
  const hostRef = useRef(null)
  const [check, setCheck] = useState(false)
  const probeRef = useRef(null)
  const large = useLargeText(probeRef)
  const [stageW, setStageW] = useState(PHONE_W)
  useFitHeight(hostRef, true, phone, phone ? LARGE_MIN[large] : undefined)
  useLayoutEffect(() => {
    const el = phone && hostRef.current?.querySelector('.tp-stage')
    if (!el) return undefined
    const read = () => setStageW(el.clientWidth)
    read()
    const size = new ResizeObserver(read)
    size.observe(el)
    return () => size.disconnect()
  }, [phone])

  const fonts = useMemo(() => ({
    heading: { stack: heading.stack, weight: heading.weight },
    body: { stack: body.stack, weight: body.weight, strong: body.strong },
  }), [heading.stack, heading.weight, body.stack, body.weight, body.strong])
  const faces = useMemo(() => ({
    h: { name: heading.family, weight: heading.weight },
    b: { name: body.family, weight: body.weight },
    s: { name: body.family, weight: body.strong },
  }), [heading.family, heading.weight, body.family, body.weight, body.strong])
  const pair = useMemo(() => pairScale(scale.base, scale.ratio), [scale.base, scale.ratio])

  const colours = SCENE_COLOURS[theme === 'dark' ? 'dark' : 'light']
  const onArticle = scene.id === 'article' && chars > 0
  const legend = [
    { key: 'heading', name: `${heading.family} ${heading.weight}`, ratio: 'headings', swatch: colours.text },
    { key: 'body', name: `${body.family} ${body.weight}`, ratio: 'body and UI', swatch: colours.muted },
    ...(onArticle ? [{ key: 'line', name: 'Body line', ratio: `${chars} characters`, swatch: colours.primary }] : []),
  ]
  const flag = scene.id === 'article' ? lineFlag(chars) : null

  const viewport = phone ? { width: Math.max(PHONE_W, stageW), height: 700 } : { width: scene.width, height: scene.height }
  const Scene = scene.Scene
  const node = <Scene theme={theme} fonts={fonts} faces={faces} text={text} phone={phone} scale={pair} onMeasure={onMeasure} />

  return (
    <div className="tpv-host" ref={hostRef} data-tool="font-pair" data-scene={scene.id} data-ck={check ? 'on' : undefined} data-large={large || undefined}>
      <span className="tpv-probe" ref={probeRef} aria-hidden="true">Aa</span>
      <PreviewStage
        title="Preview"
        onClose={noop}
        layout={layout}
        scenes={FONT_PAIR_SCENES}
        sceneId={scene.id}
        sceneName={scene.name}
        onScene={onScene}
        theme={theme}
        onTheme={onTheme}
        checkLabel="Show faces"
        check={check}
        onCheckChange={setCheck}
        inline
        legendLabel="Faces"
        legendFold
        panes={[{ key: 'one', node }]}
        viewport={viewport}
        fill={phone || scene.fill}
        legendTitle="Faces in this scene"
        legend={legend}
        flag={flag}
      />
    </div>
  )
}
