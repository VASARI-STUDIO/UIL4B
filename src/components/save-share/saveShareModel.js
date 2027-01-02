// The pure half of the Save or share panel: no DOM, no React.
import { listNames } from '../../utils/projectOverwrite.js'
import { MAX_KEPT, hasTints } from '../../utils/projectTints.js'
import { partsPresent } from '../../utils/userHome.js'

/** Does this saved design already hold the part a tool writes? */
export function hasPart(design, part) {
  if (!design) return false
  if (part === 'gradient') return !!design.gradient
  if (part === 'tints') return hasTints(design)
  return !!partsPresent(design)[part === 'states' ? 'semantic' : part]
}

/**
 * Ask before writing? The names come from the plan, never from the tool. A design opened from this
 * project and not saved anywhere else since (`own`) saves at once; the message it leaves has Undo.
 * The one exception is a new tint set that would push out the oldest one.
 */
export const asksFirst = (plan) => !!plan && (plan.own ? !!plan.dropped : plan.replaced.length > 0)

export const replaceQuestion = (plan) => (plan.own
  ? {
    before: '',
    after: ` is full at ${MAX_KEPT} tint sets. Saving this one removes the oldest, ${plan.dropped.from.toUpperCase()}.`,
    confirm: 'Replace the oldest',
  }
  : {
    before: `Replace the ${listNames(plan.replaced)} in `,
    after: '? Everything else in it stays.',
    confirm: plan.replaced.length === 1 ? `Replace ${plan.replaced[0]}` : 'Replace and save',
  })

/** This browser refused to store the save, so it is only in this tab until the account has it. */
export const heldWords = (name) => `${name} isn’t saved in this browser yet. Keep this tab open until it reaches your account.`

/** The project on offer, or being asked about, was deleted in another tab or on another device. */
export const goneWords = (name, noun) => `${name} was deleted somewhere else. Your ${noun} is still here. Save it to a new project.`
