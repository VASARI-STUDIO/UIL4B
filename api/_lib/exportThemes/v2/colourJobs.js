// The sentence a kit page prints for a colour. The tools name a colour's role with a key ('action', 'text', 'panel', 'ground',
// 'highlight', 'label', 'alternative'); a page prints a colour's role as written, so the key becomes a sentence in the kits' voice
// before it reaches a page. The key itself stays on the brand, where code reads it (the style guide's action colour, the shares).
const JOB = Object.freeze({
  ground: 'The ground most pages sit on.',
  surface: 'The ground most pages sit on.',
  subtle: 'The ground most pages sit on.',
  action: 'Buttons, links and the one thing to do next.',
  primary: 'Buttons, links and the one thing to do next.',
  text: 'Text, lines and the mark.',
  ink: 'Text, lines and the mark.',
  panel: 'Panels and the second surface.',
  secondary: 'Panels and the second surface.',
  second: 'Panels and the second surface.',
  highlight: 'The one highlight on a page.',
  accent: 'Actions and the one highlight on a page.',
  label: 'Text on the primary colour.',
  border: 'Lines and dividers.',
  alternative: 'Where the main colours need a companion.',
})
const OTHER = 'A supporting colour, used sparingly.'

/** A role as a sentence: the person's own prose when it is more than one word and not a role key, else the mapped sentence, else a plain line. */
export function jobOfRole(role) {
  const text = String(role == null ? '' : role).trim()
  const key = text.toLowerCase()
  if (Object.hasOwn(JOB, key)) return JOB[key]
  return /\s/.test(text) ? text : OTHER
}
