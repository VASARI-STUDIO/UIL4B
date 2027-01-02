import { useCallback, useEffect, useState } from 'react'
import { useSubscription } from '../../contexts/SubscriptionContext'
import { useProModal } from '../../contexts/ProModalContext'
import { FREE_TYPE_FORMAT, TYPE_FORMATS, typeFormatFor } from '../../config/typeFormats'

const PRO_WORDS = {
  tailwind4: { title: 'Take this scale into Tailwind v4', sub: 'Pro writes every size, line height and font as a theme block you can paste straight in.', line: '--text-' },
  tailwind: { title: 'Take this scale into Tailwind v3', sub: 'Pro writes every size, line height and font into a config file you can paste straight in.', line: 'fontSize.' },
  scss: { title: 'Take this scale into SCSS', sub: 'Pro writes every size, line height and font as variables you can paste straight in.', line: '$text-' },
}
const PROOF_STEPS = ['3xl', '2xl', 'xl', 'lg']

// The names each line starts with, and bars where the values go. The values are not in the page.
function CodeProof({ format }) {
  return (
    <div className="tsc-pro-code" aria-hidden="true">
      {PROOF_STEPS.map((step, i) => <p key={step}><span>{PRO_WORDS[format.id].line}{step}</span><i style={{ width: `${46 - i * 7}%` }} /></p>)}
    </div>
  )
}

/**
 * Which code format Type Scale shows. A free account gets CSS; choosing another opens the Pro
 * pop-up and leaves CSS showing, so locked code is never on the page to select or copy.
 * A choice made before the plan is known is held until it is, so a Pro member never meets the pop-up.
 */
export default function useTypeFormat(toast) {
  const { isPro, planKnown, planError } = useSubscription() || {}
  const { openProModal } = useProModal()
  const [wanted, setWanted] = useState(FREE_TYPE_FORMAT.id)
  const [held, setHeld] = useState('')
  const shown = typeFormatFor(wanted, isPro)

  const ask = useCallback((id) => {
    const f = TYPE_FORMATS.find((x) => x.id === id)
    // The plan could not be read, so this may be a Pro member: say so rather than offer them Pro.
    if (planError) { toast?.(`Couldn’t check your plan, so ${f.label} didn’t open. Try again soon.`, 'error'); return }
    openProModal({
      gate: 'type-code-format',
      title: PRO_WORDS[id].title,
      subtitle: `${PRO_WORDS[id].sub} ${FREE_TYPE_FORMAT.label} stay free to copy.`,
      lock: `${f.label} comes with Pro`,
      reason: `copy this type scale as ${f.label}`,
      visualRight: true,
      proof: <CodeProof format={f} />,
    })
  }, [openProModal, planError, toast])

  const choose = useCallback((id) => {
    if (typeFormatFor(id, isPro).id === id) { setHeld(''); setWanted(id) } else if (planKnown === false) setHeld(id)
    else ask(id)
  }, [ask, isPro, planKnown])

  useEffect(() => {
    if (!held || planKnown === false) return
    setHeld('')
    choose(held)
  }, [choose, held, planKnown])

  // Pro ended while its format was showing: CSS comes back, and stays if Pro starts again.
  useEffect(() => {
    if (planKnown !== false && shown.id !== wanted) setWanted(shown.id)
  }, [planKnown, shown.id, wanted])

  const locked = useCallback((id) => planKnown !== false && !planError && typeFormatFor(id, isPro).id !== id, [isPro, planError, planKnown])
  return { format: shown, choose, locked }
}
