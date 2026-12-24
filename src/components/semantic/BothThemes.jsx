import RoleProof from './RoleProof'

// Both themes: the stage twice, light beside dark.
export function bothTry({ live }) {
  return {
    gate: 'semantic-both-themes',
    title: 'See light and dark side by side',
    subtitle: 'Pro puts both modes side by side on the stage, so you can read every role in light and dark at once.',
    lock: 'Side by side comes with Pro',
    reason: 'see light and dark side by side',
    thumb: <RoleProof live={live} sides={[{ label: 'Light', mode: 'light' }, { label: 'Dark', mode: 'dark' }]} />,
    trying: 'Both themes',
    measure: null,
  }
}
