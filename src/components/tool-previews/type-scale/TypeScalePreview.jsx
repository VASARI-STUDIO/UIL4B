// The Type Scale preview on the shared PreviewStage: Article, App screen and Steps, each set on
// the user's scale at the width the page is previewing. The host page owns the scale, the faces,
// the preview words, the width and the scene theme; this component draws the scenes, the legend
// (one chip per step, with an error swatch under 12 px) and the one flag. "Show steps" starts on.
// It is inline in the page: the stage has no title or close button of its own.
import { useCallback, useMemo, useRef, useState } from 'react'
import PreviewStage from '../PreviewStage.jsx'
import ToolIcon from '../../tool/ToolIcon'
import useFitHeight from '../font-pair/useFitHeight.js'
import { TYPE_SCALE_SCENES } from './scenes.jsx'
import { MIN_TEXT_PX, stepFlag } from './flags.js'
import { SCENE_COLOURS } from '../font-pair/tokens.js'

const noop = () => {}
const STEPS_MIN_WIDTH = 900

/**
 * @param {object} props
 * @param {'phone'|'tabs'} props.layout
 * @param {'light'|'dark'} props.theme
 * @param {(theme: string) => void} props.onTheme
 * @param {string} props.sceneId
 * @param {(id: string) => void} props.onScene
 * @param {string} [props.note] a line under the Steps list in the phone sheet
 * @param {string} props.text the user's preview words, or ''
 * @param {object[]} props.steps the scale's steps, each with name, role, previewPx, lead, track, rem, exp
 * @param {number} props.width the previewed width in px (375, 768 or 1440)
 * @param {number} props.ratio
 * @param {string} props.ratioLabel
 * @param {{stack: string, weight: number}} props.heading
 * @param {{stack: string, weight: number}} props.body
 */
// The stage sits under the config card on a tablet, so it may be shorter than the default floor.
const TABLET_MIN = 240

export default function TypeScalePreview({ layout, theme, onTheme, sceneId, onScene, note, text, steps, width, ratio, ratioLabel, heading, body }) {
  const phone = layout === 'phone'
  const scene = TYPE_SCALE_SCENES.find((s) => s.id === sceneId) || TYPE_SCALE_SCENES[0]
  const [lines, setLines] = useState({})
  const onLines = useCallback((next) => setLines((prev) => {
    const a = Object.keys(next)
    return a.length === Object.keys(prev).length && a.every((k) => prev[k] === next[k]) ? prev : next
  }), [])
  const hostRef = useRef(null)
  const [check, setCheck] = useState(true)
  useFitHeight(hostRef, true, phone, phone ? undefined : TABLET_MIN)

  const fonts = useMemo(() => ({
    heading: { stack: heading.stack, weight: heading.weight },
    body: { stack: body.stack, weight: body.weight, strong: body.weight },
  }), [heading.stack, heading.weight, body.weight, body.stack])

  const colours = SCENE_COLOURS[theme === 'dark' ? 'dark' : 'light']
  const legend = steps.map((s) => ({
    key: s.name,
    name: s.name,
    // On a phone the Steps sheet carries each step's size, as the page's strip used to.
    ratio: phone
      ? (s.previewPx < MIN_TEXT_PX
        // A failing step says so in words and an icon, not by its swatch colour alone.
        ? <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, color: 'var(--err-strong)', fontWeight: 500 }}><ToolIcon name="warning" size={16} />{`${s.px}, under ${MIN_TEXT_PX} px`}</span>
        : `${s.px}`)
      : undefined,
    swatch: s.previewPx < MIN_TEXT_PX ? colours.err : s.role === 'heading' ? colours.text : colours.muted,
  }))
  const problem = stepFlag(steps, { phone: phone || width < 700, lines })
  const flag = problem ? { tone: 'error', text: problem } : { tone: 'ok', text: 'Every step is 12 px or more' }

  const sceneWidth = scene.id === 'steps' && !phone ? Math.max(STEPS_MIN_WIDTH, width) : width
  const height = phone ? 700 : 800
  const Scene = scene.Scene
  const node = <Scene theme={theme} fonts={fonts} steps={steps} text={text} width={sceneWidth} ratio={ratio} ratioLabel={ratioLabel} onLines={onLines} />

  return (
    <div className="tpv-host" ref={hostRef} data-tool="type-scale" data-scene={scene.id} data-ck={check ? 'on' : undefined}>
      <PreviewStage
        title="Preview"
        onClose={noop}
        layout={layout}
        scenes={TYPE_SCALE_SCENES}
        sceneId={scene.id}
        sceneName={scene.name}
        onScene={onScene}
        theme={theme}
        onTheme={onTheme}
        checkLabel="Show steps"
        check={check}
        onCheckChange={setCheck}
        inline
        legendLabel="Steps"
        panes={[{ key: 'one', node }]}
        viewport={{ width: sceneWidth, height }}
        fill
        legendTitle="Steps in this scene"
        legend={legend}
        flag={flag}
        note={note}
      />
    </div>
  )
}
