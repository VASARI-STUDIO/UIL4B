import SemanticScene from '../tool-previews/semantic/scenes'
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

// The user's Repairs screen in two halves, light and dark, drawn from their roles.
export function BothThumb({ live }) {
  return (
    <div className="stc-thumb is-both" aria-hidden="true">
      <div className="stc-th"><SemanticScene live={live} mode="light" scene="app" thumb /></div>
      <div className="stc-th"><SemanticScene live={live} mode="dark" scene="app" thumb /></div>
    </div>
  )
}

export function bothTry({ live }) {
  return {
    gate: 'semantic-both-themes',
    title: 'See light and dark side by side',
    subtitle: 'Pro puts both modes side by side on the stage, so you can read every role in light and dark at once.',
    lock: 'Side by side comes with Pro',
    reason: 'see light and dark side by side',
    thumb: <BothThumb live={live} />,
    trying: 'Both themes',
    measure: null,
  }
}
