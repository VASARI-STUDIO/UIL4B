// The neutral roles the Font Pair and Type Scale scenes paint with. A type preview shows the
// user's faces, so its colours stay neutral and the same in both tools. Status colours are tuned
// per theme to keep 4.5:1 on the scene background.

export const SCENE_COLOURS = {
  light: {
    bg: '#F5F5F2', surface: '#FFFFFF', text: '#0F0F10', primary: '#2A60E8', onPrimary: '#FFFFFF',
    muted: '#5F5F59', line: '#DAD8CF', lineStrong: '#B9B6AA', tint: '#E9E8E2', warnBg: '#F6E8CF', warn: '#7A4A00', err: '#B3261E',
  },
  dark: {
    bg: '#0F0F10', surface: '#17181B', text: '#F5F5F2', primary: '#6C93F2', onPrimary: '#0F0F10',
    muted: '#A9A9A2', line: '#2A2B30', lineStrong: '#45464C', tint: '#1E2026', warnBg: '#3A2A12', warn: '#F0A33A', err: '#F2766B',
  },
}

/**
 * Inline custom properties for a scene root: the neutral roles and the two families.
 * `fonts` is { heading: {stack, weight}, body: {stack, weight, strong} }.
 */
export function paintVars(theme, fonts) {
  const c = SCENE_COLOURS[theme === 'dark' ? 'dark' : 'light']
  return {
    '--p-bg': c.bg, '--p-surface': c.surface, '--p-text': c.text, '--p-primary': c.primary, '--p-on-primary': c.onPrimary,
    '--p-muted': c.muted, '--p-line': c.line, '--p-line-strong': c.lineStrong, '--p-tint': c.tint,
    '--p-warn-bg': c.warnBg, '--p-warn': c.warn, '--p-err': c.err,
    '--sf': fonts.heading.stack, '--sfw': String(fonts.heading.weight),
    '--sb': fonts.body.stack, '--sbw': String(fonts.body.weight), '--sbs': String(fonts.body.strong ?? fonts.body.weight),
  }
}

/** The Learn article's own sentences (UI L4B's "Modular type scales"). */
export const ARTICLE_P1 = 'A modular scale is two numbers and one operation. You pick a base size and a ratio. Every other size is the base multiplied by the ratio, raised to the power of its distance from the base.'
export const ARTICLE_P2 = 'Every size traces back to a decision someone made, not to a value someone liked. Changing the ratio moves the whole ladder at once.'
export const RATIO_ROWS = [
  ['1.2', 'Minor third', 'A safe default for applications'],
  ['1.25', 'Major third', 'The common web default'],
  ['1.333', 'Perfect fourth', 'Marketing and landing pages'],
  ['1.618', 'Golden ratio', 'Few steps, big jumps'],
]
export const CONTENTS = ['The formula', 'Choosing a ratio', 'The ratio compounds', 'Two scales, joined by clamp()', 'Line length and line height']
