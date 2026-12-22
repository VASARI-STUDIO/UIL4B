import { relativeTime } from '../../utils/userHome'

/** "2 days ago" reads inside a sentence, so the fixed words lose their capital. */
export const ago = (value) => {
  const text = relativeTime(value) || ''
  return /^(Just now|Yesterday)$/.test(text) ? text.toLowerCase() : text
}
