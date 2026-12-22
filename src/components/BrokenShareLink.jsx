import { useEffect } from 'react'
import EdgeScreen, { EdgePill, EdgeOutline } from './edge/EdgeScreen'
import { holdPageTitle } from '../utils/pageTitle'

const TOOLS = {
  palette: { to: '/create/palette', cta: 'Open the Palette Generator' },
  gradient: { to: '/create/gradient', cta: 'Open the Gradient Generator' },
}

// Where a shared link that cannot be read lands: it says so and offers the tool.
export default function BrokenShareLink({ kind }) {
  useEffect(() => holdPageTitle('Broken link | UI L4B'), [])
  const tool = TOOLS[kind]
  return (
    <EdgeScreen
      art="none"
      title={`That ${kind} link is broken`}
      body="Part of the address is missing or mistyped. Ask for the link again, or start a new one."
      actions={(
        <>
          <EdgePill to={tool.to}>{tool.cta}</EdgePill>
          <EdgeOutline to="/">Back to the homepage</EdgeOutline>
        </>
      )}
      trail={[{ to: '/learn/help', label: 'Help centre' }]}
    />
  )
}
