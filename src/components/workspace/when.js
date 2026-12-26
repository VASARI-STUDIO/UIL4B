import { relativeTime } from '../../utils/userHome'

/** One day is "yesterday". "2 days ago" reads inside a sentence, so the fixed words lose their capital. */
export const ago = (value) => {
  const text = relativeTime(value) || ''
  if (/^1 day ago$/i.test(text)) return 'yesterday'
  return /^(Just now|Yesterday)$/.test(text) ? text.toLowerCase() : text
}
