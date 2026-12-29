import { NavLink } from 'react-router-dom'
import ProPrice from './ProPrice'
import { isCountUnknownMessage } from '../utils/projectCount'
import { isNotSavedMessage } from '../utils/sharedStore'

// The free cap's refusal, rendered where it was thrown.
//
// ProjectContext throws "Your 3 projects are saved. Pro gives you as many
// as you like." and this component renders that sentence — the message is the
// context's, not typed here, so the cap and its wording have one owner. What
// this adds is the two things a vanishing toast could not carry: it stays until
// the person acts on it, and the "go Pro" it mentions is a link they can
// follow. The link text is the one the type-scale save menu already uses for
// the same edge, so every surface says one thing.
//
// Lived in Projects.jsx (#436) until the Palette Builder's save menu needed the
// same treatment — its doSave was still sending the refusal out as the success
// toast. Its two rules are in global.css, because the homepage renders
// the palette tool and loads no page sheet of the workspace's.
//
// `replaceBelow`: the refusal sits above a list of saved projects that can be
// overwritten (the Save or share menu), so the cap names both ways out.
export default function SaveRefusal({ message, testId, replaceBelow = false }) {
  // "Still checking your projects" and a refused write are not the cap, so they point nowhere.
  const isCap = !isCountUnknownMessage(message) && !isNotSavedMessage(message)
  const cap = isCap && replaceBelow ? message.match(/^Your (\d+) projects? /)?.[1] : null
  if (cap) {
    return (
      <p className="uh-save-refusal" role="alert" data-testid={testId}>
        Your {cap} {cap === '1' ? 'project is' : 'projects are'} saved. Replace one below, or{' '}
        <NavLink to="/plans" className="uh-quota-link">see what Pro adds</NavLink>.
        <ProPrice />
      </p>
    )
  }
  return (
    <p className="uh-save-refusal" role="alert" data-testid={testId}>
      <span>{message}</span>
      {isCap && <>{' '}<NavLink to="/plans" className="uh-quota-link">See what Pro adds</NavLink><ProPrice /></>}
    </p>
  )
}
