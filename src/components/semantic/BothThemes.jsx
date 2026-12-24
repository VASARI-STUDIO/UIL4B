import RoleProof from './RoleProof'
import { ProLock } from './SeeAs'

// Both themes: the stage twice, light beside dark.
// Pro turns it on and off. A Free viewer presses once, it is applied, and the Pro popup opens.
export function BothControl({ isPro, both, onToggle, onTry }) {
  return (
    <button
      type="button" className={isPro ? 'ps-quiet' : 'ps-quiet stc-pro'}
      aria-pressed={isPro ? both : undefined} aria-haspopup={isPro ? undefined : 'dialog'}
      onClick={(e) => (isPro ? onToggle() : onTry(e.currentTarget))}
    >
      Both themes{!isPro && <><ProLock /><span className="stc-sr">, Pro</span></>}
    </button>
  )
}

export function bothTry({ live }) {
  return {
    gate: 'semantic-both-themes',
    title: 'Light and dark on one screen',
    subtitle: 'Pro puts both modes side by side on the stage, so you can read every role in light and dark at once.',
    lock: 'Both themes is Pro',
    reason: 'see light and dark side by side',
    thumb: <RoleProof live={live} sides={[{ label: 'Light', mode: 'light' }, { label: 'Dark', mode: 'dark' }]} />,
    trying: 'Both themes',
    measure: null,
  }
}
