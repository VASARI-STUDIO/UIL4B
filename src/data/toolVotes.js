// Roadmap voting is off in production. The explicit test-mode override keeps
// the voting journeys exercisable without enabling the launch surface.
export const TOOL_VOTES_ON = import.meta.env
  ? import.meta.env.MODE === 'test' && import.meta.env.VITE_FORCE_TOOL_VOTES === '1'
  : globalThis.process?.env?.VITE_FORCE_TOOL_VOTES === '1'
