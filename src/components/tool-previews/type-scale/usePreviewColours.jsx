// Whose colours the Type Scale preview is painted in. Everyone sees their own fonts and sizes in the
// scene's sample colours; painting it in their own palette comes with Pro. The palette handed to the
// scenes is picked here and nowhere else, so a project, a shared link or a saved setting that carries
// a palette goes through the same check.
import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useSubscription } from '../../../contexts/SubscriptionContext'
import { useProModal } from '../../../contexts/ProModalContext'
import { canRoles, derivePaletteRoles } from '../../../utils/palettePreviewRoles.js'
import { previewColours, SAMPLE_COLOURS } from './previewColours.js'
import ToolIcon from '../../tool/ToolIcon'
import RealCan from '../palette/kettlebird/RealCan.jsx'
import '../palette/kettlebird/kettlebird.css'

const noReport = () => {}

// The pop-up's picture: the three cans in the palette the person has, or the sample's own colours if they have
// none yet, under a line in their own font.
function CansProof({ colours, heading, theme }) {
  const roles = derivePaletteRoles(colours, { mode: theme })
  const fills = Object.fromEntries(canRoles(roles, colours.slice(5)).cans.map((c) => [c.key, c.fill]))
  return (
    <div className="tsd-pro" style={{ background: roles.canvas, color: roles.text, '--pv-head': heading.stack }} aria-hidden="true">
      <p style={{ fontFamily: heading.stack, fontWeight: heading.weight }}>Own the second half</p>
      <div className="tsd-pro-cans">
        <RealCan id="pro-2" can="steam" fill={fills['can-2']} height={190} onReport={noReport} />
        <RealCan id="pro-1" can="wing" fill={fills['can-1']} height={214} onReport={noReport} />
        <RealCan id="pro-3" can="steam" fill={fills['can-3']} height={190} flip onReport={noReport} />
      </div>
      <div className="tsd-pro-key">{colours.slice(0, 5).map((c, i) => <i key={i} style={{ background: c }} />)}</div>
    </div>
  )
}

const Dots = ({ colours }) => (
  <span className="tsd-dots" aria-hidden="true">{colours.slice(0, 5).map((c, i) => <i key={i} style={{ background: c }} />)}</span>
)

/**
 * @param {string[]|undefined} palette the project's palette
 * @param {{heading: {stack: string, weight: number}, theme: 'light'|'dark', toast?: Function}} look
 * @returns {{colours: string[], list: import('react').ReactNode, dock: import('react').ReactNode}}
 *   the colours to paint with, and the control for the side list and for the phone's bottom bar
 */
export default function usePreviewColours(palette, { heading, theme, toast }) {
  const { isPro, planKnown, planError } = useSubscription() || {}
  const { openProModal } = useProModal()
  const [choice, setChoice] = useState('own')
  const [held, setHeld] = useState(false)
  const key = (palette || []).join()
  const { own, has, showOwn, colours } = useMemo(() => previewColours({ palette: key.split(','), isPro, choice }), [key, isPro, choice])

  const ask = useCallback(() => {
    // The plan could not be read, so this may be a Pro member: say so rather than offer them Pro.
    if (planError) { toast?.('Couldn’t check your plan, so your colours didn’t open. Try again soon.', 'error'); return }
    openProModal({
      gate: 'type-preview-colours',
      title: 'See your fonts and colours together',
      subtitle: has
        ? 'Pro paints every preview in your own palette, with the fonts and sizes you set here.'
        : 'Make a palette and Pro paints every preview in it, with the fonts and sizes you set here.',
      lock: 'Your colours come with Pro',
      reason: 'see your own colours here, which comes with Pro',
      visualRight: true,
      proof: <CansProof colours={has ? own : SAMPLE_COLOURS} heading={heading} theme={theme} />,
    })
  }, [planError, toast, openProModal, has, own, heading, theme])

  const pickOwn = useCallback(() => {
    if (isPro) { setChoice('own'); return }
    if (planKnown === false) { setHeld(true); return }
    ask()
  }, [ask, isPro, planKnown])

  // Pressed before the plan was known: act on it once it is, so a Pro member never meets the pop-up.
  useEffect(() => {
    if (!held || planKnown === false) return
    setHeld(false)
    pickOwn()
  }, [held, pickOwn, planKnown])

  const locked = !isPro && planKnown !== false && !planError
  const mark = locked && <span className="tsd-lock"><ToolIcon name="lock-simple" size={12} />Pro</span>
  const empty = isPro && !has
  const list = (
    <div className="tsd-cols" role="group" aria-label="Preview colours">
      <p className="tsd-cols-h" aria-hidden="true">Colours</p>
      <button type="button" aria-pressed={!showOwn} onClick={() => setChoice('sample')}><span>Sample</span><Dots colours={SAMPLE_COLOURS} /></button>
      {empty
        ? <Link to="/create/palette">Make a palette to see it here</Link>
        : <button type="button" aria-pressed={showOwn} aria-haspopup={locked ? 'dialog' : undefined} onClick={pickOwn}><span>Yours</span>{mark}{has && <Dots colours={own} />}</button>}
    </div>
  )
  const dock = empty ? null : (
    <button type="button" className="ps-quiet tsd-dock-cols" aria-label={locked ? 'Yours: your own colours, Pro' : 'Yours: your own colours'} aria-pressed={locked ? undefined : showOwn} aria-haspopup={locked ? 'dialog' : undefined}
      onClick={showOwn ? () => setChoice('sample') : pickOwn}>
      {has && <Dots colours={own.slice(0, 3)} />}<span>Yours</span>{locked ? <ToolIcon name="lock-simple" size={14} /> : null}
    </button>
  )
  return { colours, list, dock }
}
