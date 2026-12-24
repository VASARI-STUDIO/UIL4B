// The words of an export that was refused or failed, and what each one does. Pure, so a unit test can reach them.
import { FREE_KIT } from '../data/exportThemes.js'

export const FAILED_LINE = 'That file didn’t build.'
// A 403 for the free kit is not a plan verdict (the free kit needs none), so it says the check failed, not that the file is Pro.
export const PLAN_CHECK_LINE = 'We couldn’t check your plan just now. Nothing was downloaded. Try again.'
// A kit page the server will not draw because the project's own colours cannot reach the contrast the page needs (status 422, code
// 'contrast'). Trying again gives the same answer, so the line says what to change. The server does not say which pair failed.
export const KIT_PAGE_CONTRAST_LINE = 'Some of your colours are too close on this look’s page. Change a status colour in Semantic Colour or a colour in Palette, or pick another look.'
// What a long export says once it has run for SLOW_AFTER_MS.
export const SLOW_LINE = 'Still working. This can take up to two minutes.'
export const SLOW_AFTER_MS = 15_000
// Why the button is counting down after a 429.
export const LIMIT_LINE = 'Nothing was downloaded yet. Your choices are kept.'

/**
 * What a refused server answer says and does. A 403 pro-required is the Pro gate for a Pro kit; for the free kit it is a plan-check
 * failure with a retry. A 429 that gave a wait carries the reason, so the line stays up while the button counts down.
 */
export const refusalOf = (answer, theme) => {
  if (answer.code === 'pro-required') return theme === FREE_KIT ? { line: PLAN_CHECK_LINE, proRequired: false } : { line: answer.line, proRequired: true }
  return { line: answer.retryAfter ? LIMIT_LINE : answer.line, proRequired: false }
}

/** The dock's error line: says nothing was downloaded (once). The heading above it already says a file didn't build, so a generic failure gives the next step. */
export const failureMessage = (error, web = false) => {
  const text = String(error)
  if (text === FAILED_LINE) return web ? 'Nothing was downloaded.' : 'Nothing was downloaded. Try again, or get the website instead.'
  return /nothing was|wasn.t made/i.test(text) ? text : `${text} Nothing was downloaded.`
}
